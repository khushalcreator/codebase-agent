<a id="top"></a>

<div align="center">

# Codebase Agent

### Autonomous, Read-Only AI Inspector with Exact `file:line` Citations

*Inspect any local repository or public GitHub URL, trace architecture, and diagnose bugs through live tool execution—zero mock data, zero simulated traces.*

<br />

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=0B1220)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Material UI](https://img.shields.io/badge/MUI-v6%20Material%203-007FFF?style=for-the-badge&logo=mui&logoColor=white)](https://mui.com/)
[![Google GenAI](https://img.shields.io/badge/Google%20GenAI-SDK-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)

<br />

[**Architecture**](#architecture-overview) · [**Features**](#core-features) · [**Tools**](#built-in-read-only-tools) · [**Quick Start**](#setup-instructions) · [**Usage**](#usage) · [**Config**](#configuration-reference) · [**Troubleshooting**](#troubleshooting)

</div>

---

> [!IMPORTANT]
> **100% Grounded & Read-Only:** Every answer produced by Codebase Agent comes from live tool execution inside a strict read-only sandbox. No files are modified, no arbitrary commands are executed, and no mock traces exist anywhere in the codebase.

---

## 📑 Contents

Jump directly to any section:

| | Section | What You'll Find |
| :---: | :--- | :--- |
| **01** | [Architecture Overview](#architecture-overview) | System architecture diagram & `Observe -> Think -> Act` lifecycle |
| **02** | [Core Features](#core-features) | Autonomous loop, citations, live observability & dual interfaces |
| **03** | [Built-in Read-Only Tools](#built-in-read-only-tools) | Complete reference of `tools.py` function declarations |
| **04** | [Security & Sandboxing](#security--sandboxing) | Path traversal guards & automatic directory exclusions |
| **05** | [Tech Stack](#tech-stack) | Backend, AI SDK, Git inspection & frontend technologies |
| **06** | [Project Structure](#project-structure) | Annotated repository directory tree |
| **07** | [Prerequisites](#prerequisites) | Required runtimes & credentials |
| **08** | [Setup Instructions](#setup-instructions) | Step-by-step installation for Windows, macOS & Linux |
| **09** | [Usage](#usage) | Rich CLI & full-stack React + FastAPI web dashboard guides |
| **10** | [Configuration Reference](#configuration-reference) | Environment variables & CLI flags |
| **11** | [Response & Trace Schema](#response--trace-schema) | Pydantic v2 `AgentResponse` contract |
| **12** | [Troubleshooting](#troubleshooting) | Quick fixes for common setup and runtime issues |

---

<a id="architecture-overview"></a>

## 🏗 Architecture Overview

The backend runs a deterministic **`Observe -> Think -> Act`** loop powered by native `google-genai` function calling, constrained by a strict read-only sandbox and a configurable `max_steps` safety guard.

```text
+-----------------------------------------------------------------------+
|                              CLIENT LAYER                             |
|                                                                       |
|   +-----------------------+         +-----------------------------+   |
|   |  Rich CLI (main.py)   |         |  React 18 + Vite 6 + MUI v6 |   |
|   |  Live Trace Table     |         |  TopBar | RepoBar           |   |
|   |                       |         |  AnswerPanel | TracePanel   |   |
|   +-----------+-----------+         +--------------+--------------+   |
+---------------|------------------------------------|------------------+
                |                                    | HTTP / REST
                |                                    v
                |                     +-----------------------------+
                |                     |  FastAPI Server (api.py)    |
                |                     |  Port 8000                  |
                |                     +--------------+--------------+
                |                                    |
                +------------------+-----------------+
                                   v
+-----------------------------------------------------------------------+
|                    AUTONOMOUS AGENT ENGINE (agent.py)                 |
|                                                                       |
|   +-------------------------------+     +-------------------------+   |
|   |  Observe -> Think -> Act Loop | <-> |  Google GenAI SDK       |   |
|   |  max_steps guard (default: 6) |     |  gemini-3.5-flash-lite  |   |
|   +---------------+---------------+     +-------------------------+   |
+-------------------|---------------------------------------------------+
                    | Tool Call & Observation
                    v
+-----------------------------------------------------------------------+
|                  READ-ONLY REPOSITORY SANDBOX (tools.py)              |
|                                                                       |
|   Path Traversal Guard: blocks escapes outside repo_root              |
|   Ignore Filter: skips .git, node_modules, .venv, __pycache__         |
|                                                                       |
|   +------------+  +-----------+  +-------------+  +---------------+   |
|   | list_files |  | read_file |  | grep_symbol |  | git_status_   |   |
|   |            |  | (lines #) |  | (regex)     |  | and_diff      |   |
|   +------------+  +-----------+  +-------------+  +---------------+   |
+-----------------------------------+-----------------------------------+
                                    | Read-Only Access
                                    v
                    +-------------------------------+
                    |       Target Repository       |
                    |   Local Folder / GitHub URL   |
                    +-------------------------------+
                                    |
                                    v
                    +-------------------------------+
                    |   AgentResponse (schemas.py)  |
                    |   - Grounded Markdown Answer  |
                    |   - Exact file:line Citations |
                    |   - Trace + Tokens + Latency  |
                    +-------------------------------+
```

### Execution Lifecycle

1. **Observe** — Accepts the user query along with a local repository path or public GitHub URL.
2. **Think** — Sends conversation context and tool declarations to Gemini via native `google-genai` function calling.
3. **Act** — Executes the requested read-only tool inside the sandbox, measures latency, and feeds numbered output back to the model.
4. **Guard** — Enforces `max_steps` (default: `6`) to guarantee bounded execution time and predictable token usage.
5. **Synthesize** — Returns a validated `AgentResponse` with grounded Markdown, exact `file:line` citations, full step trace, tokens, and total latency.

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="core-features"></a>

## ✨ Core Features

- **Autonomous Tool-Calling Loop** — Native `google-genai` function calling with a configurable `max_steps` guard (`6` by default).
- **Exact Line-Level Citations** — Every claim maps to `file_path:line_number` references generated from numbered `read_file` reads.
- **Full Step-by-Step Observability** — Records every tool call, arguments passed, observation summary, per-step latency, and token count.
- **Strict Read-Only Sandbox** — Zero file writes, deletions, package installs, or arbitrary shell execution.
- **Dual Interfaces:**
  - **Terminal CLI (`main.py`)** — Live tool-call trace table and cited Markdown answer rendered with `rich`.
  - **Web Dashboard (`api.py` + `frontend/`)** — Material 3 tonal UI with light/dark mode toggle, repository inspector bar, clickable citation badges, and a vertical `Observe -> Think -> Act` execution trace timeline.

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="built-in-read-only-tools"></a>

## 🧰 Built-in Read-Only Tools

All tools are implemented in [`tools.py`](./tools.py) and exposed to Gemini as safe function declarations:

| Tool | Parameters | Purpose |
| :--- | :--- | :--- |
| **`list_files`** | `directory`, `max_depth` | Inspects the repository directory tree while skipping ignored folders. |
| **`read_file`** | `file_path`, `start_line`, `end_line` | Reads a targeted line range with line numbers attached for exact `file:line` citations. |
| **`grep_symbol`** | `query`, `file_extension` | Performs case-insensitive regex or substring search across repository files. |
| **`git_status_and_diff`** | `max_chars` | Reads active branch, working tree status, recent commits, and diffs via `gitpython`. |

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="security--sandboxing"></a>

## 🛡 Security & Sandboxing

- **Path Traversal Protection** — Every requested path is resolved and validated to stay strictly inside `repo_root`. Escape attempts (such as `../../`) are blocked.
- **Automatic Exclusions** — Noise and sensitive directories are skipped automatically during traversal and search:
  - `.git` · `node_modules` · `.venv` · `__pycache__`
- **Zero Side Effects** — No write operations, no arbitrary command execution, and no environment mutations are exposed to the model.

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="tech-stack"></a>

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2 |
| **AI & Function Calling** | `google-genai` SDK (`gemini-3.5-flash-lite` default) |
| **Git Inspection** | `gitpython` |
| **CLI & Config** | `rich`, `python-dotenv` |
| **Frontend** | React 18, Vite 6, `@mui/material` v6 (Material 3), `@mui/icons-material` |

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="project-structure"></a>

## 📂 Project Structure

```text
codebase-agent/
├── .env.example              # Environment variable template
├── .gitignore                # Git ignore rules
├── requirements.txt          # Python backend dependencies
├── schemas.py                # Pydantic v2 response, citation & trace schemas
├── tools.py                  # Sandboxed read-only repository inspection tools
├── agent.py                  # Autonomous Observe -> Think -> Act loop
├── main.py                   # Rich CLI entrypoint
├── api.py                    # FastAPI server entrypoint
├── README.md                 # Project documentation
└── frontend/
    ├── package.json          # Frontend dependencies & scripts
    ├── vite.config.js        # Vite configuration
    ├── index.html            # Application HTML shell
    └── src/
        ├── main.jsx          # React entrypoint
        ├── theme.js          # Material 3 light/dark theme definition
        ├── api.js            # FastAPI client wrapper
        ├── App.jsx           # Main dashboard layout & state
        └── components/
            ├── TopBar.jsx        # Header & light/dark mode toggle
            ├── RepoBar.jsx       # Local path / GitHub URL inspector bar
            ├── AnswerPanel.jsx   # Cited Markdown answer & clickable badges
            └── TracePanel.jsx    # Vertical Observe -> Think -> Act timeline
```

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="prerequisites"></a>

## ✅ Prerequisites

- **Python** `3.11+`
- **Node.js** `18+` and `npm` *(for the web dashboard)*
- **Git** installed and available in your `PATH`
- A valid **Google Gemini API Key**

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="setup-instructions"></a>

## 🚀 Setup Instructions

### 1. Clone the Repository

```bash
git clone [https://github.com/khushalcreator/codebase-agent.git](https://github.com/khushalcreator/codebase-agent.git)
cd codebase-agent
```

### 2. Configure Environment Variables

**Windows (`cmd.exe`):**
```cmd
copy .env.example .env
```

**macOS / Linux:**
```bash
cp .env.example .env
```

Open `.env` and add your credentials:

```env
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 3. Install Backend Dependencies

```bash
pip install -r requirements.txt
```

### 4. Install Frontend Dependencies

```bash
cd frontend
npm install
cd ..
```

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="usage"></a>

## 💻 Usage

### Option A: Rich CLI (`main.py`)

Run a query directly against any local repository:

```cmd
python main.py --repo "D:\path\to\your-repo" --query "Explain the project architecture"
```

Pass `--max-steps` to enable deeper multi-file exploration:

```cmd
python main.py --repo "D:\path\to\your-repo" --query "Find where API endpoints are defined and trace request handling" --max-steps 8
```

### Option B: Full-Stack Web Dashboard

Launch the backend and frontend in **two separate terminals**:

**Terminal 1 — FastAPI Backend (`http://localhost:8000`):**
```cmd
cd codebase-agent
uvicorn api:app --reload
```

**Terminal 2 — React + Vite Frontend (`http://localhost:5173`):**
```cmd
cd codebase-agent\frontend
npm run dev
```

> [!TIP]
> Open **`http://localhost:5173`**, paste a local folder path or public GitHub URL into the **Repo Bar**, click **Inspect Repo**, and watch every tool call stream into the live `Observe -> Think -> Act` trace timeline alongside exact clickable citations.

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="configuration-reference"></a>

## ⚙ Configuration Reference

| Variable / Flag | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| **`GEMINI_API_KEY`** | Env Var | *Required* | Google Gemini API key used by `google-genai`. |
| **`GEMINI_MODEL`** | Env Var | `gemini-3.5-flash-lite` | Model identifier used for reasoning and tool calling. |
| **`--repo`** | CLI Flag | *Required* | Absolute path to the target local repository directory. |
| **`--query`** | CLI Flag | *Required* | Natural language question about the codebase. |
| **`--max-steps`** | CLI Flag | `6` | Maximum number of `Observe -> Think -> Act` iterations per run. |

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="response--trace-schema"></a>

## 📦 Response & Trace Schema

All responses conform to Pydantic v2 models defined in [`schemas.py`](./schemas.py) (`AgentResponse`):

| Field | Type | Description |
| :--- | :--- | :--- |
| **`answer`** | `str` | Grounded Markdown answer explaining architecture or bug diagnosis. |
| **`citations`** | `list` | Exact `file_path:line_number` references tied to `read_file` observations. |
| **`trace`** | `list` | Ordered log of every tool call (name, arguments, observation summary, latency). |
| **`metrics`** | `object` | Total step count, token usage, and end-to-end execution latency. |

<p align="right"><a href="#top">↑ Back to top</a></p>

---

<a id="troubleshooting"></a>

## 🔧 Troubleshooting

| Symptom | Fix |
| :--- | :--- |
| **Missing API Key Error** | Verify `.env` exists in `codebase-agent/` and contains a valid `GEMINI_API_KEY`. |
| **Frontend Cannot Reach Backend** | Confirm `uvicorn api:app --reload` is running on port `8000` before querying from `http://localhost:5173`. |
| **Repository Not Found / Path Error** | Use an absolute path (e.g., `D:\projects\my-repo`) and wrap paths with spaces in double quotes. |
| **Answer Stops Early** | Increase `--max-steps` (e.g., `8` or `10`) for larger repositories requiring deeper cross-file tracing. |

<p align="right"><a href="#top">↑ Back to top</a></p>
