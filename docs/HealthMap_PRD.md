# HealthMap Dashboard — Product Requirements Document (PRD)

> **Version:** 1.1 | **Date:** March 7, 2026 | **Status:** Approved
>
> **v1.1 Change:** Added Feature 3.4 — Cross-Lab Parameter Normalization

---

## 1. Product Overview

**HealthMap** is a personal health analytics web application that enables users to upload medical test reports (PDF or image), automatically extract health parameters, detect abnormalities, and visualize trends over time — all in one unified dashboard.

### Problem Statement
Medical reports are fragmented across visits, labs, and time. Patients and families lack a simple tool to consolidate, understand, and act on their health data without requiring clinical expertise.

### Product Vision
*"Be the personal health co-pilot that helps every family understand and stay ahead of their health numbers."*

---

## 2. Target Users

| Persona | Description |
|---|---|
| **Individual Tracker** | A person managing their own chronic conditions (diabetes, thyroid, cholesterol) who wants a historical view of their labs |
| **Family Health Manager** | A caregiver tracking health records for parents, children, or multiple family members under one roof |

---

## 3. Core Features

### 3.1 User Management
- **Add** new user profiles (name, age, gender, profile photo optional)
- **Edit** existing user profiles
- **Delete** user profiles (with associated reports)
- **Switch** between user profiles from any screen
- Each user maintains their own isolated report history

### 3.2 Report Upload
- Upload **PDF** or **Image** formats (JPG, PNG, TIFF)
- Associate each upload with a specific user
- Tag report with **date**, **lab name** (optional), and **report type** (blood test, lipid panel, thyroid panel, etc.)
- Store reports locally with a searchable history

### 3.3 Automated Data Extraction (OCR + AI Parser)
Extract the following fields from each report:

| Field | Description |
|---|---|
| Parameter Name | e.g., Fasting Sugar, HbA1c |
| Measured Value | Numeric result |
| Unit | e.g., mg/dL, g/dL, mIU/L |
| Reference Range | e.g., 70–100, < 5.7 |
| Status | Normal / High / Low / Borderline |

**Example extracted data:**

| Parameter | Value | Reference Range | Unit | Status |
|---|---|---|---|---|
| Fasting Sugar | 115 | 70–100 | mg/dL | 🔴 High |
| HbA1c | 5.9 | < 5.7 | % | 🟡 Borderline |
| Cholesterol | 180 | < 200 | mg/dL | 🟢 Normal |

### 3.4 Cross-Lab Parameter Normalization ⭐ Critical Feature

Different diagnostic labs use different names for the same health parameter. This system **maps all lab-specific names to a single canonical name** so that trendlines, alerts, and history are lab-agnostic.

**Example — Same parameter, 4 different lab names:**

| Lab | Their Name | Canonical Name |
|---|---|---|
| Apollo | `Fasting Blood Glucose` | `Fasting Sugar` |
| Thyrocare | `F.B.S` | `Fasting Sugar` |
| SRL | `Blood Sugar (F)` | `Fasting Sugar` |
| Metropolis | `Plasma Glucose - Fasting` | `Fasting Sugar` |

**Normalization Pipeline (3-tier fallback):**
1. **Exact match** — lookup in a built-in canonical dictionary (covers 200+ common parameters across major Indian labs)
2. **Fuzzy match** — RapidFuzz string similarity (≥ 85% match threshold) handles abbreviations and minor spelling variations
3. **AI resolution** — Gemini is asked to identify the canonical name when fuzzy score is too low; mapping is then saved permanently

**Self-learning:** Every resolved mapping is stored in the `learned_mappings` table. The same lab's name is never re-queried — the system gets smarter with each report uploaded.

**User override:** If the system maps a parameter incorrectly, the user can manually correct it from the Analysis tab. The correction is saved and used for all future reports from that lab.

All trendlines, health scores, and alerts operate exclusively on `canonical_name` — never on the raw lab-specific name.

### 3.5 Automatic Abnormality Detection
Parameters are flagged as abnormal when **any** of the following are true:
- Numeric value falls **outside** the extracted reference range
- Parameter text is rendered in **bold** in the source report
- Markers such as **H**, **L**, **\***, or **↑↓** are detected adjacent to the value

Flagged parameters are visually highlighted in the Analysis tab.

### 3.6 Health Analysis Dashboard
Displays a consolidated snapshot of the most recent report:
- **Abnormal Parameters** panel — all out-of-range values
- **Health Alerts** — rule-based warnings (e.g., "Fasting Sugar elevated in last 3 reports")
- **Risk Indicators** — color-coded severity badges (🔴 Critical / 🟡 Borderline / 🟢 Normal)
- **Overall Health Score** — a composite indicator (0–100) derived from the proportion and severity of abnormal parameters

### 3.7 Trendline Tracking
Track values across multiple reports for key panels:

| Panel | Parameters |
|---|---|
| Metabolic | Fasting Sugar, Post-Prandial Sugar, HbA1c |
| Lipid | Cholesterol, Triglycerides, LDL, HDL |
| Thyroid | TSH, T3, T4 |
| Kidney | Creatinine, Urea, eGFR |
| Liver | SGPT (ALT), SGOT (AST), Bilirubin |
| Blood Count | Hemoglobin, WBC, Platelets |

Chart types: Line charts with reference-range bands and color-coded data points.

### 3.8 Custom Parameter Tracking
- User can **add any parameter** by name to a personal watchlist
- System automatically pulls its values from all uploaded reports
- Trendline chart is generated automatically
- Examples: Vitamin D, Vitamin B12, Ferritin, Uric Acid, eGFR

### 3.9 Report History
Per-user report timeline showing:
- Upload date and lab name
- Report type / panel name
- Quick summary of abnormal count
- Options to **view**, **re-analyze**, or **delete** a report
- Side-by-side **report comparison** (select two reports to compare values)

---

## 4. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Privacy** | All data stored locally; no PHI sent to external servers without explicit user consent |
| **Performance** | OCR extraction completes within 30 seconds for a typical 2-page blood report |
| **Usability** | Operable by non-technical users aged 35–70; mobile-responsive |
| **Scalability** | Supports up to 10 user profiles and 500 reports per deployment instance |
| **Offline** | Core dashboard and history browsable without internet (extraction may require AI API call) |

---

## 5. Out of Scope (v1.0)

- Integration with hospital EMR/EHR systems
- Medication tracking
- Doctor appointment scheduling
- Direct sharing to physicians
- Mobile native app (iOS/Android)

---

## 6. Success Metrics

| Metric | Target |
|---|---|
| Extraction accuracy (parameter recognized correctly) | ≥ 85% on standard lab formats |
| Abnormality detection precision | ≥ 90% |
| Parameter normalization accuracy (cross-lab) | ≥ 95% after first mapping |
| User task completion (upload → view analysis) | < 2 minutes |
| Dashboard load time | < 2 seconds |

---

## 7. Glossary

| Term | Definition |
|---|---|
| PHI | Protected Health Information |
| OCR | Optical Character Recognition |
| Reference Range | Lab-defined normal value range for a parameter |
| Health Score | Computed composite score based on abnormal parameter count and severity |
| Canonical Name | The standardized, lab-agnostic name for a parameter (e.g., `Fasting Sugar`) |
| Learned Mapping | A stored lab-name → canonical-name association built up over time |
| Fuzzy Match | String similarity matching to handle abbreviations and typos |

---

*End of PRD v1.1*
