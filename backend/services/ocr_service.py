import random
import logging

logger = logging.getLogger(__name__)

def process_report_file(file_path: str) -> str:
    """
    Dummy OCR processing pipeline for the demo.
    """
    logger.info(f"Running OCR on {file_path}")
    # Simulate a lab report with a date to test auto-extraction
    day = random.randint(1, 15)
    return f"Lab: Apollo Diagnostics\nReport Date: 2026-03-{day:02d}\nFasting Blood Sugar : 105 mg/dL\nHbA1c : 5.8 %"
