import hmac
import hashlib
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..config import settings
from ..database import get_db
from ..deps import require_roles
from ..models import User, Role, MedicalReport, DoctorProfile, ReportStatus, Payment, PaymentStatus
from ..schemas import PaymentOrderRequest, PaymentVerifyRequest

router = APIRouter(prefix="/payments", tags=["Payments"])

@router.post("/report-order")
def create_report_order(payload: PaymentOrderRequest, user: User = Depends(require_roles(Role.PATIENT)), db: Session = Depends(get_db)):
    report = db.get(MedicalReport, payload.report_id)
    if not report or report.patient_id != user.id:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.report_status != ReportStatus.FINALIZED:
        raise HTTPException(status_code=409, detail="Only finalized reports can be unlocked")
    already_paid = db.scalar(select(Payment).where(Payment.report_id == report.id, Payment.status == PaymentStatus.PAID))
    if already_paid:
        return {"already_paid": True, "payment_id": already_paid.id}
    doctor = db.get(DoctorProfile, report.doctor_id)
    amount = float(doctor.consultation_fee) if doctor else 0.0
    if amount <= 0:
        raise HTTPException(status_code=422, detail="A report-access fee must be configured by the doctor")
    if not settings.razorpay_key_id or not settings.razorpay_key_secret:
        raise HTTPException(status_code=503, detail="Razorpay test keys are not configured")
    try:
        import razorpay
        client = razorpay.Client(auth=(settings.razorpay_key_id, settings.razorpay_key_secret))
        order = client.order.create({"amount": int(round(amount * 100)), "currency": "INR", "receipt": f"report_{report.id[:12]}", "notes": {"report_id": report.id, "patient_id": user.id}})
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Payment provider could not create an order") from exc
    payment = Payment(patient_id=user.id, appointment_id=report.appointment_id, report_id=report.id,
                      amount=amount, payment_type="REPORT_ACCESS", gateway_order_id=order["id"])
    db.add(payment)
    db.commit()
    return {"order_id": order["id"], "amount": order["amount"], "currency": order["currency"],
            "key_id": settings.razorpay_key_id, "payment_id": payment.id}

@router.post("/verify")
def verify_payment(payload: PaymentVerifyRequest, user: User = Depends(require_roles(Role.PATIENT)), db: Session = Depends(get_db)):
    payment = db.scalar(select(Payment).where(Payment.gateway_order_id == payload.razorpay_order_id, Payment.patient_id == user.id))
    if not payment:
        raise HTTPException(status_code=404, detail="Payment order not found")
    if not settings.razorpay_key_secret:
        raise HTTPException(status_code=503, detail="Payment verification is not configured")
    message = f"{payload.razorpay_order_id}|{payload.razorpay_payment_id}".encode()
    expected = hmac.new(settings.razorpay_key_secret.encode(), message, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, payload.razorpay_signature):
        payment.status = PaymentStatus.FAILED
        db.commit()
        raise HTTPException(status_code=400, detail="Payment signature verification failed")
    payment.gateway_payment_id = payload.razorpay_payment_id
    payment.status = PaymentStatus.PAID
    db.commit()
    return {"verified": True, "report_id": payment.report_id, "message": "Payment verified; the finalized report is now available."}
