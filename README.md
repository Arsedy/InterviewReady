# InterviewReady — Local-First DSA & System Design Practice Platform

A 100% local-only web workbench inspired by NeetCode for practicing **Data Structures & Algorithms (DSA)** and **System Design** without databases, accounts, telemetry, or external cloud APIs.

- **Zero External Network Calls at Runtime:** Both fonts (`@fontsource`) and Monaco Editor (`monaco-editor`) are bundled locally. All AI calls go strictly to your local Ollama server (`localhost` / `127.0.0.1`).
- **Plain-Text Local Storage (`/data`):** Problems, solutions, progress, and system design documents live as human-readable JSON and Markdown files you can edit, diff, and version with Git.

---

## Project Structure

```text
InterviewReady/
├── backend/                     # FastAPI local API + Python snippet runner + Ollama proxy
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── models.py
│   │   ├── storage.py
│   │   ├── code_runner.py
│   │   ├── ollama_client.py
│   │   └── routers/
│   ├── tests/
│   ├── .env.example
│   └── requirements.txt
├── frontend/                    # React + Vite + TypeScript + Tailwind + local Monaco Editor
│   └── src/
└── data/                        # All local practice content (JSON + Markdown)
    ├── settings.json
    ├── dsa/
    │   ├── index.json
    │   ├── problems/<id>.md
    │   └── solutions/<id>.<ext>
    └── system-design/
        ├── index.json
        └── notes/<id>.md
```

---

## Quick Start (Local Setup)

### Prerequisites
- **Python 3.11+**
- **Node.js 20+** and **npm**
- **Ollama** (optional — app works completely offline without it)

### 1. Start the Backend (FastAPI)

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Verify the API is up: `http://127.0.0.1:8000/api/health`

### 2. Start the Frontend (React + Vite)

Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173** in your browser. Vite proxies `/api/*` directly to `http://127.0.0.1:8000`.

---

## Connecting Local Ollama (Optional)

1. Install Ollama from [ollama.com](https://ollama.com).
2. Pull a local coding/reasoning model (default is `qwen2.5:7b`):
   ```bash
   ollama pull qwen2.5:7b
   # or: ollama pull llama3.1:8b
   ```
3. Ensure the local Ollama daemon is running:
   ```bash
   ollama serve
   ```
4. The header badge in InterviewReady automatically detects Ollama at `http://localhost:11434`. Click the badge or the **Settings** gear icon to pick any installed local model or edit `backend/.env`.

When Ollama is offline:
- A non-blocking **Ollama offline** badge appears in the header.
- All DSA, System Design, Markdown editing, Monaco coding, and Python execution features work normally.
- **Suggest next problem** automatically falls back to a local heuristic over `/data/dsa/index.json` and `/data/system-design/index.json`.

---

## Running Backend Tests

```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

---

## Data Schemas

### `/data/dsa/index.json`
```json
{
  "version": 1,
  "problems": [
    {
      "id": "two-sum",
      "title": "Two Sum",
      "category": "Arrays & Hashing",
      "difficulty": "easy",
      "status": "solved",
      "last_practiced": "2026-12-01",
      "tags": ["hash-map", "array"],
      "solution_ext": "py"
    }
  ]
}
```

### `/data/system-design/index.json`
```json
{
  "version": 1,
  "designs": [
    {
      "id": "url-shortener",
      "title": "URL Shortener (TinyURL)",
      "difficulty": "medium",
      "status": "review",
      "last_practiced": "2026-12-01",
      "tags": ["base62", "caching", "read-heavy", "key-generation"]
    }
  ]
}
```
