from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from models.database import get_db
from models.schemas import User, Report
from models.pydantic_schemas import UserCreate, UserUpdate, UserResponse

router = APIRouter(prefix="/users", tags=["Users"])

@router.post("/", response_model=UserResponse)
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    # Set default tracked parameters for new users
    defaults = ["Fasting Sugar", "HbA1c", "Vitamin D", "Vitamin B12", "Total Cholesterol"]
    db_user = User(
        name=user.name,
        age=user.age,
        gender=user.gender,
        tracked_parameters=",".join(defaults)
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    # Calculate reports count (0 for new user)
    return UserResponse(
        id=db_user.id,
        name=db_user.name,
        age=db_user.age,
        gender=db_user.gender,
        created_at=db_user.created_at,
        reports_count=0,
        tracked_parameters=defaults
    )

@router.get("/", response_model=List[UserResponse])
def get_users(db: Session = Depends(get_db)):
    users = db.query(User).all()
    
    response_list = []
    for u in users:
        count = db.query(Report).filter(Report.user_id == u.id).count()
        response_list.append(UserResponse(
            id=u.id,
            name=u.name,
            age=u.age,
            gender=u.gender,
            created_at=u.created_at,
            reports_count=count,
            tracked_parameters=u.tracked_parameters.split(",") if u.tracked_parameters else []
        ))
    return response_list

@router.get("/{user_id}", response_model=UserResponse)
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    count = db.query(Report).filter(Report.user_id == user.id).count()
    return UserResponse(
        id=user.id,
        name=user.name,
        age=user.age,
        gender=user.gender,
        created_at=user.created_at,
        reports_count=count,
        tracked_parameters=user.tracked_parameters.split(",") if user.tracked_parameters else []
    )

@router.put("/{user_id}", response_model=UserResponse)
def update_user(user_id: int, user_update: UserUpdate, db: Session = Depends(get_db)):
    db_user = db.query(User).filter(User.id == user_id).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    update_data = user_update.model_dump(exclude_unset=True)
    
    if "tracked_parameters" in update_data:
        params_list = update_data["tracked_parameters"]
        db_user.tracked_parameters = ",".join(params_list) if params_list else ""
        del update_data["tracked_parameters"]

    for key, value in update_data.items():
        setattr(db_user, key, value)
        
    db.commit()
    db.refresh(db_user)
    
    count = db.query(Report).filter(Report.user_id == db_user.id).count()
    return UserResponse(
        id=db_user.id,
        name=db_user.name,
        age=db_user.age,
        gender=db_user.gender,
        created_at=db_user.created_at,
        reports_count=count,
        tracked_parameters=db_user.tracked_parameters.split(",") if db_user.tracked_parameters else []
    )

@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int, db: Session = Depends(get_db)):
    db_user = db.query(User).filter(User.id == user_id).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Due to cascade='all, delete-orphan', this will also delete associated reports and parameters
    db.delete(db_user)
    db.commit()
    return None
