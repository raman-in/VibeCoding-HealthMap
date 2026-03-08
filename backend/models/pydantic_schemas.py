from pydantic import BaseModel, ConfigDict
from datetime import date, datetime
from typing import List, Optional

# --- USERS ---
class UserBase(BaseModel):
    name: str
    age: int
    gender: str

class UserCreate(UserBase):
    pass

class UserUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    tracked_parameters: Optional[List[str]] = None

class UserResponse(UserBase):
    id: int
    created_at: datetime
    # Add computed field for frontend display
    reports_count: int = 0
    tracked_parameters: Optional[List[str]] = []
    
    model_config = ConfigDict(from_attributes=True)

# --- PARAMETERS ---
class ParameterBase(BaseModel):
    raw_name: str
    canonical_name: str
    value: float
    unit: Optional[str] = None
    ref_min: Optional[float] = None
    ref_max: Optional[float] = None
    is_abnormal: bool
    report_id: int
    report_date: Optional[date] = None

class ParameterResponse(ParameterBase):
    id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

# --- REPORTS ---
class ReportBase(BaseModel):
    report_date: date
    lab_name: Optional[str] = None
    report_type: str

class ReportResponse(ReportBase):
    id: int
    user_id: int
    file_path: str
    health_score: int
    created_at: datetime
    parameters: List[ParameterResponse] = []
    
    model_config = ConfigDict(from_attributes=True)

# --- LEARNED MAPPINGS ---
class MappingUpdate(BaseModel):
    canonical_name: str
    
class MappingResponse(BaseModel):
    id: int
    raw_name: str
    lab_name: str
    canonical_name: str
    confidence_score: float
    source: str
    
    model_config = ConfigDict(from_attributes=True)
