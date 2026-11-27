from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from ..database import get_db
from ..deps import get_current_user
from ..models import User, Role, DoctorProfile
from ..schemas import RegisterRequest, LoginRequest, TokenResponse, UserOut
from ..security import hash_password, verify_password, create_access_token

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=TokenResponse, status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    # IMPORTANT: public doctor self-registration is for hackathon demos only.
    user = User(full_name=payload.full_name, email=email, phone=payload.phone,
                password_hash=hash_password(payload.password), role=payload.role,
                preferred_language=payload.preferred_language)
    db.add(user)
    db.flush()
    if payload.role == Role.DOCTOR:
        db.add(DoctorProfile(user_id=user.id, verification_status="PENDING"))
    db.commit()
    db.refresh(user)
    return TokenResponse(access_token=create_access_token(user.id, user.role.value), user=user)

@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is inactive")
    return TokenResponse(access_token=create_access_token(user.id, user.role.value), user=user)

@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
