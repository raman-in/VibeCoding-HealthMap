import json
import os
from sqlalchemy.orm import Session
from rapidfuzz import process, fuzz

from models.schemas import LearnedMapping
from models.database import BASE_DIR

# Load canonical dictionary
DICT_PATH = os.path.join(BASE_DIR, "backend", "data", "canonical_params.json")
try:
    with open(DICT_PATH, "r") as f:
        CANONICAL_DICT = json.load(f)
except FileNotFoundError:
    CANONICAL_DICT = {
        "Fasting Sugar": ["F.B.S", "Fasting Blood Sugar", "Glucose Fasting"],
        "HbA1c": ["Glycosylated Hemoglobin", "Glycated Hemoglobin", "HBA1C", "A1C", "H1Abc", "HiAbc", "Hb1Ac"],
        "Total Cholesterol": ["Cholesterol", "Cholesterol Total"]
    }

def normalize_parameter_name(raw_name: str, lab_name: str, db: Session) -> tuple[str, str]:
    """
    Returns (canonical_name, source)
    Source enum: 'cache', 'exact', 'fuzzy', 'ai'
    """
    
    # Tier 1: Check Learned Cache
    cached = db.query(LearnedMapping).filter(
        LearnedMapping.raw_name == raw_name,
        LearnedMapping.lab_name == lab_name
    ).first()
    
    if cached:
        return cached.canonical_name, "cache"
        
    # Tier 2: Check Exact Match in Dictionary
    for canonical, aliases in CANONICAL_DICT.items():
        if raw_name.lower() in [a.lower() for a in aliases] or raw_name.lower() == canonical.lower():
            _learn_mapping(db, raw_name, lab_name, canonical, 1.0, "exact")
            return canonical, "exact"
            
    # Tier 3: Fuzzy Match
    choices = list(CANONICAL_DICT.keys())
    for aliases in CANONICAL_DICT.values():
        choices.extend(aliases)
        
    best_match = process.extractOne(raw_name, choices, scorer=fuzz.token_sort_ratio)
    if best_match and best_match[1] >= 85.0:
        matched_str = best_match[0]
        # Resolve alias to canonical if needed
        canonical_target = matched_str
        for canonical, aliases in CANONICAL_DICT.items():
            if matched_str in aliases:
                canonical_target = canonical
                break
                
        _learn_mapping(db, raw_name, lab_name, canonical_target, best_match[1]/100.0, "fuzzy")
        return canonical_target, "fuzzy"
        
    # Tier 4: AI Resolution (Fallback)
    # Target implementation: Call Gemini API here
    # For now, return raw_name and log for manual review
    return raw_name, "unmapped"

def _learn_mapping(db: Session, raw: str, lab: str, canonical: str, score: float, source: str):
    lab_name = lab or "default"
    # Check if mapping already exists to avoid unique constraint violation and resulting rollback
    exists = db.query(LearnedMapping).filter(
        LearnedMapping.raw_name == raw,
        LearnedMapping.lab_name == lab_name
    ).first()
    
    if exists:
        return

    new_map = LearnedMapping(
        raw_name=raw,
        lab_name=lab_name,
        canonical_name=canonical,
        confidence_score=score,
        source=source
    )
    db.add(new_map)
    try:
        db.commit()
    except Exception:
        db.rollback() 
