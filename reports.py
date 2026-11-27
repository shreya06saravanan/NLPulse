from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import require_roles
from ..models import User, Role, DoctorProfile, Appointment, AppointmentStatus, MedicalReport, ReportStatus, Payment, PaymentStatus, AuditEvent
from ..schemas import ReportCreate

router = APIRouter(prefix="/reports", tags=["Medical reports"])

def to_dict(r: MedicalReport):
    return {"id": r.id, "appointment_id": r.appointment_id, "patient_id": r.patient_id,
            "doctor_id": r.doctor_id, "conditions": r.conditions, "diagnosis": r.diagnosis,
            "medications": r.medications, "dosage_instructions": r.dosage_instructions,
            "pharmacy_details": r.pharmacy_details, "recommendations": r.recommendations,
            "follow_up": r.follow_up, "report_status": r.report_status.value,
            "finalized_at": r.finalized_at, "version": r.version}

@router.post("", status_code=201)
def create_or_update_draft(payload: ReportCreate, user: User = Depends(require_roles(Role.DOCTOR)), db: Session = Depends(get_db)):
    profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
    appointment = db.get(Appointment, payload.appointment_id)
    if not profile or not appointment or appointment.doctor_id != profile.id:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if appointment.status != AppointmentStatus.ACCEPTED:
        raise HTTPException(status_code=409, detail="Accept the appointment before preparing a report")
    report = db.scalar(select(MedicalReport).where(MedicalReport.appointment_id == appointment.id))
    if report and report.report_status in {ReportStatus.FINALIZED, ReportStatus.AMENDED}:
        raise HTTPException(status_code=409, detail="Finalized reports cannot be edited. Use a documented amendment workflow.")
    if not report:
        report = MedicalReport(appointment_id=appointment.id, patient_id=appointment.patient_id, doctor_id=profile.id)
        db.add(report)
    for key in ["conditions", "diagnosis", "medications", "dosage_instructions", "pharmacy_details", "recommendations", "follow_up"]:
        setattr(report, key, getattr(payload, key))
    report.report_status = ReportStatus.DRAFT
    db.add(AuditEvent(actor_user_id=user.id, action="REPORT_DRAFT_SAVED", resource_type="medical_report", resource_id=report.id))
    db.commit()
    db.refresh(report)
    return to_dict(report)

@router.post("/{report_id}/finalize")
def finalize_report(report_id: str, doctor_confirmed: bool,
    user: User = Depends(require_roles(Role.DOCTOR)), db: Session = Depends(get_db)):
    profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
    report = db.get(MedicalReport, report_id)
    if not profile or not report or report.doctor_id != profile.id:
        raise HTTPException(status_code=404, detail="Report not found")
    if not doctor_confirmed:
        raise HTTPException(status_code=400, detail="Doctor must confirm the report after reviewing it aloud")
    if report.report_status != ReportStatus.DRAFT:
        raise HTTPException(status_code=409, detail="Only draft reports can be finalized")
    if not report.diagnosis.strip():
        raise HTTPException(status_code=422, detail="A clinician-entered assessment is required")
    report.report_status = ReportStatus.FINALIZED
    report.finalized_at = datetime.now(timezone.utc)
    report.version += 1
    appointment = db.get(Appointment, report.appointment_id)
    if appointment:
        appointment.status = AppointmentStatus.COMPLETED
    db.add(AuditEvent(actor_user_id=user.id, action="REPORT_FINALIZED", resource_type="medical_report", resource_id=report.id))
    db.commit()
    db.refresh(report)
    return {"message": "Report finalized by clinician. Patient access remains locked until payment is verified.", "report": to_dict(report)}

@router.get("")
def list_my_reports(user: User = Depends(require_roles(Role.PATIENT, Role.DOCTOR)), db: Session = Depends(get_db)):
    if user.role == Role.DOCTOR:
        profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
        rows = db.scalars(select(MedicalReport).where(MedicalReport.doctor_id == profile.id)).all() if profile else []
        return [to_dict(r) for r in rows]
    rows = db.scalars(select(MedicalReport).where(MedicalReport.patient_id == user.id)).all()
    output = []
    for report in rows:
        paid = db.scalar(select(Payment.id).where(Payment.report_id == report.id, Payment.status == PaymentStatus.PAID)) is not None
        if report.report_status == ReportStatus.FINALIZED and paid:
            output.append(to_dict(report))
        else:
            output.append({"id": report.id, "report_status": report.report_status.value,
                           "locked": True, "message": "The report is not yet finalized or report-access payment is not verified."})
    return output

@router.get("/{report_id}")
def get_report(report_id: str, user: User = Depends(require_roles(Role.PATIENT, Role.DOCTOR)), db: Session = Depends(get_db)):
    report = db.get(MedicalReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if user.role == Role.DOCTOR:
        profile = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == user.id))
        if not profile or report.doctor_id != profile.id:
            raise HTTPException(status_code=403, detail="Not authorized")
        return to_dict(report)
    if report.patient_id != user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    paid = db.scalar(select(Payment.id).where(Payment.report_id == report.id, Payment.status == PaymentStatus.PAID)) is not None
    if report.report_status != ReportStatus.FINALIZED or not paid:
        raise HTTPException(status_code=402, detail="Report is locked until it is finalized and payment is verified")
    db.add(AuditEvent(actor_user_id=user.id, action="REPORT_VIEWED", resource_type="medical_report", resource_id=report.id))
    db.commit()
    return to_dict(report)
