from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, or_
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import require_roles
from ..models import User, Role, DoctorProfile, Appointment, AppointmentStatus, AuditEvent
from pydantic import BaseModel, Field
from ..schemas import AppointmentCreate, AppointmentAction

router = APIRouter(prefix="/appointments", tags=["Appointments"])

@router.post("", status_code=201)
def create_appointment(payload: AppointmentCreate, user: User = Depends(require_roles(Role.PATIENT)), db: Session = Depends(get_db)):
    doctor = db.get(DoctorProfile, payload.doctor_id)
    if not doctor or doctor.verification_status != "VERIFIED":
        raise HTTPException(status_code=400, detail="This doctor is not yet verified and cannot receive bookings")
    if payload.appointment_time <= datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="Appointment time must be in the future")
    appointment = Appointment(patient_id=user.id, doctor_id=doctor.id,
        appointment_time=payload.appointment_time, patient_symptoms=payload.patient_symptoms,
        acceptance_deadline=datetime.now(timezone.utc) + timedelta(hours=36))
    db.add(appointment)
    db.commit()
    db.refresh(appointment)
    return appointment_view(appointment)

def appointment_view(a: Appointment):
    return {"id": a.id, "patient_id": a.patient_id, "doctor_id": a.doctor_id,
            "appointment_time": a.appointment_time, "status": a.status.value,
            "patient_symptoms": a.patient_symptoms, "acceptance_deadline": a.acceptance_deadline,
            "doctor_notes": a.doctor_notes}

@router.get("")
def list_appointments(user: User = Depends(require_roles(Role.PATIENT, Role.DOCTOR)), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    pending = db.scalars(select(Appointment).where(Appointment.status == AppointmentStatus.PENDING,
        Appointment.acceptance_deadline < now)).all()
    for item in pending:
        item.status = AppointmentStatus.EXPIRED
    if pending:
        db.commit()
    if user.role == Role.PATIENT:
        rows = db.scalars(select(Appointment).where(Appointment.patient_id == user.id).order_by(Appointment.created_at.desc())).all()
    else:
        profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
        rows = db.scalars(select(Appointment).where(Appointment.doctor_id == profile.id).order_by(Appointment.created_at.desc())).all() if profile else []
    return [appointment_view(row) for row in rows]

@router.patch("/{appointment_id}/decision")
def decide_appointment(appointment_id: str, payload: AppointmentAction,
    user: User = Depends(require_roles(Role.DOCTOR)), db: Session = Depends(get_db)):
    profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
    appointment = db.get(Appointment, appointment_id)
    if not profile or not appointment or appointment.doctor_id != profile.id:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if appointment.status != AppointmentStatus.PENDING:
        raise HTTPException(status_code=409, detail="Only pending appointments can be decided")
    deadline = appointment.acceptance_deadline
    if deadline and deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    if deadline and deadline < datetime.now(timezone.utc):
        appointment.status = AppointmentStatus.EXPIRED
        db.commit()
        raise HTTPException(status_code=409, detail="Acceptance deadline has passed; patient must resubmit or seek in-person care")
    mapping = {"accept": AppointmentStatus.ACCEPTED, "decline": AppointmentStatus.DECLINED, "clarification": AppointmentStatus.NEEDS_CLARIFICATION}
    appointment.status = mapping[payload.action]
    appointment.doctor_notes = payload.note
    db.add(AuditEvent(actor_user_id=user.id, action=f"APPOINTMENT_{payload.action.upper()}", resource_type="appointment", resource_id=appointment.id))
    db.commit()
    db.refresh(appointment)
    return appointment_view(appointment)


class ClarificationResponse(BaseModel):
    patient_symptoms: str = Field(min_length=10, max_length=5000)

@router.patch("/{appointment_id}/clarify")
def clarify_appointment(appointment_id: str, payload: ClarificationResponse,
    user: User = Depends(require_roles(Role.PATIENT)), db: Session = Depends(get_db)):
    appointment = db.get(Appointment, appointment_id)
    if not appointment or appointment.patient_id != user.id:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if appointment.status not in {AppointmentStatus.NEEDS_CLARIFICATION, AppointmentStatus.EXPIRED}:
        raise HTTPException(status_code=409, detail="This appointment is not waiting for patient clarification")
    appointment.patient_symptoms = payload.patient_symptoms
    appointment.status = AppointmentStatus.PENDING
    appointment.acceptance_deadline = datetime.now(timezone.utc) + timedelta(hours=36)
    appointment.doctor_notes = None
    db.commit()
    db.refresh(appointment)
    return appointment_view(appointment)
