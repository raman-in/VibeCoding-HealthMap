# HealthMap Dashboard — Technical Architecture

> **Version:** 1.1 | **Date:** March 7, 2026 | **Status:** Approved
>
> **v1.1 Change:** Added Section 2.6 — Cross-Lab Parameter Normalization Engine

---

## 1. Architecture Overview

HealthMap is a **single-machine, privacy-first web application**. All data — reports, extracted parameters, user profiles — stays on the user's device. There is no mandatory cloud dependency; the only optional external call is to a hosted AI API (Gemini / OpenAI) for enhanced extraction accuracy.

```
Browser (HTML + Vanilla JS + Chart.js)
        │
        │  REST API (HTTP/JSON)
        ▼
FastAPI Backend (Python 3.11)
        │           │            │
        ▼           ▼            ▼
  OCR Engine    SQLite DB    File Storage
  (Tesseract)  (SQLAlchemy)  (/uploads)
        │
        ▼ (optional)
  Gemini AI API
```

---

## 2. Complete Tech Stack at a Glance

> One-stop reference for every technology used in HealthMap, end-to-end.

### 2.1 Frontend

| Layer | Technology | Version | License | Purpose |
|---|---|---|---|---|
| Markup | **HTML5** | — | Open Standard | App structure and pages |
| Styling | **Tailwind CSS** | v3 (CDN) | MIT | Utility-first responsive styling, glassmorphism effects |
| Charting | **Chart.js** | v4 (CDN) | MIT | Line, bar, radar, doughnut, sparkline charts |
| Logic | **Vanilla JavaScript** | ES6+ | Open Standard | SPA routing, API calls, DOM updates |
| Icons | **Lucide Icons** | latest (CDN) | ISC | SVG icon set |
| Fonts | **Inter + JetBrains Mono** | (Google Fonts CDN) | OFL | Typography — UI text + numeric values |

### 2.2 Backend

| Layer | Technology | Version | License | Purpose |
|---|---|---|---|---|
| Language | **Python** | 3.11+ | PSF | Primary backend language |
| Framework | **FastAPI** | ≥ 0.110 | MIT | REST API server, auto OpenAPI docs |
| ASGI Server | **Uvicorn** | ≥ 0.27 | BSD | Local development & production server |
| Validation | **Pydantic v2** | ≥ 2.6 | MIT | Request/response schema validation |
| File Uploads | **python-multipart** | ≥ 0.0.9 | Apache 2.0 | Multipart form parsing for report uploads |
| Env Config | **python-dotenv** | ≥ 1.0 | BSD | API key management via `.env` |

### 2.3 OCR & Document Parsing

| Layer | Technology | Version | License | Purpose |
|---|---|---|---|---|
| PDF → Image | **pdf2image** | ≥ 1.17 | MIT | Converts PDF pages to images for OCR |
| PDF Engine | **Poppler** | 23.x | GPL/MIT | Underlying PDF rendering (system install) |
| Image Pre-processing | **OpenCV (headless)** | ≥ 4.9 | Apache 2.0 | Deskew, denoise, threshold images before OCR |
| Image Utilities | **Pillow** | ≥ 10.2 | HPND | Image format conversion, manipulation |
| OCR Engine | **Tesseract 5** | 5.x | Apache 2.0 | Offline text extraction from images (system install) |
| OCR Python Wrapper | **pytesseract** | ≥ 0.3.10 | MIT | Python interface to Tesseract |

### 2.4 Parameter Normalization

| Layer | Technology | Version | License | Purpose |
|---|---|---|---|---|
| Fuzzy Matching | **RapidFuzz** | ≥ 3.6 | MIT | String similarity to match lab-specific names to canonical |
| Canonical Dictionary | **JSON file** | custom | — | 200+ pre-seeded parameter aliases for Indian labs |
| AI Name Resolution | **Google Gemini 1.5 Flash** | latest | Proprietary (free tier) | Resolves unmatched names via AI; optional |

### 2.5 AI / LLM (Optional)

| Layer | Technology | Version | License | Purpose |
|---|---|---|---|---|
| AI SDK | **google-generativeai** | ≥ 0.5 | Apache 2.0 | Python SDK for Gemini API |
| AI Model | **Gemini 1.5 Flash** | — | Proprietary (free tier) | Enhanced OCR extraction + parameter normalization |

### 2.6 Database & Storage

| Layer | Technology | Version | License | Purpose |
|---|---|---|---|---|
| Database Engine | **SQLite** | 3.x | Public Domain | Single-file local database |
| ORM | **SQLAlchemy** | ≥ 2.0 | MIT | Database models, queries, session management |
| Migrations | **Alembic** | ≥ 1.13 | MIT | Schema versioning and migration scripts |
| File Storage | **Local filesystem** | — | — | Uploaded PDF/image files in `/uploads/` |

### 2.7 Development & Tooling

| Layer | Technology | Version | License | Purpose |
|---|---|---|---|---|
| Package Manager | **pip** | — | MIT | Python dependency management |
| Dependency file | **requirements.txt** | — | — | Pinned package versions |
| API Docs | **Swagger UI** | (auto via FastAPI) | Apache 2.0 | Built-in interactive API explorer at `/docs` |
| Version Control | **Git** | — | GPL-2.0 | Source code management |

---

### Cost Summary

| Category | Cost |
|---|---|
| All open-source components | ✅ **Free** |
| Gemini API (free tier) | ✅ **Free** for personal/family use |
| Poppler (GPL note) | ✅ Free for personal/internal use |
| **Total estimated monthly cost** | **$0.00** |

---

## 3. Detailed Stack Breakdown



### 3.1 Frontend (Detail)

| Layer | Technology | Rationale |
|---|---|---|
| Markup | **HTML5** | Universal, no build step required |
| Styling | **Tailwind CSS (CDN)** | Rapid, utility-first UI; responsive by default |
| Charting | **Chart.js** | Lightweight, rich line/bar charts; easy trendline rendering |
| Logic | **Vanilla JavaScript (ES6+)** | Zero framework overhead; easy to maintain |
| Icons | **Heroicons / Lucide (CDN)** | Clean SVG icons, no install |

> **Why not React?** For a single-user desktop-class tool, Vanilla JS avoids the complexity and build tooling overhead. If the project grows to a multi-user SaaS, a React or Next.js migration path is straightforward given the REST API separation.

### 3.2 Backend (Detail)

| Layer | Technology | Rationale |
|---|---|---|
| Framework | **Python FastAPI** | Async, auto-generates OpenAPI docs, strong type hints |
| Language | **Python 3.11+** | Best ecosystem for OCR and AI libraries |
| Server | **Uvicorn (ASGI)** | Production-grade ASGI server, works locally |
| Validation | **Pydantic v2** | Schema validation for all API request/response models |

### 3.3 OCR & AI Extraction (Detail)

| Layer | Technology | Rationale |
|---|---|---|
| PDF Conversion | **pdf2image + Poppler** | Converts PDF pages to images for OCR |
| OCR Engine | **Tesseract 5 (pytesseract)** | Open-source, offline, good accuracy on printed lab reports |
| Image Pre-processing | **OpenCV / Pillow** | Deskew, denoise, contrast enhancement before OCR |
| Structure Parsing | **Regex + Rule Engine** | Extract parameter/value/range patterns from raw OCR text |
| AI Fallback (optional) | **Google Gemini 1.5 Flash API** | Send image to AI for higher-accuracy structured extraction |

**Extraction Pipeline (updated with normalization):**
```
PDF/Image Upload
     │
     ▼
Pre-process image (OpenCV)
     │
     ▼
Tesseract OCR → raw text
     │
     ▼
Regex parser → structured rows
     │        (if confidence < threshold)
     ▼
AI parser (Gemini) → structured JSON
     │
     ▼
★ Parameter Normalization Engine     ← NEW
     │  Step 1: Exact match (canonical dict)
     │  Step 2: Fuzzy match (RapidFuzz ≥ 85%)
     │  Step 3: AI resolution + save to learned_mappings
     ▼
Abnormality detection engine
     │
     ▼
Save to SQLite DB (stores both raw_name + canonical_name)
```

### 3.4 Cross-Lab Parameter Normalization Engine ⭐ (Detail)

| Layer | Technology | Purpose |
|---|---|---|
| Canonical Dictionary | **JSON file** (`data/canonical_params.json`) | 200+ pre-seeded parameter aliases for Indian labs (Apollo, Thyrocare, SRL, Metropolis, etc.) |
| Fuzzy Matching | **RapidFuzz** (Python) | Token-sort ratio matching; handles abbreviations, punctuation, spacing differences |
| AI Resolution | **Gemini 1.5 Flash** | Called only when fuzzy score < 85%; returns canonical name from medical context |
| Learned Mappings | **SQLite table** `learned_mappings` | Stores every resolved `(raw_name, lab_name) → canonical_name`; queried before fuzzy/AI |
| User Override | **API endpoint** `PATCH /mappings/{id}` | User can correct wrong mappings; saved to `learned_mappings` with `source=user` |

**Normalization Decision Flow:**
```
raw_name: "F.B.S", lab: "Thyrocare"
        │
        ▼
Check learned_mappings table  →  Hit? → Use it ✓
        │ (miss)
        ▼
Check canonical_params.json (exact)  →  Hit? → Use it ✓
        │ (miss)
        ▼
RapidFuzz token_sort_ratio → score ≥ 85%?  →  Use best match ✓
        │ (score < 85%)
        ▼
Gemini API: "What is the canonical name for F.B.S?" → "Fasting Sugar"
        │
        ▼
Save to learned_mappings: F.B.S + Thyrocare → Fasting Sugar
        │
        ▼
Return canonical_name: "Fasting Sugar" ✓
```

### 3.5 Database (Detail)

| Choice | Technology |
|---|---|
| Engine | **SQLite** (single file, zero-config) |
| ORM | **SQLAlchemy 2.0** (with Alembic for migrations) |
| File path | `data/healthmap.db` |

> **Why SQLite?** Perfectly suited for a local, single-instance deployment. No server to manage. Can be migrated to PostgreSQL with a one-line connection string change if multi-user SaaS is needed later.

### 3.6 File Storage (Detail)

- Uploaded reports stored at: `uploads/<user_id>/<report_id>.<ext>`
- Filenames are sanitized and UUID-based (no PHI in filenames)
- FastAPI serves files via a static mount for in-browser preview

---

## 3. Project Folder Structure

```
HealthMap/
├── docs/                         # All reference documentation
│   ├── PRD.md                    # Product Requirements Document
│   ├── architecture.md           # This document
│   ├── ui_design.md              # UI/UX design spec
│   ├── data_model.md             # Database schema
│   └── license_notes.md          # License & cost notes
├── backend/
│   ├── main.py                   # FastAPI app entry point
│   ├── routers/
│   │   ├── users.py              # User CRUD endpoints
│   │   ├── reports.py            # Report upload & retrieval
│   │   ├── extraction.py         # OCR & AI extraction trigger
│   │   └── parameters.py         # Parameter queries & trends
│   ├── models/
│   │   ├── database.py           # SQLAlchemy engine & session
│   │   └── schemas.py            # All DB table models
│   ├── services/
│   │   ├── ocr_service.py        # Tesseract pipeline
│   │   ├── ai_service.py         # Gemini API integration
│   │   ├── parser.py             # Regex rule engine
│   │   ├── normalizer.py         # ★ Cross-lab parameter normalization engine
│   │   └── abnormal.py           # Abnormality detection logic
│   ├── data/
│   │   └── canonical_params.json # ★ 200+ pre-seeded parameter aliases
│   └── requirements.txt
├── frontend/
│   ├── index.html                # Main dashboard shell
│   ├── css/
│   │   └── style.css             # Custom styles (Tailwind extended)
│   └── js/
│       ├── app.js                # Core app logic & routing
│       ├── charts.js             # Chart.js wrappers
│       ├── api.js                # All fetch() calls to backend
│       └── ui.js                 # DOM helpers & component builders
├── uploads/                      # Uploaded report files
├── data/
│   └── healthmap.db              # SQLite database
└── README.md
```

---

## 4. API Design (REST)

All endpoints return JSON. Base URL: `http://localhost:8000/api/v1`

| Method | Endpoint | Description |
|---|---|---|
| GET/POST/PUT/DELETE | `/users` | User profile management |
| GET/POST | `/users/{id}/reports` | List or upload reports |
| GET | `/reports/{id}` | Get report details |
| POST | `/reports/{id}/extract` | Trigger OCR extraction |
| GET | `/reports/{id}/parameters` | Get extracted parameters |
| GET | `/users/{id}/trends/{param}` | Get trendline data (uses canonical_name) |
| GET | `/users/{id}/tracked-params` | Get custom watchlist |
| POST/DELETE | `/users/{id}/tracked-params` | Add/remove from watchlist |
| GET | `/users/{id}/dashboard` | Dashboard summary (alerts, score) |
| GET | `/mappings` | List all learned parameter mappings |
| PATCH | `/mappings/{id}` | ★ User override for incorrect mapping |
| GET | `/canonical-params` | List all canonical parameter names |

Auto-generated Swagger docs available at: `http://localhost:8000/docs`

---

## 5. Data Flow — Report Upload to Dashboard

```
1. User selects file → POST /users/{id}/reports
2. Backend saves file to uploads/ → DB record created
3. Frontend triggers → POST /reports/{id}/extract
4. OCR pipeline runs → raw text extracted
5. Regex parser identifies parameter rows
6. ★ Normalization engine maps each raw name → canonical_name
7. Abnormality engine flags out-of-range values
8. Parameters saved to DB (raw_name + canonical_name + status)
9. Frontend fetches → GET /users/{id}/dashboard
10. Dashboard renders cards, alerts, charts — all keyed on canonical_name
```

---

## 6. Environment & Dependencies

### Python (backend/requirements.txt)
```
fastapi>=0.110
uvicorn[standard]>=0.27
sqlalchemy>=2.0
alembic>=1.13
pytesseract>=0.3.10
pdf2image>=1.17
pillow>=10.2
opencv-python-headless>=4.9
python-multipart>=0.0.9
pydantic>=2.6
google-generativeai>=0.5   # optional AI extraction + normalization
rapidFuzz>=3.6             # ★ fuzzy parameter name matching
python-dotenv>=1.0
```

### System Dependencies
- **Tesseract 5** — must be installed separately (Windows installer available)
- **Poppler** — required by pdf2image for PDF rendering

### Frontend — CDN (no npm required)
```html
<!-- Tailwind CSS -->
<script src="https://cdn.tailwindcss.com"></script>
<!-- Chart.js -->
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<!-- Lucide Icons -->
<script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js"></script>
```

---

## 7. Security & Privacy

| Control | Implementation |
|---|---|
| No external data transfer | All processing on localhost by default |
| UUID-based filenames | No PHI in filesystem paths |
| Environment variables | API keys in `.env`, never hardcoded |
| Input validation | Pydantic enforces strict types on all endpoints |
| File type validation | Backend checks MIME type, not just extension |

---

## 8. Deployment

For local use, the app runs as:
```bash
# Start backend (from project root)
uvicorn backend.main:app --reload --port 8000

# Frontend served via FastAPI static files at:
# http://localhost:8000
```

No Docker required for v1.0 (though a Dockerfile can be added later).

---

*End of Architecture Document v1.1*
