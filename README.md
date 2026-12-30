# Codebase Agent

An autonomous, read-only tool-calling AI agent that inspects any local repository folder or public GitHub repository URL to answer architecture questions and diagnose bugs with exact `file_path:line_number` citations.

Built with **Google GenAI SDK (`google-genai`)**, **FastAPI**, **Pydantic v2**, **GitPython**, **Rich**, and a **React + Vite + Material 3 (`@mui/material`)** developer dashboard.

## Architecture Overview

Every answer is grounded in live tool execution against the target repository path. The backend exposes a strict read-only tool sandbox (blocking path traversal outside `repo_root` and skipping `.git`, `node_modules`, `.venv`, and `__pycache__`). No mock data or simulated traces exist anywhere in the frontend.

```mermaid
flowchart LR
    U[User Query] --> API[FastAPI / CLI]
    API --> A[Agent Loop: Observe -> Think -> Act]
    A --> M[Gemini Model via google-genai]
    M -->|Function Call| T{Safe Read-Only Tools}
    T --> T1[list_files]
    T --> T2[read_file]
    T --> T3[grep_symbol]
    T --> T4[git_status_and_diff]
    T1 & T2 & T3 & T4 -->|Numbered Observation + Latency| A
    A -->|Max Steps Guard| M
    M -->|Final Cited Answer| R[AgentResponse: Answer, Citations, Trace, Tokens, Latency]
    R --> UI[Material 3 Dashboard / Rich CLI]
```

## Features

- **Autonomous Tool-Calling Loop**: Native `google-genai` function calling with a configurable `max_steps` guard (default `6`) and full per-step latency and token tracking.
- **Safe Read-Only Repository Tools**:
  - `list_files(directory, max_depth)` — directory tree viewer.
  - `read_file(file_path, start_line, end_line)` — numbered line reader for exact citations.
  - `grep_symbol(query, file_extension)` — case-insensitive regex/substring search.
  - `git_status_and_diff(max_chars)` — inspects branch, status, recent commits, and diffs via `gitpython`.
- **Dual Interfaces**:
  - **CLI (`main.py`)**: Displays the live tool-call trace table and cited markdown answer in the terminal with `rich`.
  - **Web Dashboard (`api.py` + `frontend/`)**: Material 3 tonal UI with light/dark mode toggle, repository inspector bar, clickable `file:line` citation badges, and a vertical `Observe -> Think -> Act` execution trace timeline.

## Tech Stack

- **Backend**: Python 3.11+, `google-genai`, `pydantic` (v2), `gitpython`, `fastapi`, `uvicorn`, `rich`, `python-dotenv`
- **Default Model**: `gemini-3.5-flash-lite` (configurable via `GEMINI_MODEL`)
- **Frontend**: React 18, Vite 6, `@mui/material` v6, `@mui/icons-material`

## Project Structure

```text
codebase-agent/
├── .env.example
├── .gitignore
├── requirements.txt
├── schemas.py
├── tools.py
├── agent.py
├── main.py
├── api.py
├── README.md
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── theme.js
        ├── api.js
        ├── App.jsx
        └── components/
            ├── TopBar.jsx
            ├── RepoBar.jsx
            ├── AnswerPanel.jsx
            └── TracePanel.jsx
```

## Setup (Windows `cmd.exe`)

1. Copy `.env.example` to `.env` and set your Gemini API key:

```cmd
cd codebase-agent
copy .env.example .env
```

Edit `codebase-agent\.env`:

```env
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

2. Install Python dependencies:

```cmd
pip install -r requirements.txt
```

3. Install frontend dependencies:

```cmd
cd frontend
npm install
cd ..
```

## Running the CLI

```cmd
cd codebase-agent
python main.py --repo "D:\path\to\your-repo" --query "Explain the project architecture"
```

Optional step limit:

```cmd
python main.py --repo "D:\path\to\your-repo" --query "Find where API endpoints are defined" --max-steps 8
```

## Running the Full-Stack App

Open **two** `cmd.exe` terminals.

Terminal 1 — FastAPI backend (port `8000`):

```cmd
cd codebase-agent
uvicorn api:app --reload
```

Terminal 2 — React + Vite frontend (port `5173`):

```cmd
cd codebase-agent\frontend
npm run dev
```

Open `http://localhost:5173`, enter a local repository path, click **Inspect Repo**, and run a live query.
