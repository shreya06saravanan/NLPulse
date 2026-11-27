from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import require_roles
from ..models import User, Role, Feedback
from ..schemas import FeedbackCreate

router = APIRouter(prefix="/feedback", tags=["Feedback"])

@router.post("", status_code=201)
def submit_feedback(payload: FeedbackCreate, user: User = Depends(require_roles(Role.PATIENT, Role.DOCTOR)), db: Session = Depends(get_db)):
    record = Feedback(patient_id=user.id, module=payload.module.upper(), rating=payload.rating, feedback=payload.feedback)
    db.add(record)
    db.commit()
    db.refresh(record)
    return {"id": record.id, "message": "Thank you for helping us improve NLPulse."}
