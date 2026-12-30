import hashlib
import os
import re
import shutil
import tempfile
import threading
import time
from pathlib import Path
from typing import Callable

from git import GitCommandError, InvalidGitRepositoryError, NoSuchPathError, Repo

GITHUB_URL_PATTERN = re.compile(
    r"^https://github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?/?$",
    re.IGNORECASE,
)

IGNORED_DIRS = {
    ".git",
    "node_modules",
    ".venv",
    "__pycache__",
    "dist",
    "build",
    ".next",
    ".mypy_cache",
    ".pytest_cache",
}

IGNORED_FILE_NAMES = {
    ".env",
    ".npmrc",
    ".pypirc",
    ".netrc",
    "id_rsa",
    "id_ed25519",
    "id_ecdsa",
    "id_dsa",
    "credentials.json",
    "secrets.json",
    "secrets.yaml",
    "secrets.yml",
}

IGNORED_FILE_PREFIXES = (
    ".env.",
    "service-account",
)

IGNORED_FILE_SUFFIXES = (
    ".pem",
    ".key",
    ".p12",
    ".pfx",
    ".jks",
    ".keystore",
)

TOOL_NAMES = [
    "list_files",
    "read_file",
    "grep_symbol",
    "git_status_and_diff",
]

MAX_CACHED_REPOS = 10
GREP_TIMEOUT_SECONDS = 3.0
GREP_MAX_QUERY_CHARS = 200
GREP_MAX_LINE_CHARS = 2000

_CLONE_LOCKS_GUARD = threading.Lock()
_CLONE_LOCKS: dict[str, threading.Lock] = {}


def _get_clone_lock(key: str) -> threading.Lock:
    with _CLONE_LOCKS_GUARD:
        lock = _CLONE_LOCKS.get(key)
        if lock is None:
            lock = threading.Lock()
            _CLONE_LOCKS[key] = lock
        return lock


def _is_sensitive_file(path: Path) -> bool:
    name = path.name.lower()
    if name in IGNORED_FILE_NAMES:
        return True
    if any(name.startswith(prefix) for prefix in IGNORED_FILE_PREFIXES):
        return True
    if any(name.endswith(suffix) for suffix in IGNORED_FILE_SUFFIXES):
        return True
    return False


def _filter_diff_sections(diff_text: str) -> str:
    if not diff_text.strip():
        return ""
    sections = re.split(r"(?=^diff --git )", diff_text, flags=re.MULTILINE)
    safe_sections: list[str] = []
    for section in sections:
        if not section.strip():
            continue
        header = section.splitlines()[0]
        header_match = re.match(r"^diff --git a/(.+?) b/(.+?)$", header)
        if header_match:
            path_a = Path(header_match.group(1))
            path_b = Path(header_match.group(2))
            if _is_sensitive_file(path_a) or _is_sensitive_file(path_b):
                safe_sections.append(f"diff --git a/{header_match.group(1)} b/{header_match.group(2)}\n[redacted sensitive file diff]\n")
                continue
        safe_sections.append(section)
    return "".join(safe_sections)


def _prune_clone_cache(cache_root: Path) -> None:
    if not cache_root.exists():
        return
    entries = [item for item in cache_root.iterdir() if item.is_dir()]
    if len(entries) <= MAX_CACHED_REPOS:
        return
    entries.sort(key=lambda item: item.stat().st_mtime)
    excess = len(entries) - MAX_CACHED_REPOS
    for old_dir in entries[:excess]:
        shutil.rmtree(old_dir, ignore_errors=True)


def _clone_github_repo(url: str) -> Path:
    match = GITHUB_URL_PATTERN.match(url.strip())
    if not match:
        raise ValueError("Invalid GitHub repository URL. Use https://github.com/owner/repo.git")

    owner, repo_name = match.group(1), match.group(2)
    if ".." in owner or ".." in repo_name or owner.startswith(".") or repo_name.startswith("."):
        raise ValueError("Invalid GitHub repository owner or name.")

    normalized_url = f"https://github.com/{owner}/{repo_name}.git"
    digest = hashlib.sha256(normalized_url.lower().encode("utf-8")).hexdigest()[:10]
    cache_root = Path(tempfile.gettempdir()) / "codebase-agent-clones"
    cache_root.mkdir(parents=True, exist_ok=True)
    target_dir = cache_root / f"{owner}-{repo_name}-{digest}"

    lock = _get_clone_lock(digest)
    with lock:
        if target_dir.exists() and is_git_repository(target_dir):
            return target_dir.resolve()

        if target_dir.exists():
            shutil.rmtree(target_dir, ignore_errors=True)

        _prune_clone_cache(cache_root)

        git_env = os.environ.copy()
        git_env["GIT_TERMINAL_PROMPT"] = "0"
        git_env["GCM_INTERACTIVE"] = "never"

        try:
            Repo.clone_from(normalized_url, target_dir, depth=1, env=git_env)
        except GitCommandError as exc:
            raise ValueError(f"Failed to clone GitHub repository: {exc}") from exc

    return target_dir.resolve()


def _parse_allowed_roots() -> list[Path]:
    raw = os.getenv("ALLOWED_REPO_ROOTS", "").strip()
    if not raw:
        return []
    roots: list[Path] = []
    for item in raw.split(os.pathsep):
        cleaned = item.strip()
        if cleaned:
            roots.append(Path(cleaned).expanduser().resolve())
    return roots


def resolve_repo_root(repo_path: str) -> Path:
    cleaned = (repo_path or "").strip()
    if GITHUB_URL_PATTERN.match(cleaned):
        return _clone_github_repo(cleaned)
    if cleaned.lower().startswith("http://github.com/"):
        raise ValueError("Only HTTPS GitHub repository URLs are permitted.")

    root = Path(cleaned).expanduser().resolve()
    if not root.exists():
        raise ValueError(f"Repository path does not exist: {repo_path}")
    if not root.is_dir():
        raise ValueError(f"Repository path is not a directory: {repo_path}")

    allowed_roots = _parse_allowed_roots()
    if allowed_roots:
        in_allowed = any(root == base or base in root.parents for base in allowed_roots)
        if not in_allowed:
            raise ValueError("Repository path is outside ALLOWED_REPO_ROOTS.")

    return root


def _resolve_safe_path(repo_root: Path, relative_path: str) -> Path:
    cleaned = (relative_path or ".").strip()
    candidate = (repo_root / cleaned).resolve()
    if candidate != repo_root and repo_root not in candidate.parents:
        raise ValueError(f"Path escapes repository root: {relative_path}")
    for part in candidate.relative_to(repo_root).parts:
        if part in IGNORED_DIRS:
            raise ValueError(f"Access to ignored directory is blocked: {part}")
    if candidate != repo_root and _is_sensitive_file(candidate):
        raise ValueError(f"Access to sensitive file is blocked: {candidate.name}")
    return candidate


def _is_binary_bytes(sample: bytes) -> bool:
    return b"\x00" in sample


def count_repo_files(repo_root: Path) -> int:
    total = 0
    for current, dirnames, filenames in os.walk(repo_root):
        dirnames[:] = [name for name in dirnames if name not in IGNORED_DIRS]
        current_path = Path(current)
        total += sum(1 for name in filenames if not _is_sensitive_file(current_path / name))
    return total


def is_git_repository(repo_root: Path) -> bool:
    try:
        Repo(repo_root, search_parent_directories=False)
        return True
    except (InvalidGitRepositoryError, NoSuchPathError):
        return False


def build_repo_tools(repo_root: Path) -> list[Callable[..., str]]:
    root = repo_root.resolve()

    def list_files(directory: str = ".", max_depth: int = 3) -> str:
        """List files and folders inside the repository up to max_depth."""
        try:
            target = _resolve_safe_path(root, directory)
        except ValueError as exc:
            return f"Error: {exc}"
        if not target.exists():
            return f"Error: Directory not found: {directory}"
        if not target.is_dir():
            return f"Error: Not a directory: {directory}"

        depth_limit = max(1, min(int(max_depth), 6))
        lines: list[str] = []
        base_label = "." if target == root else target.relative_to(root).as_posix()
        lines.append(f"{base_label}/")

        def walk(current: Path, depth: int, prefix: str) -> None:
            if depth > depth_limit or len(lines) >= 300:
                return
            try:
                entries = sorted(
                    current.iterdir(),
                    key=lambda item: (not item.is_dir(), item.name.lower()),
                )
            except OSError:
                return
            visible = [
                item
                for item in entries
                if item.name not in IGNORED_DIRS
                and (item.is_dir() or not _is_sensitive_file(item))
            ]
            for index, entry in enumerate(visible):
                if len(lines) >= 300:
                    lines.append(f"{prefix}... (truncated at 300 entries)")
                    return
                connector = "└── " if index == len(visible) - 1 else "├── "
                suffix = "/" if entry.is_dir() else ""
                lines.append(f"{prefix}{connector}{entry.name}{suffix}")
                if entry.is_dir() and depth < depth_limit:
                    extension = "    " if index == len(visible) - 1 else "│   "
                    walk(entry, depth + 1, prefix + extension)

        walk(target, 1, "")
        return "\n".join(lines)

    def read_file(file_path: str, start_line: int = 1, end_line: int = 120) -> str:
        """Read numbered lines from a file inside the repository for exact citations."""
        try:
            target = _resolve_safe_path(root, file_path)
        except ValueError as exc:
            return f"Error: {exc}"
        if not target.exists():
            return f"Error: File not found: {file_path}"
        if not target.is_file():
            return f"Error: Path is not a file: {file_path}"

        try:
            with target.open("rb") as raw_file:
                sample = raw_file.read(2048)
            if _is_binary_bytes(sample):
                return f"Error: Cannot read binary file: {file_path}"
            content = target.read_text(encoding="utf-8", errors="replace")
        except OSError as exc:
            return f"Error reading file {file_path}: {exc}"

        all_lines = content.splitlines()
        total_lines = len(all_lines)
        if total_lines == 0:
            return f"File: {target.relative_to(root).as_posix()} (empty file)"

        start = max(1, int(start_line))
        end = min(total_lines, max(start, int(end_line)))
        if end - start > 300:
            end = start + 300

        rel_path = target.relative_to(root).as_posix()
        header = f"File: {rel_path} (lines {start}-{end} of {total_lines})"
        numbered = [f"{idx}: {all_lines[idx - 1]}" for idx in range(start, end + 1)]
        return header + "\n" + "\n".join(numbered)

    def grep_symbol(query: str, file_extension: str = "") -> str:
        """Case-insensitive literal substring search returning file paths, line numbers, and snippets."""
        needle = (query or "").strip()
        if not needle:
            return "Error: Search query must not be empty."
        if len(needle) > GREP_MAX_QUERY_CHARS:
            return f"Error: Search query exceeds {GREP_MAX_QUERY_CHARS} characters."

        needle_lower = needle.lower()
        ext_filter = file_extension.strip().lower()
        if ext_filter and not ext_filter.startswith("."):
            ext_filter = "." + ext_filter

        matches: list[str] = []
        max_matches = 60
        deadline = time.monotonic() + GREP_TIMEOUT_SECONDS

        for current, dirnames, filenames in os.walk(root):
            if time.monotonic() > deadline:
                matches.append("... (search stopped: time limit reached)")
                break
            dirnames[:] = sorted(name for name in dirnames if name not in IGNORED_DIRS)
            current_path = Path(current)
            for filename in sorted(filenames):
                if time.monotonic() > deadline:
                    matches.append("... (search stopped: time limit reached)")
                    return "\n".join(matches)
                if ext_filter and not filename.lower().endswith(ext_filter):
                    continue
                file_path = current_path / filename
                if _is_sensitive_file(file_path):
                    continue
                try:
                    if file_path.stat().st_size > 2_000_000:
                        continue
                    with file_path.open("rb") as raw_file:
                        sample = raw_file.read(1024)
                    if _is_binary_bytes(sample):
                        continue
                    text = file_path.read_text(encoding="utf-8", errors="replace")
                except OSError:
                    continue

                rel_path = file_path.relative_to(root).as_posix()
                for line_no, line in enumerate(text.splitlines(), start=1):
                    if len(line) > GREP_MAX_LINE_CHARS:
                        continue
                    if needle_lower in line.lower():
                        snippet = line.strip()
                        if len(snippet) > 180:
                            snippet = snippet[:177] + "..."
                        matches.append(f"{rel_path}:{line_no}: {snippet}")
                        if len(matches) >= max_matches:
                            matches.append(f"... (truncated at {max_matches} matches)")
                            return "\n".join(matches)

        if not matches:
            return f"No matches found for '{needle}'"
        return "\n".join(matches)

    def git_status_and_diff(max_chars: int = 4000) -> str:
        """Inspect Git status, recent commits, and unstaged/staged diff for the repository."""
        try:
            repo = Repo(root, search_parent_directories=False)
        except (InvalidGitRepositoryError, NoSuchPathError):
            return "Not a Git repository."

        limit = max(200, min(int(max_chars), 12000))
        sections: list[str] = []

        try:
            branch = repo.active_branch.name
        except TypeError:
            branch = "DETACHED_HEAD"
        sections.append(f"Branch: {branch}")

        try:
            status_output = repo.git.status(short=True).strip()
            sections.append("Status:\n" + (status_output or "Clean working tree"))
        except Exception:
            sections.append("Status: unavailable")

        try:
            commits = list(repo.iter_commits(max_count=5))
            if commits:
                commit_lines = [
                    f"- {commit.hexsha[:7]} {commit.summary}" for commit in commits
                ]
                sections.append("Recent commits:\n" + "\n".join(commit_lines))
        except Exception:
            sections.append("Recent commits: unavailable")

        try:
            unstaged = _filter_diff_sections(repo.git.diff())
            staged = _filter_diff_sections(repo.git.diff("--cached"))
            diff_parts: list[str] = []
            if unstaged.strip():
                diff_parts.append("Unstaged diff:\n" + unstaged)
            if staged.strip():
                diff_parts.append("Staged diff:\n" + staged)
            if diff_parts:
                sections.append("\n\n".join(diff_parts))
            else:
                sections.append("Diff: no uncommitted changes")
        except Exception:
            sections.append("Diff: unavailable")

        combined = "\n\n".join(sections)
        if len(combined) > limit:
            return combined[:limit] + "\n... (truncated)"
        return combined

    return [list_files, read_file, grep_symbol, git_status_and_diff]
