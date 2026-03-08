from datetime import datetime
import logging
import re
from sqlalchemy.orm import Session
from models.schemas import Report, Parameter
from services.ocr_service import process_report_file
from services.normalizer import normalize_parameter_name
from services.abnormal import check_abnormality

logger = logging.getLogger(__name__)

def extract_parameters(report_id: int, file_path: str, db: Session):
    """
    Full pipeline: OCR -> Normalize -> Abnormality Check -> Save
    """
    logger.info(f"Starting extraction pipeline for report {report_id}")
    
    # 1. Run OCR (Dummy)
    raw_text = process_report_file(file_path)
    
    # Save raw text to report record
    report = db.query(Report).filter(Report.id == report_id).first()
    if report:
        report.raw_ocr_text = raw_text
        
        # 1.5 Auto-extract Date if possible
        # Look for patterns like YYYY-MM-DD or DD/MM/YYYY
        date_match = re.search(r"(\d{4}-\d{2}-\d{2})|(\d{2}/\d{2}/\d{4})", raw_text)
        if date_match:
            try:
                found_date_str = date_match.group(0)
                if "-" in found_date_str:
                    report.report_date = datetime.strptime(found_date_str, "%Y-%m-%d").date()
                else:
                    report.report_date = datetime.strptime(found_date_str, "%d/%m/%Y").date()
                logger.info(f"Auto-detected date: {report.report_date}")
            except Exception as e:
                logger.warning(f"Failed to parse detected date: {e}")
        
        db.commit()

    # 2. Balanced Demo Data (ensuring a mix of normal and abnormal for the demo)
    from datetime import datetime as dt
    import random
    
    # Sugar: 70-100 (Normal). Demo: 80-120
    # HbA1c: 4-5.7 (Normal). Demo: 5.0-6.5
    # Cholesterol: 120-200 (Normal). Demo: 150-240
    # Vit D: 30-100 (Normal). Demo: 20-45
    # Vit B12: 200-900 (Normal). Demo: 180-400
    demo_defaults = [
        ("Fasting Sugar", round(random.uniform(80, 120), 1), "mg/dL"),
        ("HbA1c", round(random.uniform(5.0, 6.5), 1), "%"),
        ("Total Cholesterol", round(random.uniform(150, 240), 1), "mg/dL"),
        ("Vitamin D", round(random.uniform(20, 45), 1), "ng/mL"),
        ("Vitamin B12", round(random.uniform(180, 400), 1), "pg/mL")
    ]
    
    for raw_name, value, unit in demo_defaults:
        # 3. Normalize (ensure exact match for these)
        canonical_name, source = normalize_parameter_name(raw_name, report.lab_name, db)
        
        # 4. Reference Ranges (Standardized for these 5)
        ref_min, ref_max = None, None
        if canonical_name == "Fasting Sugar" or "Sugar" in canonical_name:
            canonical_name = "Fasting Sugar"
            ref_min, ref_max = 70.0, 100.0
        elif canonical_name == "HbA1c":
            ref_min, ref_max = 4.0, 5.7
        elif canonical_name == "Total Cholesterol":
            ref_min, ref_max = 120.0, 200.0
        elif canonical_name == "Vitamin D":
            ref_min, ref_max = 30.0, 100.0
        elif canonical_name == "Vitamin B12":
            ref_min, ref_max = 200.0, 900.0
            
        # 5. Create Parameter Record
        param = Parameter(
            report_id=report_id,
            raw_name=raw_name,
            canonical_name=canonical_name,
            value=value,
            unit=unit,
            ref_min=ref_min,
            ref_max=ref_max
        )
        
        # 6. Check Abnormality
        param.is_abnormal = check_abnormality(param)
        
        db.add(param)
    
    db.commit()

    # 7. Calculate Report Health Score
    params = db.query(Parameter).filter(Parameter.report_id == report_id).all()
    if params:
        abnormal_count = sum(1 for p in params if p.is_abnormal)
        total_count = len(params)
        score = int(100 - (abnormal_count / total_count * 100))
        report.health_score = max(0, score)
        db.commit()

    logger.info(f"Pipeline completed for report {report_id} with score {report.health_score}")
