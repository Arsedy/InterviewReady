# InterviewReady — Local-First DSA & System Design Practice Platform

A local-first web workbench inspired by NeetCode for practicing **Data Structures & Algorithms (DSA)** and **System Design** without databases, accounts, or telemetry.

- **1-Command Launch:** Run the entire frontend + backend stack with `docker compose up --build`.
- **Plain-Text Local Storage (`/data`):** Problems, solutions, progress, and system design documents live as human-readable JSON and Markdown files mounted directly into the container so your notes stay on disk and easy to version with Git.
- **Flexible AI Connectivity:** Connects to local **Ollama**, **vLLM**, **LM Studio**, **llama.cpp**, or any **external OpenAI-compatible AI endpoint** via `.env` or the in-app Settings dialog. Both fonts (`@fontsource`) and Monaco Editor are bundled locally with zero CDN calls.

---

## Project Structure

```text
InterviewReady/
├── .env.example                 # Template for local/external AI links & Docker ports
├── docker-compose.yml           # 1-command full-stack setup
├── .github/workflows/ci.yml     # Automated tests, build, and Docker site check on push
├── backend/                     # FastAPI API + Python snippet runner + Ollama/vLLM client
│   ├── Dockerfile
│   ├── .env.example
│   ├── requirements.txt
│   ├── app/
│   └── tests/
├── frontend/                    # React + Vite + TypeScript + Tailwind + local Monaco Editor
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/
└── data/                        # Local practice content (JSON + Markdown, mounted in Docker)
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

## 1-Command Quick Start (Docker Compose)

1. *(Optional)* Copy `.env.example` to `.env` if you want to customize ports, model name, or an external Ollama/vLLM URL:
   ```bash
   cp .env.example .env
   ```
2. Start everything in one command:
   ```bash
   docker compose up --build
   ```
3. Open **http://localhost:5173** in your browser.

All edits you make to problems, solutions, and system design notes are persisted directly to your local `./data` folder via the bind mount. Stop the stack anytime with `docker compose down`.

---

## Connecting Ollama, vLLM, or an External AI Service

Edit your root `.env` (copied from [`.env.example`](./.env.example)) or configure it live in the **Settings** modal inside the app:

### Option A: Local Ollama on your host machine (default in Docker)
Docker Compose includes `host.docker.internal:host-gateway` so the container can reach AI services running on your host OS:
```env
AI_PROVIDER=ollama
AI_TARGET=local
LOCAL_AI_URL=http://host.docker.internal:11434
AI_MODEL=qwen2.5:7b
```
Ensure Ollama is running on your host (`ollama serve`) and pull a model (`ollama pull qwen2.5:7b`).

### Option B: Local or Remote vLLM / OpenAI-Compatible Server
Works with **vLLM**, **LM Studio**, **llama.cpp server**, or any remote OpenAI-compatible API:
```env
AI_PROVIDER=openai_compatible
AI_TARGET=external
EXTERNAL_AI_URL=http://192.168.1.50:8000/v1
AI_MODEL=Qwen/Qwen2.5-Coder-7B-Instruct
AI_API_KEY=your-optional-token
```
- `AI_API_KEY` stays strictly in `.env` (or gitignored `data/.ai_key`) and is never written to `data/settings.json`.
- When your AI service is offline, the header shows a non-blocking offline badge, all coding/notes features continue working, and **Suggest next problem** falls back to a local rule-based recommender over `/data`.

---

## Alternative: Running Without Docker (Native Dev Mode)

### Backend (FastAPI)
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

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open **http://127.0.0.1:5173** (Vite proxies `/api/*` to `http://127.0.0.1:8000`).

---

## Continuous Integration (`.github/workflows/ci.yml`)

Every push and pull request runs three automated checks:
1. **Backend unit tests** (`pytest -v`)
2. **Frontend type-check & production build** (`tsc && vite build`)
3. **Docker Compose full-stack site smoke check** — builds and starts both containers, verifies the rendered Nginx SPA at `:5173`, checks `/api/health`, `/api/dsa`, `/api/system-design`, `/api/ai/status`, and executes a Python test snippet via `/api/dsa/run`.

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
