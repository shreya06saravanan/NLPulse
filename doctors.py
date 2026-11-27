from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user, require_roles
from ..models import User, Role, DoctorProfile

router = APIRouter(prefix="/doctors", tags=["Doctors"])

class DoctorProfileUpdate(BaseModel):
    specialization: str = Field(min_length=2, max_length=150)
    qualifications: str = Field(default="", max_length=3000)
    experience_years: int = Field(ge=0, le=70)
    consultation_fee: float = Field(ge=0, le=100000)
    availability: dict = Field(default_factory=dict)

@router.get("")
def list_doctors(db: Session = Depends(get_db)):
    profiles = db.scalars(select(DoctorProfile).join(User).where(User.is_active.is_(True))).all()
    return [{"id": p.id, "user_id": p.user_id, "full_name": p.user.full_name,
             "specialization": p.specialization, "qualifications": p.qualifications,
             "experience_years": p.experience_years, "consultation_fee": float(p.consultation_fee),
             "rating": float(p.rating), "verification_status": p.verification_status}
            for p in profiles]


@router.get("/recommend")
def recommend_doctors(symptom: str = Query(min_length=3, max_length=500),
                     user: User = Depends(require_roles(Role.PATIENT)), db: Session = Depends(get_db)):
    """Route a patient's words to broad specialties; this is not a diagnosis."""
    text = symptom.lower()
    specialty_map = [
        (("skin", "rash", "itch", "acne", "ಚರ್ಮ", "खुजली", "தோல்"), "dermatolog", "Skin concerns may be reviewed by a dermatologist."),
        (("heart", "chest", "palpitation", "ಹೃದಯ", "दिल", "గుండె", "இதயம்"), "cardiolog", "Heart-related concerns may need prompt clinical assessment."),
        (("child", "baby", "infant", "ಮಗು", "बच्चा", "పిల్ల", "குழந்தை"), "paediatric", "Children are generally assessed by a paediatrician."),
        (("bone", "joint", "knee", "back pain", "ಮೂಳೆ", "जोड़", "ఎముక", "மூட்டு"), "orthop", "Bone and joint concerns may be reviewed by an orthopaedic specialist."),
        (("eye", "vision", "ದೃಷ್ಟಿ", "आंख", "కంటి", "கண்"), "ophthalm", "Eye and vision concerns may be reviewed by an ophthalmologist."),
        (("tooth", "teeth", "gum", "ಹಲ್ಲು", "दांत", "పంటి", "பல்"), "dent", "Dental concerns should be reviewed by a dentist."),
    ]
    chosen = None
    for keywords, specialty, reason in specialty_map:
        if any(word in text for word in keywords):
            chosen = (specialty, reason)
            break
    rows = db.scalars(select(DoctorProfile).join(User).where(User.is_active.is_(True))).all()
    if chosen:
        matches = [p for p in rows if chosen[0] in p.specialization.lower()]
    else:
        matches = []
        chosen = ("general", "A general practitioner can help assess the concern and decide whether a specialist is needed.")
    if not matches:
        matches = [p for p in rows if "general" in p.specialization.lower()]
    return {"suggested_specialty": chosen[0], "reason": chosen[1], "disclaimer": "This is a broad navigation aid, not a diagnosis or clinical triage. Seek urgent care for severe or worsening symptoms.",
            "doctors": [{"id": p.id, "user_id": p.user_id, "full_name": p.user.full_name,
                         "specialization": p.specialization, "qualifications": p.qualifications,
                         "experience_years": p.experience_years, "consultation_fee": float(p.consultation_fee),
                         "rating": float(p.rating), "verification_status": p.verification_status} for p in matches]}

@router.put("/me")
def update_my_profile(payload: DoctorProfileUpdate, user: User = Depends(require_roles(Role.DOCTOR)), db: Session = Depends(get_db)):
    profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
    if not profile:
        raise HTTPException(status_code=404, detail="Doctor profile not found")
    profile.specialization = payload.specialization
    profile.qualifications = payload.qualifications
    profile.experience_years = payload.experience_years
    profile.consultation_fee = payload.consultation_fee
    profile.availability = payload.availability
    # Profile edits never self-approve professional verification.
    db.commit()
    return {"message": "Profile saved. Professional verification status is unchanged.", "verification_status": profile.verification_status}

@router.get("/me")
def my_profile(user: User = Depends(require_roles(Role.DOCTOR)), db: Session = Depends(get_db)):
    profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
    if not profile:
        raise HTTPException(status_code=404, detail="Doctor profile not found")
    return {"id": profile.id, "specialization": profile.specialization, "qualifications": profile.qualifications,
            "experience_years": profile.experience_years, "consultation_fee": float(profile.consultation_fee),
            "rating": float(profile.rating), "verification_status": profile.verification_status,
            "availability": profile.availability}
