from urllib.parse import urlparse
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import require_roles
from ..models import User, Role, DoctorProfile, MedicalReport, VideoRecommendation, Appointment

router = APIRouter(prefix="/recommendations", tags=["Educational resources"])

class RecommendationCreate(BaseModel):
    patient_id: str
    report_id: str | None = None
    title: str = Field(min_length=3, max_length=250)
    url: str = Field(min_length=10, max_length=2000)

@router.post("", status_code=201)
def create_recommendation(payload: RecommendationCreate, user: User = Depends(require_roles(Role.DOCTOR)), db: Session = Depends(get_db)):
    profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
    if not profile:
        raise HTTPException(status_code=404, detail="Doctor profile not found")
    parsed = urlparse(payload.url)
    if parsed.scheme != "https" or parsed.netloc not in {"youtube.com", "www.youtube.com", "youtu.be", "www.apollohospitals.com", "specialisthospital.com"}:
        raise HTTPException(status_code=422, detail="Use an HTTPS URL from an approved educational domain")
    linked_appointment = db.scalar(select(Appointment).where(Appointment.patient_id == payload.patient_id, Appointment.doctor_id == profile.id))
    if not linked_appointment:
        raise HTTPException(status_code=403, detail="You can only share resources with a patient you have consulted")
    if payload.report_id:
        report = db.get(MedicalReport, payload.report_id)
        if not report or report.doctor_id != profile.id or report.patient_id != payload.patient_id:
            raise HTTPException(status_code=404, detail="Related report not found")
    row = VideoRecommendation(doctor_id=profile.id, patient_id=payload.patient_id, report_id=payload.report_id,
                              title=payload.title, url=payload.url, verified=True)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "message": "Resource saved as a clinician-recommended item."}

@router.get("/mine")
def my_recommendations(user: User = Depends(require_roles(Role.PATIENT)), db: Session = Depends(get_db)):
    rows = db.scalars(select(VideoRecommendation).where(VideoRecommendation.patient_id == user.id)).all()
    return [{"id": r.id, "title": r.title, "url": r.url, "verified": r.verified, "report_id": r.report_id} for r in rows]
