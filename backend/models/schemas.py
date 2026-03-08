from sqlalchemy import Column, Integer, String, Float, Boolean, Date, DateTime, ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    age = Column(Integer, nullable=False)
    gender = Column(String, nullable=False)
    tracked_parameters = Column(Text, nullable=True) # Stored as comma-separated string
    created_at = Column(DateTime, default=datetime.utcnow)

    reports = relationship("Report", back_populates="owner", cascade="all, delete-orphan")


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    report_date = Column(Date, nullable=False)
    lab_name = Column(String, nullable=True)
    report_type = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    health_score = Column(Integer, default=100)
    raw_ocr_text = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="reports")
    parameters = relationship("Parameter", back_populates="report", cascade="all, delete-orphan")


class Parameter(Base):
    __tablename__ = "parameters"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"))
    raw_name = Column(String, nullable=False)
    canonical_name = Column(String, nullable=False)
    value = Column(Float, nullable=False)
    unit = Column(String, nullable=True)
    ref_min = Column(Float, nullable=True)
    ref_max = Column(Float, nullable=True)
    is_abnormal = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    report = relationship("Report", back_populates="parameters")


class LearnedMapping(Base):
    __tablename__ = "learned_mappings"

    id = Column(Integer, primary_key=True, index=True)
    raw_name = Column(String, nullable=False, index=True)
    lab_name = Column(String, default="default", index=True)
    canonical_name = Column(String, nullable=False)
    confidence_score = Column(Float, nullable=False)
    source = Column(String, nullable=False) # 'exact', 'fuzzy', 'ai', 'user'
    created_at = Column(DateTime, default=datetime.utcnow)

    # Prevent duplicate schemas (same raw_name + lab_name)
    __table_args__ = (UniqueConstraint('raw_name', 'lab_name', name='_raw_lab_uc'),)
