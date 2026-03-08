from sqlalchemy.orm import Session
from models.database import engine, Base, SessionLocal
from models.schemas import User
from models.pydantic_schemas import UserCreate

# Ensure tables are created
Base.metadata.create_all(bind=engine)

print("✅ Tables created in data/healthmap.db")

db = SessionLocal()
try:
    # Check if a user exists, otherwise create
    existing_user = db.query(User).first()
    if not existing_user:
        new_user = User(name="Kalyan Reddy", age=42, gender="Male")
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        print(f"✅ Created User: {new_user.name} (ID: {new_user.id})")
    else:
        print(f"✅ Found existing user: {existing_user.name}")
finally:
    db.close()
