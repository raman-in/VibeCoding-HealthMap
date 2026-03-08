from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from models.database import get_db
from models.schemas import Parameter, Report
from models.pydantic_schemas import ParameterResponse

router = APIRouter(prefix="/parameters", tags=["Parameters"])

@router.get("/user/{user_id}", response_model=List[ParameterResponse])
def get_user_parameters(user_id: int, db: Session = Depends(get_db)):
    """Get all parameters for all reports belonging to a user, useful for trendlines"""
    
    # Get all report IDs for this user
    reports = db.query(Report.id).filter(Report.user_id == user_id).all()
    report_ids = [r.id for r in reports]
    
    if not report_ids:
        return []
        
    parameters = db.query(Parameter).filter(Parameter.report_id.in_(report_ids)).all()
    # Explicitly attach report_date for the Trendlines view
    for p in parameters:
        p.report_date = p.report.report_date
    return parameters

@router.patch("/{parameter_id}", response_model=ParameterResponse)
def update_parameter_canonical_mapping(
    parameter_id: int, 
    canonical_name: str, 
    db: Session = Depends(get_db)
):
    """User override for a misidentified parameter name (Feature 3.4)"""
    param = db.query(Parameter).filter(Parameter.id == parameter_id).first()
    if not param:
        raise HTTPException(status_code=404, detail="Parameter not found")
        
    param.canonical_name = canonical_name
    db.commit()
    db.refresh(param)
    
    # TODO: In future step, also save this override to `learned_mappings`
    
    return param
