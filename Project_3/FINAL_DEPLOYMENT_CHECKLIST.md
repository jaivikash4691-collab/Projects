# VANTA SENSE — Final Render FREE Plan Deployment Checklist

**Prepared For:** Render Free Web Service (FastAPI + ML Backend) & Render Static Site (React Frontend)  
**Repository Layout:** `e:\Projects\Interproject\AIML_Intern\Projects\Project_3`  
**Audit & Preparation Date:** 2026-12-05

---

## 1. GitHub Readiness

| Item | Status | Observed Details |
| :--- | :---: | :--- |
| `.gitignore` exclusions | **PASS** | Verified via `git check-ignore`: `.env`, `.env.local`, `.env.*.local`, `backend/.env`, `frontend/.env`, `node_modules/`, `frontend/node_modules/`, `dist/`, `frontend/dist/`, `__pycache__/`, `.pytest_cache/`, `*.db`, `*.sqlite*`, `*.log`, `dataset/*.parquet`, `dataset/raw_*.csv`, `reports/e2e_screenshots/` are all ignored. |
| Secrets & credentials scan | **PASS** | Inspected `backend/` and `frontend/src/` — zero API keys, passwords, or private tokens exist in source files. |
| Pre-trained ML artifact tracked | **PASS** | `backend/saved_models/sentiment_model.joblib` (`191,445 bytes` / `0.183 MB`) and `backend/saved_models/model_metrics.json` (`10,396 bytes`) are **not** gitignored and require **no** Git LFS. |
| Evaluation report plots tracked | **PASS** | `reports/confusion_matrix.png`, `reports/class_distribution.png`, and `reports/model_comparison.png` are present and included by `Dockerfile` (`COPY reports/ /app/reports/`). |
| `.dockerignore` hygiene | **PASS** | Added `.dockerignore` excluding local `.db` files, `__pycache__/`, `.pytest_cache/`, `.env*`, `frontend/`, and `dataset/*.parquet` from the backend Docker build context. |
| **Git Repository Root Setup** | **ACTION REQUIRED** | `Project_3` is currently an untracked subdirectory inside the parent `AIML_Intern` repository. Before deploying via GitHub on Render, initialize a dedicated Git repo inside `Project_3` (or ensure Render uses the dedicated repo root containing `Dockerfile`, `render.yaml`, `backend/`, `frontend/`, `reports/`). |

---

## 2. Frontend Deployment Settings (Render Static Site)

- **Service Type:** Static Site
- **Root Directory:** `frontend`
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
- **SPA Rewrite Rule (for React Router `BrowserRouter`):**
  - **Source:** `/*`
  - **Destination:** `/index.html`
  - **Action:** `Rewrite`
  - *(Also backed by `frontend/public/_redirects` and `render.yaml`)*
- **Axios Timeout & API Base URL Hardening Applied:**
  - `frontend/src/services/api.js` default timeout increased from `30000` ms to **`120000` ms** (`2` minutes) for both `apiClient` and `analyzeCsvUpload`, covering Render Free cold starts (~30–50s).
  - `resolveApiBaseUrl()` strips trailing slashes from `VITE_API_BASE_URL` and automatically appends `/api` if omitted. All frontend API calls route exclusively through `frontend/src/services/api.js`.

**Production Frontend Build Status:**
- `npm run lint` (`eslint .`): **PASS** (`0` errors, `0` warnings)
- `npm test` (`vitest run`): **PASS** (`7/7` tests passed, including `120000` ms timeout & `resolveApiBaseUrl` assertions)
- `npm run build` (`vite build`): **PASS** (`2,558` modules transformed, zero chunk-size warnings)

---

## 3. Backend Deployment Settings (Render Free Web Service)

### Option A — Docker Web Service (Recommended — Matches `Dockerfile` & `render.yaml`)
- **Runtime:** `Docker`
- **Root Directory:** `.` *(repository root)*
- **Dockerfile Path:** `./Dockerfile`
- **Docker Base Image:** `python:3.14-slim`
- **Requirements File:** `backend/requirements-prod.txt` (`fastapi>=0.115.0`, `uvicorn>=0.32.0`, `pydantic>=2.9.0`, `python-multipart>=0.0.32`, `scikit-learn==1.9.1`, `pandas>=2.2.0`, `numpy>=2.0.0`, `scipy>=1.14.0`, `joblib>=1.4.0`)
- **Start Command (`Dockerfile` CMD):** `uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}`
- **Health Check Path:** `/api/health`

### Option B — Native Python Web Service (Alternative)
- **Runtime:** `Python 3` (set `PYTHON_VERSION=3.14.6` to match `scikit-learn==1.9.1` pickle version)
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements-prod.txt` *(or `pip install -r requirements.txt` if training libs are also wanted)*
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/health`

---

## 4. Environment Variables

### Backend Service (`vanta-sense-api`)
| Name | Required | Example Value | Notes |
| :--- | :---: | :--- | :--- |
| `VANTA_CORS_ORIGINS` | **Yes** | `https://vanta-sense-web.onrender.com` | Comma-separated frontend origins; trailing slashes are automatically trimmed in `backend/app/config.py`. |
| `PORT` | Auto | `10000` | Automatically injected by Render. |
| `VANTA_HISTORY_DB_PATH` | Optional | `/tmp/vanta_history.db` | Defaults to `backend/vanta_history.db` (ephemeral on Render Free). |

### Frontend Static Site (`vanta-sense-web`)
| Name | Required | Example Value | Notes |
| :--- | :---: | :--- | :--- |
| `NODE_VERSION` | **Yes** | `22.12.0` | Required because Vite `7.3.8` specifies Node `^20.19.0 \|\| >=22.12.0`. |
| `VITE_API_BASE_URL` | **Yes** | `https://vanta-sense-api.onrender.com/api` | Baked into bundle at `vite build` time; `api.js` normalizes missing `/api` or trailing `/`. |
| `VITE_GITHUB_REPO_URL` | Optional | `https://github.com/<your-username>/vanta-sense` | Sets the repository link in `Footer.jsx`. |

---

## 5. Docker Build Status, ML Model Loading & API Health Verification

| Verification Check | Status | Observed Result |
| :--- | :---: | :--- |
| **Docker CLI Image Build** | **NOT TESTED** | `docker` CLI is not installed in this local Windows environment (`docker: command not found`). `Dockerfile` and `.dockerignore` were verified by inspection and will build remotely on Render during deploy. |
| **Exact `Dockerfile` Start Command & Dynamic `PORT`** | **PASS** | Executed `uvicorn backend.app.main:app --host 0.0.0.0 --port 10000` with `VANTA_CORS_ORIGINS=http://127.0.0.1:4173`; server bound cleanly to `0.0.0.0:10000`. |
| **ML Model Loading & Memory** | **PASS** | Loaded `backend/saved_models/sentiment_model.joblib` (`0.183 MB`, `scikit-learn 1.9.1`, `joblib 1.6.0`, `10,000` TF-IDF vocab) once at startup; full FastAPI + model RSS memory measured at `192.47 MB` (within Render Free `512 MB` limit). |
| **API Health & Backend Suite (`pytest backend/tests -v -W default`)** | **PASS** | `14/14` tests passed (`4.75s`), covering `/api/health`, `/api/predict`, `/api/predict/batch`, `/api/analyze/upload`, `/api/model/metrics`, `/api/model/info`, `/api/history`, `/api/history/clear`, `/api/reports/confusion_matrix.png`, and `VANTA_CORS_ORIGINS` trailing-slash preflight handling. |
| **Cross-Origin Frontend ↔ Backend Production E2E** | **PASS** | Compiled production `frontend/dist` with `VITE_API_BASE_URL=http://127.0.0.1:10000/api`, served via `vite preview` on `127.0.0.1:4173`, and verified all 7 Chrome E2E workflows against `0.0.0.0:10000` (`ALL_E2E_PASSED`, `0` console errors, `0` console warnings, `0` page errors, `20`-row batch CSV + download verified, `3/3` plots loaded). |

---

## 6. Remaining Manual Deployment Steps (Render Free Plan)

1. **Create a Dedicated GitHub Repository:**
   ```powershell
   cd e:\Projects\Interproject\AIML_Intern\Projects\Project_3
   git init
   git add .
   git commit -m "Prepare VANTA SENSE for Render deployment"
   git branch -M main
   git remote add origin https://github.com/<your-username>/vanta-sense.git
   git push -u origin main
   ```
   *(Verify on GitHub that `.env`, `node_modules/`, `*.db`, and `dataset/*.parquet` were not pushed, and that `backend/saved_models/sentiment_model.joblib` and `reports/*.png` are present.)*

2. **Deploy on Render (Blueprint or Two-Service Setup):**
   - **Blueprint Option:** In Render Dashboard → **New +** → **Blueprint** → select your `vanta-sense` GitHub repo (reads `render.yaml` automatically).
   - **Manual Option:**
     1. Deploy **Web Service** (`vanta-sense-api`) using Docker (`./Dockerfile`, Free plan, Health Check `/api/health`) and note its `https://<api-name>.onrender.com` URL.
     2. Deploy **Static Site** (`vanta-sense-web`, Root Directory `frontend`, Build `npm install && npm run build`, Publish `dist`, Rewrite `/* -> /index.html`, env vars `NODE_VERSION=22.12.0`, `VITE_API_BASE_URL=https://<api-name>.onrender.com/api`, `VITE_GITHUB_REPO_URL`).
     3. Copy the resulting Static Site URL (`https://<web-name>.onrender.com`) back into the backend's **`VANTA_CORS_ORIGINS`** environment variable (no trailing slash needed, though handled safely) and trigger a quick backend restart/redeploy.

3. **Post-Deploy Smoke Test:**
   - Open `https://<api-name>.onrender.com/api/health` and confirm `{"status": "healthy", "model_loaded": true}`.
   - Open `https://<web-name>.onrender.com` (first load may take 30–50s if the free backend was asleep), confirm the navbar badge turns **`ML ONLINE`**, and test both single-review prediction and `dataset/sample_batch_reviews.csv` upload.
   - *(Note: On Render Free, SQLite prediction history in `vanta_history.db` is ephemeral and resets when the container restarts or sleeps.)*
