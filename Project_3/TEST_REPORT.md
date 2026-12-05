# VANTA SENSE — Quality Assurance & End-to-End Test Report

**Test Date:** 2026-12-05  
**Application:** VANTA SENSE — AI-Powered Amazon Product Review Sentiment Analysis Platform  
**Overall Verification Status:** **PASS**

---

## 1. Environment Details

- **Operating System:** Windows
- **Workspace Root:** `e:\Projects\Interproject\AIML_Intern\Projects\Project_3`
- **Python Version:** `3.14.6` (`pip 26.2.2`)
- **Node.js / npm:** `v24.18.0` / `npm 11.16.0`
- **Browser Engine Tested:** Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) via `playwright-core`
- **Backend Server:** FastAPI + Uvicorn (`http://127.0.0.1:8000`)
- **Frontend Server:** React 19 + Vite (`v7.3.8`) (`http://127.0.0.1:5173`)

---

## 2. Dependency Installation Status

| Scope | Dependencies Installed & Verified | Status |
| :--- | :--- | :---: |
| **Backend ML & API** | `fastapi 0.141.1`, `uvicorn 0.53.0`, `pydantic 2.13.4`, `scikit-learn 1.9.1`, `scipy 1.18.1`, `numpy 2.5.3`, `joblib 1.6.0`, `pandas 3.1.2`, `pyarrow 26.0.1`, `datasets 5.2.0`, `huggingface_hub 1.33.0`, `matplotlib 3.11.2`, `seaborn 0.13.2`, `pytest 9.2.0`, `httpx 0.28.1` | **PASS** |
| **Frontend & Testing** | `react 19`, `react-router-dom`, `axios`, `lucide-react`, `recharts`, `motion`, `animejs`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/react`, `jsdom`, `playwright-core` (`257` packages audited cleanly) | **PASS** |

---

## 3. Dataset & ML Training Status

- **Dataset Source:** HuggingFace `fancyzhx/amazon_polarity` (Apache License 2.0)
- **Label Definition:** `0` = NEGATIVE (1–2 star reviews), `1` = POSITIVE (4–5 star reviews); 3-star reviews excluded upstream.
- **Acquired Sample:** `40,000` balanced reviews (`20,000` NEGATIVE, `20,000` POSITIVE) via streaming shuffle buffer `25,000` (`seed=42`).
- **Cleaned Dataset:** `39,998` reviews (`19,999` NEGATIVE, `19,999` POSITIVE) after removing `1` duplicate and `1` balance trim; `24,869` reviews retain explicit negation terms (`not`, `never`, `no`, `don't`, `cannot`).
- **Demo Sample CSV:** Saved at `dataset/amazon_polarity_sample_cleaned.csv` (`2,000` balanced cleaned rows).
- **Split:** Stratified 80:20 (`31,998` train / `8,000` unseen test, `random_state=42`) performed **before** TF-IDF fitting.
- **Vectorizer:** `TfidfVectorizer(max_features=10000, ngram_range=(1, 2), min_df=3, max_df=0.9, sublinear_tf=True, stop_words=None)` (`10,000` vocabulary terms fitted).
- **Serialization:** Saved fitted `Pipeline([('tfidf', ...), ('classifier', LogisticRegression(...))])` to `backend/saved_models/sentiment_model.joblib` (`0.183 MB`) and evaluation metrics to `backend/saved_models/model_metrics.json`.

---

## 4. Actual Measured Model Metrics (8,000 Held-Out Test Reviews)

| Model | Accuracy | Precision (Macro) | Recall (Macro) | F1-Score (Macro) | ROC-AUC | Deployed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Logistic Regression (TF-IDF)** | **90.79%** | **90.79%** | **90.79%** | **90.79%** | **96.76%** | **Yes** |
| Multinomial Naive Bayes (TF-IDF) | 88.49% | 88.49% | 88.49% | 88.49% | 95.26% | No |
| Calibrated Linear SVC (TF-IDF) | 91.07% | 91.08% | 91.07% | 91.07% | 96.86% | No |

**Confusion Matrix (`Logistic Regression`):**
- True Negative (TN): `3,645`
- False Positive (FP): `355`
- False Negative (FN): `382`
- True Positive (TP): `3,618`

**Generated Plot Artifacts (`reports/`):**
- `reports/confusion_matrix.png` (**PASS**)
- `reports/class_distribution.png` (**PASS**)
- `reports/model_comparison.png` (**PASS**)

---

## 5. Automated Backend Test Results (`pytest backend/tests -v`)

Executed after all backend code changes (`13 passed in 14.25s`):

| Test Case | Scope | Status |
| :--- | :--- | :---: |
| `test_text_cleaner_preserves_negations_and_strips_noise` | HTML/URL stripping & negation retention | **PASS** |
| `test_text_cleaner_handles_empty_and_invalid` | Null, whitespace, URL-only, symbol-only | **PASS** |
| `test_preprocess_dataframe_deduplicates_and_cleans` | Deduplication, invalid label/empty removal | **PASS** |
| `test_saved_model_and_metrics_exist_and_valid` | Joblib pipeline & JSON metrics validation | **PASS** |
| `test_model_service_predictions_across_scenarios` | Positive, negative, negation, short, long, special chars, invalid | **PASS** |
| `test_health_endpoint` | `GET /api/health` readiness & vocab check | **PASS** |
| `test_predict_single_positive_and_negative` | `POST /api/predict` positive, negative, token weights | **PASS** |
| `test_predict_validation_errors` | Empty, missing, oversized (`>15k`), symbol-only errors | **PASS** |
| `test_predict_batch_endpoint` | `POST /api/predict/batch` summary & probabilities | **PASS** |
| `test_predict_batch_empty_error` | Empty batch list rejection (422) | **PASS** |
| `test_csv_upload_analyze_and_errors` | `POST /api/analyze/upload` valid CSV, invalid ext, empty CSV, missing column | **PASS** |
| `test_model_metrics_and_info_endpoints` | `GET /api/model/metrics` & `GET /api/model/info` | **PASS** |
| `test_history_and_clear_endpoints` | `GET /api/history` filtering/search + `POST /api/history/clear` | **PASS** |

---

## 6. Automated Frontend Test & Production Build Results

Executed after all frontend code changes (`vitest run` + `vite build`):

| Test / Build Check | Scope | Status |
| :--- | :--- | :---: |
| `renders landing page hero, workflow, and real model metrics` | Landing page hero + metrics integration | **PASS** |
| `validates empty review and displays prediction on Sentiment Analyzer` | Empty validation, char count, prediction result | **PASS** |
| `renders Batch Analyzer and validates invalid non-CSV upload` | Non-CSV file rejection message | **PASS** |
| `renders Analytics Dashboard separating user telemetry, dataset stats, and model metrics` | Three separated analytics domains | **PASS** |
| `renders Model Information page with real confusion matrix and metrics` | Real CM counts & accuracy display | **PASS** |
| `renders History page and clears prediction history` | History list & `POST /api/history/clear` trigger | **PASS** |
| **Vite Production Build (`npm run build`)** | `2,558` modules transformed (`dist/` CSS + JS + HTML generated in `26.54s`) | **PASS** |

---

## 7. Live End-to-End Browser Test Results (Google Chrome via `playwright-core`)

Executed against live FastAPI (`127.0.0.1:8000`) + live Vite (`127.0.0.1:5173`):

| E2E Scenario | Verified Behavior | Status |
| :--- | :--- | :---: |
| **Landing Page & Interactive Demo** | Hero render, `ML ONLINE` indicator, 4 real preview cards, `90.79%` accuracy metric, live demo prediction (`POSITIVE`) | **PASS** |
| **Test Case 1: Single Review** | Empty validation error, positive review (`POSITIVE`, >50% prob), clear button, negation negative review (`NEGATIVE`, >50% prob) | **PASS** |
| **Test Case 2: Batch CSV Upload & Download** | Uploaded `dataset/sample_batch_reviews.csv`, auto-selected `review_text`, classified `20` rows (`9` positive, `11` negative), downloaded & verified 21-line output CSV | **PASS** |
| **Test Case 3: Analytics Dashboard** | Verified separated User Predictions, Training Dataset Stats (`39,998`), and Held-Out Evaluation Metrics (`90.79%`) | **PASS** |
| **Test Case 4: Model Information** | Verified `90.79%` Accuracy, CM (`3,645` / `355` / `382` / `3,618`), classification report, and all `3` Matplotlib PNGs loaded (`naturalWidth > 0`) | **PASS** |
| **Test Case 5: History & Clear** | Verified saved entries, search filter (`"useless"`), and `Clear History` reset to empty state | **PASS** |
| **Test Case 6: Outage & Recovery** | Stopped FastAPI server, verified `API OFFLINE` + `ML Backend Connection Issue` alert banner on submit; restarted FastAPI and verified `ML ONLINE` + `POSITIVE` recovery | **PASS** |
| **Animations, Console & Responsive Checks** | `0` console errors, `0` uncaught page errors, `0` HTTP 4xx/5xx errors; `0` horizontal overflow on Desktop (`1440px`), Tablet (`768px`), and Mobile (`390px`); mobile drawer toggle verified; `prefers-reduced-motion: reduce` verified | **PASS** |

---

## 8. Issues Discovered & Fixed During Testing

1. **FastAPI 422 Serialization Crash (`backend/app/main.py`)**:
   - *Root Cause:* Pydantic v2 embeds raw `ValueError` instances inside `exc.errors()[0]["ctx"]["error"]`, causing `json.dumps` inside `JSONResponse` to raise `TypeError` on validation failures.
   - *Fix:* Wrapped `exc.errors()` with `fastapi.encoders.jsonable_encoder(exc.errors())` and migrated deprecated `HTTP_422_UNPROCESSABLE_ENTITY` to `HTTP_422_UNPROCESSABLE_CONTENT`. Verified by `test_predict_validation_errors` and `test_predict_batch_empty_error`.
2. **SQLite Connection Resource Leaks (`backend/app/services/history_service.py`)**:
   - *Root Cause:* Python's `with sqlite3.connect(...) as conn:` commits/rolls back transactions but does not close the connection, raising `ResourceWarning: unclosed database` under `-W default`.
   - *Fix:* Converted `_connect()` into a `@contextmanager` that closes the connection in `finally:`. Verified with `pytest backend/tests -v -W default` (`0` project warnings).
3. **Navbar Route Click Blocked by `AnimatedBackground` (`frontend/src/animations/motion-primitives/AnimatedBackground.jsx`)**:
   - *Root Cause:* `cloneElement` overwrote `child.props.onClick` with `{ onClick: () => handleSetActiveId(id) }`, preventing React Router navigation clicks in `Navbar.jsx`.
   - *Fix:* Preserved and invoked `child.props.onClick?.(e)` (and `onMouseEnter`/`onMouseLeave`) alongside `handleSetActiveId`. Verified in Chrome E2E across all routes.
4. **Route Transition DOM Detachment (`frontend/src/layouts/MainLayout.jsx`)**:
   - *Root Cause:* `AnimatePresence mode="wait"` wrapping `<Routes>` without frozen location caused newly switched route content to mount inside an exiting container and unmount 240ms later.
   - *Fix:* Replaced exiting `AnimatePresence` wrapper around `<Routes>` with an immediate enter transition keyed by `location.pathname` and removed magnetic hover translation from form submit buttons. Verified in Chrome E2E batch file upload & form submission.
5. **ESLint React 19 Hook & Ref Diagnostics (`frontend/src/`)**:
   - *Root Cause:* ESLint (`eslint-plugin-react-hooks`) flagged `13` issues across `AnimatedBackground.jsx`, `BlurText.jsx`, `Magnet.jsx`, `Particles.jsx`, `ShinyText.jsx`, `SpotlightCard.jsx`, `Navbar.jsx`, `useModelData.js`, `AnalyticsPage.jsx`, and `LandingPage.jsx` (`react-hooks/set-state-in-effect`, `react-hooks/refs` reading/mutating refs during render, and unused `wrap`).
   - *Fix:* Moved ref synchronization into effects, switched `AnimatedBackground` controlled prop resolution to render-time derivation, replaced `useEffect` state resets in `Navbar` with click handlers, converted effect data-loading hooks to promise continuations, and removed unused variables in `Particles.jsx`, `CountUp.jsx`, and `ShinyText.jsx`. Verified `npm run lint` passes with `0` errors and `0` warnings.
6. **Below-Fold Report Plots Lazy Loading (`frontend/src/pages/ModelInfoPage.jsx`) & Missing Favicon (`frontend/public/favicon.svg`)**:
   - *Root Cause:* `loading="lazy"` prevented off-screen report PNGs from loading until scrolled into view, and missing `/favicon.svg` caused a 404 console error.
   - *Fix:* Removed `loading="lazy"` on the 3 report PNGs and added `frontend/public/favicon.svg` + link tag in `index.html`. Verified `0` console errors, `0` console warnings, and `3/3` loaded plots.
7. **Vite Production Bundle Chunk Warning & Port-Agnostic Proxy (`frontend/vite.config.js`, `frontend/src/services/api.js`, `backend/app/main.py`)**:
   - *Root Cause:* Single monolithic bundle exceeded Vite's `500 kB` threshold (`1,122 kB`), and hardcoded port `5173` checks could fail if an unrelated local app occupied `5173` and Vite shifted to `5174`.
   - *Fix:* Configured `manualChunks` (`react-vendor`, `motion-vendor`, `charts-vendor`, `anime-vendor`) keeping every chunk under `500 kB`, switched Vite dev API routing to `import.meta.env.DEV ? '/api' : ...`, added `allow_origin_regex` for local ports in FastAPI CORS, and handled HTTP `500` proxy errors cleanly when Uvicorn is offline. Verified clean `vite build` (`7.62s`) and outage recovery check.

---

## 9. Remaining Limitations

- **Built-in Chrome DevTools MCP Session:** The external `browser` agent could not attach to an existing interactive desktop Chrome instance (`DevToolsActivePort` not enabled on the host profile), so full browser E2E testing was executed directly using `playwright-core` launching the installed Google Chrome binary (`C:\Program Files\Google\Chrome\Application\chrome.exe`) in headless mode.
- **Model Scope:** Trained on binary polarity (`NEGATIVE` vs. `POSITIVE`, 3-star neutral reviews excluded upstream). Sarcastic or mixed-sentiment reviews yield calibrated statistical probabilities rather than multi-class neutral labels.
