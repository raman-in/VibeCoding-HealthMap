from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from models.database import get_db
from models.schemas import User, Parameter, Report
from services.ai_service import ai_engine

router = APIRouter(prefix="/insights", tags=["Insights"])

@router.get("/user/{user_id}")
def get_user_insights(user_id: int, db: Session = Depends(get_db)):
    """
    Generate AI insights based on the user's latest report history.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Get last 5 reports for context
    reports = db.query(Report).filter(Report.user_id == user_id).order_by(Report.report_date.desc()).limit(5).all()
    
    if not reports:
        return []
        
    report_ids = [r.id for r in reports]
    parameters = db.query(Parameter).filter(Parameter.report_id.in_(report_ids)).all()
    
    # Structure data for AI prompt
    history_data = []
    for r in reports:
        r_params = [p for p in parameters if p.report_id == r.id]
        history_data.append({
            "date": str(r.report_date),
            "parameters": [
                {
                    "name": p.canonical_name, 
                    "value": p.value, 
                    "unit": p.unit, 
                    "ref": f"{p.ref_min}-{p.ref_max}",
                    "abnormal": p.is_abnormal
                } 
                for p in r_params
            ]
        })
        
    user_profile = {"age": user.age, "gender": user.gender}
    
    # Call Gemini
    insights = ai_engine.analyze_health_trends(user_profile, history_data)
    
    return insights
