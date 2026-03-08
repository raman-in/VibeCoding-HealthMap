# HealthMap Dashboard — Database Schema & Data Model

> **Version:** 1.0 | **Date:** March 7, 2026 | **Database Engine:** SQLite (via SQLAlchemy)

This document defines the core data model for the HealthMap application. The database is stored locally in a single SQLite file (`data/healthmap.db`).

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ REPORTS : "has many"
    REPORTS ||--o{ PARAMETERS : "contains"
    
    USERS {
        int id PK
        string name
        int age
        string gender
        datetime created_at
    }
    
    REPORTS {
        int id PK
        int user_id FK
        date report_date
        string lab_name "nullable"
        string report_type
        string file_path "path to /uploads"
        int health_score "0-100 calculated"
        text raw_ocr_text "for full-text search/debug"
        datetime created_at
    }
    
    PARAMETERS {
        int id PK
        int report_id FK
        string raw_name "extracted from OCR"
        string canonical_name "normalized (e.g., Fasting Sugar)"
        float value
        string unit
        float ref_min "nullable"
        float ref_max "nullable"
        boolean is_abnormal
        datetime created_at
    }
    
    LEARNED_MAPPINGS {
        int id PK
        string raw_name "e.g., F.B.S"
        string lab_name "e.g., Thyrocare"
        string canonical_name "e.g., Fasting Sugar"
        float confidence_score "1.0 for perfect match / user override"
        string source "enum: exact, fuzzy, ai, user"
        datetime created_at
    }
```

---

## 2. Table Schemas (SQLAlchemy Models)

### `users` table
Stores profiles for family members.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | Primary Key | Auto-increment ID |
| `name` | String | Not Null | Full name of the user |
| `age` | Integer | Not Null | Age in years |
| `gender` | String | Not Null | Male, Female, Other |
| `created_at` | DateTime | default: `now()` | Record creation timestamp |

### `reports` table
Tracks uploaded medical documents (PDFs, Images).
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | Primary Key | Auto-increment ID |
| `user_id` | Integer | Foreign Key (`users.id`) | Owner of the report |
| `report_date` | Date | Not Null | Date the test was conducted |
| `lab_name` | String | Nullable | e.g. "Apollo Diagnostics" |
| `report_type` | String | Not Null | e.g. "Complete Blood Count" |
| `file_path` | String | Not Null | Local system path in `/uploads/` |
| `health_score`| Integer | default: `100` | Calculated app score (0-100) |
| `raw_ocr_text`| Text | Nullable | Unstructured OCR dump for debugging/search |
| `created_at` | DateTime | default: `now()` | Upload timestamp |

### `parameters` table
Stores the exact values extracted from reports. It explicitly stores both the `raw_name` (what was printed) and the `canonical_name` (what the Normalization Engine mapped it to).
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | Primary Key | Auto-increment ID |
| `report_id` | Integer | Foreign Key (`reports.id`) | Which report this belongs to |
| `raw_name` | String | Not Null | Exact text from OCR (e.g., "F.B.S") |
| `canonical_name`| String | Not Null | Standardized name (e.g., "Fasting Sugar") |
| `value` | Float | Not Null | Numeric test result |
| `unit` | String | Nullable | e.g. "mg/dL", "%" |
| `ref_min` | Float | Nullable | Lower bound of normal range |
| `ref_max` | Float | Nullable | Upper bound of normal range |
| `is_abnormal` | Boolean | Not Null | True if value < ref_min OR value > ref_max |
| `created_at` | DateTime | default: `now()` | Extraction timestamp |

### `learned_mappings` table
Powers the self-learning normalization engine (Feature 3.4). Every time a new parameter name is encountered and resolved by Fuzzy logic or the AI, it is saved here to prevent future API calls.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | Primary Key | Auto-increment ID |
| `raw_name` | String | Not Null, Index | e.g. "platlet count" (typo) or "F.B.S" |
| `lab_name` | String | Default: `"default"`, Index | e.g. "Thyrocare". Allows lab-specific mapping |
| `canonical_name`| String | Not Null | The mapped target |
| `confidence_score`| Float | Not Null | 0.0 to 1.0 |
| `source` | Enum | Not Null | `fuzzy_match`, `ai_resolution`, `user_override` |
| `created_at` | DateTime | default: `now()` | When mapping was learned |

> **Unique Constraint:** `UNIQUE(raw_name, lab_name)` prevents duplicate conflicting schemas.

---

## 3. Key Relationships & Operations

1. **Trendline Queries:** Trendlines query the `parameters` table grouped by `canonical_name` (not `raw_name`). This ensures that if a user uploads a Thyrocare report ("F.B.S") and an Apollo report ("Fasting Blood Glucose"), both data points appear on the same "Fasting Sugar" chart line.
2. **Cascading Deletes:** Deleting a `User` cascades to delete all their `Reports`. Deleting a `Report` cascades to delete all its `Parameters` and the associated physical file in `uploads/`. 
3. **User Overrides:** If a user updates an incorrectly extracted parameter name in the UI, an `UPDATE` is fired on `parameters.canonical_name`, and an `UPSERT` is fired on `learned_mappings` with `source='user_override'` and `score=1.0`.
