from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
from .models import Role

class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    role: Role = Role.PATIENT
    phone: str | None = None
    preferred_language: str = "en-IN"
    # Doctor sign-up is only enabled for hackathon demos. Admin accounts are never public.

    @field_validator("role")
    @classmethod
    def prevent_public_admin_registration(cls, value: Role) -> Role:
        if value == Role.ADMIN:
            raise ValueError("Administrator accounts cannot be created through public registration")
        return value

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    full_name: str
    email: EmailStr
    role: Role
    preferred_language: str
    phone: str | None = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class VoiceRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: str = "en-IN"
    target_language: str | None = None

class VoiceResponse(BaseModel):
    intent: str
    confidence: float
    language: str
    response: str
    translated_response: str | None = None
    requires_confirmation: bool = False
    safety_notice: str | None = None

class DoctorOut(BaseModel):
    id: str
    user_id: str
    full_name: str
    specialization: str
    qualifications: str
    experience_years: int
    consultation_fee: float
    rating: float
    verification_status: str

class AppointmentCreate(BaseModel):
    doctor_id: str
    appointment_time: datetime
    patient_symptoms: str = Field(min_length=5, max_length=5000)

class AppointmentAction(BaseModel):
    action: str = Field(pattern="^(accept|decline|clarification)$")
    note: str | None = None

class AppointmentOut(BaseModel):
    id: str
    patient_id: str
    doctor_id: str
    appointment_time: datetime
    status: str
    patient_symptoms: str
    acceptance_deadline: datetime | None

class ReportCreate(BaseModel):
    appointment_id: str
    conditions: str = ""
    diagnosis: str = ""
    medications: list[dict] = Field(default_factory=list)
    dosage_instructions: str = ""
    pharmacy_details: dict = Field(default_factory=dict)
    recommendations: str = ""
    follow_up: str = ""

class FeedbackCreate(BaseModel):
    module: str = Field(min_length=2, max_length=30)
    rating: int = Field(ge=1, le=5)
    feedback: str = Field(default="", max_length=2000)

class PaymentOrderRequest(BaseModel):
    report_id: str

class PaymentVerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
