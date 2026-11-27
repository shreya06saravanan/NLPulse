from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from ..deps import get_current_user
from ..models import User
from ..services.ai_service import answer_general_health_question
from ..services.voice_service import translate_text

router = APIRouter(prefix="/guidance", tags=["AI healthcare guidance"])

class GuidanceRequest(BaseModel):
    question: str = Field(min_length=3, max_length=4000)
    language: str = "en-IN"

@router.post("")
async def guidance(payload: GuidanceRequest, user: User = Depends(get_current_user)):
    result = await answer_general_health_question(payload.question, payload.language)
    if payload.language != "en-IN":
        result["translated_answer"] = await translate_text(result["answer"], payload.language)
    return result
