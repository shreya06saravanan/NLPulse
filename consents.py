from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user
from ..models import User, ConsentRecord

router = APIRouter(prefix="/consents", tags=["Consent management"])

class ConsentRequest(BaseModel):
    consent_type: str = Field(min_length=3, max_length=60)
    granted: bool
    policy_version: str = "1.0"

@router.post("", status_code=201)
def record_consent(payload: ConsentRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    record = ConsentRecord(user_id=user.id, consent_type=payload.consent_type.upper(), granted=payload.granted, policy_version=payload.policy_version)
    db.add(record)
    db.commit()
    db.refresh(record)
    return {"id": record.id, "consent_type": record.consent_type, "granted": record.granted, "recorded_at": record.recorded_at}

@router.get("")
def list_consents(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(ConsentRecord).where(ConsentRecord.user_id == user.id).order_by(ConsentRecord.recorded_at.desc())).all()
    return [{"id": r.id, "consent_type": r.consent_type, "granted": r.granted, "policy_version": r.policy_version, "recorded_at": r.recorded_at} for r in rows]
