# VANTA SENSE
### AI-Powered Amazon Product Review Sentiment Analysis Platform

> **"Understand Every Review. Discover Every Sentiment."**

VANTA SENSE is an end-to-end supervised Machine Learning and Natural Language Processing (NLP) web platform that classifies Amazon product reviews into **POSITIVE** or **NEGATIVE** sentiment, exposes calibrated class probabilities and contributing n-gram weights, processes bulk CSV datasets, and visualizes real model performance alongside application telemetry.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Project Objectives](#project-objectives)
- [Technologies](#technologies)
- [Dataset Source & Attribution](#dataset-source--attribution)
- [Dataset Description](#dataset-description)
- [Data Preprocessing](#data-preprocessing)
- [TF-IDF Feature Extraction](#tf-idf-feature-extraction)
- [Model Architecture & Comparison](#model-architecture--comparison)
- [Training Workflow](#training-workflow)
- [Evaluation Results](#evaluation-results)
- [Confusion Matrix](#confusion-matrix)
- [API Documentation](#api-documentation)
- [Installation Instructions](#installation-instructions)
- [How to Train the Model](#how-to-train-the-model)
- [How to Start the Backend](#how-to-start-the-backend)
- [How to Start the Frontend](#how-to-start-the-frontend)
- [Screenshots & Visual Reports](#screenshots--visual-reports)
- [Future Enhancements](#future-enhancements)

---

## Project Overview

E-commerce teams and shoppers process thousands of product reviews daily. VANTA SENSE turns unstructured product review text into structured sentiment signals using a real Scikit-learn NLP pipeline (`TfidfVectorizer` + `LogisticRegression`) trained on Amazon product reviews, served through a FastAPI backend, and paired with an animated dark-obsidian React interface.

Every prediction displayed in the UI comes from live HTTP communication with the serialized Python ML model—zero simulated predictions and zero hardcoded metrics.

## Problem Statement

Customer reviews contain noisy HTML markup, embedded URLs, colloquial phrasing, and critical sentiment-inverting negations (`not`, `never`, `no`, `don't`). Traditional naive keyword filters frequently misclassify negated praise (`"not good at all"`) or fail to quantify confidence. A scalable supervised pipeline is needed to normalize reviews reliably while preserving negation semantics and providing calibrated probabilities.

## Project Objectives

1. Acquire, inspect, and clean a balanced sample of real Amazon product reviews (`fancyzhx/amazon_polarity`).
2. Build a leakage-free TF-IDF + supervised text classification pipeline in Scikit-learn that preserves negation tokens.
3. Benchmark candidate classifiers (`LogisticRegression`, `MultinomialNB`, `CalibratedClassifierCV(LinearSVC)`) on a stratified 80:20 holdout split.
4. Serialize the fitted pipeline with Joblib and expose single, batch, CSV upload, model telemetry, and SQLite history endpoints via FastAPI.
5. Deliver a high-contrast black/crimson (`#080808` / `#E50935`) animated React frontend featuring single-review analysis, batch CSV processing, analytics dashboards, prediction history, and educational ML walkthroughs.

## Technologies

- **Machine Learning & Data**: Python 3.14, Scikit-learn 1.9.1, Pandas, NumPy, SciPy, Joblib, HuggingFace `datasets`, Matplotlib, Seaborn
- **Backend API**: FastAPI, Pydantic v2, Uvicorn, SQLite3, Pytest + FastAPI `TestClient`
- **Frontend UI & Visualization**: React 19, Vite, Tailwind CSS v4, React Router, Axios, Lucide React, Recharts
- **Animation & Motion**: Motion (`motion/react`), React Bits (`Particles`, `BlurText`, `Magnet`, `SpotlightCard`, `CountUp`, `ShinyText`), Anime.js v4 (`createTimeline`, `animate`, `stagger`), Motion Primitives (`TextEffect`, `BorderTrail`, `Spotlight`, `AnimatedBackground`, `GlowEffect`)
- **Frontend Testing**: Vitest, React Testing Library, jsdom

## Dataset Source & Attribution

- **Dataset**: Amazon Review Polarity (`fancyzhx/amazon_polarity`)
- **URL**: https://huggingface.co/datasets/fancyzhx/amazon_polarity
- **License**: Apache License 2.0
- **Original Authors**: Julian McAuley & Jure Leskovec (*RecSys 2013*); Polarity benchmark curated by Xiang Zhang, Junbo Zhao, and Yann LeCun (*NIPS 2015*)

## Dataset Description

- **Fields**: `title` (review headline), `content` (review body), `label` (`0` or `1`)
- **Label Definitions**:
  - `0` — **NEGATIVE** (derived from 1-star and 2-star Amazon product reviews)
  - `1` — **POSITIVE** (derived from 4-star and 5-star Amazon product reviews)
  - **Excluded**: 3-star reviews are excluded as neutral upstream
- **Sampling Method**: Configurable balanced streaming sample from the `train` split using shuffle buffer `25,000` and `seed=42` (`40,000` reviews acquired: `20,000` negative + `20,000` positive).
- **Cleaned Corpus**: `39,998` reviews (`19,999` NEGATIVE / `19,999` POSITIVE — exact `50.0% / 50.0%` balance) after removing 1 duplicate review and 1 balance trim.
- **Quality Stats**: Average length `78.21` words (`427.05` chars); `24,869` cleaned reviews retain explicit negation terms.
- **Demonstration Sample**: Saved at `dataset/amazon_polarity_sample_cleaned.csv` (`2,000` balanced cleaned rows).

## Data Preprocessing

Implemented in `backend/training/preprocess.py` and `backend/training/text_cleaner.py`:

1. Load records using Pandas and inspect missing values and label validity.
2. Combine `title` and `content` into unified review text.
3. Unescape HTML entities (`&amp;`, `&quot;`, etc.) and strip HTML markup tags (`<br>`, `<p>`).
4. Remove HTTP/HTTPS/WWW URLs and control characters.
5. Convert text to lowercase while normalizing curly apostrophes so contractions (`don't`, `can't`) remain intact.
6. Normalize whitespace and filter non-alphabetic noise records.
7. Remove exact duplicate cleaned reviews and verify 50/50 class balance.
8. **Preserve Negations**: Do *not* apply English stop-word removal so words like `not`, `never`, `no`, `nor`, `neither`, `cannot`, and `don't` remain active in unigram and bigram features.

## TF-IDF Feature Extraction

TF-IDF (**Term Frequency – Inverse Document Frequency**) transforms text into numerical vectors where each term $t$ in review $d$ receives weight:

$$\text{tfidf}(t, d) = (1 + \log \text{tf}(t, d)) \cdot \log \frac{1 + N}{1 + \text{df}(t)} + 1$$

- **Configuration**: `max_features=10000`, `ngram_range=(1, 2)`, `min_df=3`, `max_df=0.9`, `sublinear_tf=True`, `stop_words=None`
- **Data Leakage Prevention**: The dataset is split using `train_test_split(..., test_size=0.20, stratify=y, random_state=42)` **before** fitting `TfidfVectorizer`. The vectorizer fits strictly inside the Scikit-learn `Pipeline` on the `31,998` training reviews.

## Model Architecture & Comparison

All candidate classifiers share the identical TF-IDF preprocessing and stratified `80:20` split (`31,998` train / `8,000` unseen test):

| Model | Accuracy | Precision (Macro) | Recall (Macro) | F1-Score (Macro) | ROC-AUC | Probabilities | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Logistic Regression (TF-IDF)** | **90.79%** | **90.79%** | **90.79%** | **90.79%** | **96.76%** | Native `predict_proba` | **Deployed** |
| Multinomial Naive Bayes (TF-IDF) | 88.49% | 88.49% | 88.49% | 88.49% | 95.26% | Native `predict_proba` | Benchmark |
| Calibrated Linear SVC (TF-IDF) | 91.07% | 91.08% | 91.07% | 91.07% | 96.86% | Sigmoid Calibrated | Benchmark |

**Selection Rationale**: Logistic Regression is retained as the deployed production model because it matches benchmark accuracy within `0.28%`, produces natively calibrated log-odds probabilities, executes rapidly, and exposes linear `coef_` weights directly for per-token explainability. Notice that the highest negative learned weight is `"not"` (`-9.8785`), followed by `"boring"` (`-6.8350`) and `"not worth"` (`-4.9702`), confirming the impact of negation preservation.

## Training Workflow

1. `backend/training/acquire_dataset.py` streams balanced samples from HuggingFace `fancyzhx/amazon_polarity`.
2. `backend/training/preprocess.py` normalizes text, strips HTML/URLs, deduplicates, and writes a cleaned demonstration CSV.
3. `backend/training/train.py` runs stratified 80:20 splitting, fits `Pipeline([('tfidf', TfidfVectorizer(...)), ('classifier', LogisticRegression(...))])`, evaluates all benchmarks, generates plots in `reports/`, and serializes `backend/saved_models/sentiment_model.joblib` (`0.183 MB`) alongside `backend/saved_models/model_metrics.json`.

## Evaluation Results

Measured on `8,000` held-out test reviews (`4,000` NEGATIVE, `4,000` POSITIVE):

- **Accuracy**: `90.79%`
- **Precision (Macro)**: `90.79%` (`NEGATIVE`: `90.51%`, `POSITIVE`: `91.06%`)
- **Recall (Macro)**: `90.79%` (`NEGATIVE`: `91.13%`, `POSITIVE`: `90.45%`)
- **F1-Score (Macro)**: `90.79%` (`NEGATIVE`: `90.82%`, `POSITIVE`: `90.76%`)
- **ROC-AUC**: `96.76%`

## Confusion Matrix

| Actual \ Predicted | NEGATIVE (0) | POSITIVE (1) |
| :--- | :---: | :---: |
| **NEGATIVE (0)** | **3,645** (TN) | 355 (FP) |
| **POSITIVE (1)** | 382 (FN) | **3,618** (TP) |

## API Documentation

Base URL: `http://127.0.0.1:8000/api` (Interactive Swagger docs at `/docs`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service status, loaded model check, DB connectivity, uptime |
| `POST` | `/api/predict` | Single-review inference (`review_text`) returning sentiment, probabilities, timing, and token weights |
| `POST` | `/api/predict/batch` | Vectorized batch inference over JSON list (`reviews`) |
| `POST` | `/api/analyze/upload` | Multipart CSV upload with validation, optional `column_name`, batch summary, and predictions |
| `GET` | `/api/model/metrics` | Real persisted training/evaluation report JSON |
| `GET` | `/api/model/info` | Detailed pipeline architecture, parameters, dataset provenance, and top learned features |
| `GET` | `/api/history` | Filterable & searchable prediction history (`sentiment`, `search`, `limit`) + user telemetry |
| `POST` | `/api/history/clear` | Clears SQLite prediction history table |
| `GET` | `/api/reports/{plot_name}` | Serves generated PNG plots (`confusion_matrix.png`, `class_distribution.png`, `model_comparison.png`) |

## Installation Instructions

### Prerequisites
- Python `3.10+` (verified on Python `3.14.6`)
- Node.js `18+` and npm (verified on Node `v24.18.0`, npm `11.16.0`)

### 1. Backend Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 2. Frontend Dependencies
```bash
cd frontend
npm install
```

Optionally copy `frontend/.env.example` to `frontend/.env` to customize `VITE_API_BASE_URL` or `VITE_GITHUB_REPO_URL`.

## How to Train the Model

From the repository root:

```bash
python backend/training/train.py --sample-size 40000 --seed 42
```

Artifacts produced:
- `backend/saved_models/sentiment_model.joblib`
- `backend/saved_models/model_metrics.json`
- `dataset/amazon_polarity_sample_cleaned.csv`
- `reports/confusion_matrix.png`, `reports/class_distribution.png`, `reports/model_comparison.png`

## How to Start the Backend

```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## How to Start the Frontend

```bash
cd frontend
npm run dev
```

Open `http://127.0.0.1:5173` in your browser.

## Screenshots & Visual Reports

Training evaluation plots generated directly by `backend/training/evaluate.py`:

- Confusion Matrix: [reports/confusion_matrix.png](reports/confusion_matrix.png)
- Class Distribution & Split: [reports/class_distribution.png](reports/class_distribution.png)
- Classifier Benchmark Comparison: [reports/model_comparison.png](reports/model_comparison.png)

## Future Enhancements

- Multi-class sentiment support (1–5 star ordinal regression or neutral class modeling).
- Optional transformer fine-tuning (`DistilBERT`) toggle alongside low-latency TF-IDF inference.
- Aspect-based sentiment extraction (e.g., battery life vs. build quality vs. shipping).
- Docker Compose orchestration for one-command deployment.
