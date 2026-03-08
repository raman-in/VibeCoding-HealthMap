# HealthMap Dashboard

A privacy-first, local-only web application that analyzes medical test reports, extracts critical health parameters using OCR/AI, normalizes cross-lab terminology, and visualizes health trends over time.

---

## 🚀 Quick Start Guide

The HealthMap application is split into two distinct parts: a static **Frontend** (HTML/JS/CSS) and a **Backend** API (Python FastAPI).

### 1. Running the Frontend (The Dashboard UI)
The frontend requires zero build tools. It runs completely in the browser.

**Option A (Simplest):**
Simply double-click the `index.html` file located securely in:
`frontend/index.html`

**Option B (Local Server - Recommended to avoid strict CORS policies in browsers):**
1. Open a terminal or VS Code terminal.
2. Navigate to the frontend folder:
   ```bash
   cd frontend
   ```
3. Start a basic HTTP server:
   ```bash
   python -m http.server 8080
   ```
4. Open your browser and go to: [http://localhost:8080](http://localhost:8080)

### 2. Running the Backend (The API Engine)
The backend handles the SQLite database, file uploads, PDF/Image OCR extraction, and AI insights.

**Prerequisites:** Python 3.11+ installed.

1. Open a terminal.
2. Navigate to the backend folder:
   ```bash
   cd backend
   ```
3. Create a virtual environment:
   ```bash
   python -m venv venv
   ```
4. Activate the virtual environment:
   - **Windows (PowerShell):** `.\venv\Scripts\Activate.ps1`
   - **Windows (Command Prompt):** `.\venv\Scripts\activate.bat`
   - **Mac/Linux:** `source venv/bin/activate`
5. Install necessary requirements:
   ```bash
   pip install -r requirements.txt
   ```
6. (Optional) Configure Gemini API:
   Create a `.env` file inside the `backend/` folder and add your key:
   ```
   GEMINI_API_KEY="your-api-key-here"
   ```
7. Start the FastAPI server using Uvicorn:
   ```bash
   uvicorn main:app --reload
   ```
8. The backend API is now running at: [http://localhost:8000](http://localhost:8000)
9. You can view the interactive API documentation (Swagger) at: [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 📂 Project Structure

- **`docs/`**
  - Contains Product Requirements (PRD), Architecture details, UI specs, and Data Models.
- **`frontend/`**
  - **`index.html`**: The unified app shell with all 6 pages.
  - **`css/style.css`**: The dark glassmorphism design system.
  - **`js/app.js`**: Core navigation logic, sample data, and user management UI routing.
  - **`js/charts.js`**: Chart.js settings for the gauge, radar, trendline, and sparkline graphics.
- **`backend/`**
  - **`main.py`**: The FastAPI application entry point.
  - **`models/`**: SQLAlchemy SQLite setup + Pydantic validation schemas.
  - **`routers/`**: REST API endpoints for Users, Reports, Parameters, and AI Insights.
  - **`services/`**: The heavy lifting — OCR extraction (Tesseract), AI prompts (Gemini), Parameter Normalization (RapidFuzz), and Abnormality rules.
  - **`data/`**: Canonical dictionary JSON for naming fixes.
- **`uploads/`**
  - File storage directory (automatically created) for incoming PDF/image reports.
