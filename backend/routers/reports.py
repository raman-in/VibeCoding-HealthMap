from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional
import os
import shutil
from datetime import datetime
import uuid

from models.database import get_db, UPLOADS_DIR
from models.schemas import Report, User
from models.pydantic_schemas import ReportResponse
from services.pipeline import extract_parameters

router = APIRouter(prefix="/reports", tags=["Reports"])

@router.post("/", response_model=ReportResponse)
async def upload_report(
    user_id: int = Form(...),
    report_type: str = Form(...),
    report_date: Optional[str] = Form(None), # Made optional for auto-detection
    lab_name: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # Verify user exists
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Save file securely
    file_ext = os.path.splitext(file.filename)[1]
    safe_filename = f"{uuid.uuid4().hex}{file_ext}"
    
    user_dir = os.path.join(UPLOADS_DIR, str(user_id))
    os.makedirs(user_dir, exist_ok=True)
    
    file_path = os.path.join(user_dir, safe_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    # Calculate relative path to store in DB
    relative_path = f"{user_id}/{safe_filename}"
        
    # Create report record
    from datetime import date
    r_date = date.today()
    if report_date:
        try:
            r_date = datetime.strptime(report_date, "%Y-%m-%d").date()
        except:
            pass
    
    db_report = Report(
        user_id=user_id,
        report_date=r_date,
        report_type=report_type,
        lab_name=lab_name,
        file_path=relative_path,
        health_score=100
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)
    
    # Trigger extraction pipeline
    extract_parameters(db_report.id, file_path, db)
    
    return db_report

@router.get("/user/{user_id}", response_model=List[ReportResponse])
def get_user_reports(user_id: int, db: Session = Depends(get_db)):
    reports = db.query(Report).filter(Report.user_id == user_id).order_by(Report.report_date.desc()).all()
    return reports

@router.delete("/{report_id}", status_code=204)
def delete_report(report_id: int, db: Session = Depends(get_db)):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    full_path = os.path.join(UPLOADS_DIR, report.file_path)
    if os.path.exists(full_path):
        os.remove(full_path)
        
    db.delete(report)
    db.commit()
    return None

@router.delete("/user/{user_id}", status_code=204)
def delete_user_reports(user_id: int, db: Session = Depends(get_db)):
    reports = db.query(Report).filter(Report.user_id == user_id).all()
    
    # 1. Delete all associated files from disk
    for r in reports:
        full_path = os.path.join(UPLOADS_DIR, r.file_path)
        if os.path.exists(full_path):
            try:
                os.remove(full_path)
            except:
                pass # Continue if file missing or locked
        db.delete(r)

    db.commit()
    return None
