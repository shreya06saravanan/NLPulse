from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from ..schemas import VoiceRequest, VoiceResponse
from ..services.voice_service import process_voice, translate_text
from ..deps import get_current_user
from ..models import User
from ..config import settings
import httpx

router = APIRouter(prefix="/voice", tags=["Voice engine"])

@router.post("/intent", response_model=VoiceResponse)
async def voice_intent(payload: VoiceRequest, user: User = Depends(get_current_user)):
    """Classify a transcribed utterance and return safe, multilingual-ready guidance."""
    result = await process_voice(payload.text, payload.language, payload.target_language)
    return VoiceResponse(**result)


class TranslateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    from_language: str = "en-IN"
    to_language: str = "kn-IN"

@router.post("/translate")
async def translate(payload: TranslateRequest, user: User = Depends(get_current_user)):
    """Translate text via configured provider. Source language is auto-detected by the provider."""
    translated = await translate_text(payload.text, payload.to_language)
    if not translated:
        raise HTTPException(status_code=503, detail="Translation provider is not configured or is temporarily unavailable")
    return {"translated_text": translated, "from_language": payload.from_language,
            "to_language": payload.to_language, "provider": "azure-translator"}


@router.get("/speech-token")
async def speech_token(user: User = Depends(get_current_user)):
    """Issue a short-lived Azure Speech token; never expose the subscription key to the browser."""
    if not settings.azure_speech_key or not settings.azure_speech_region:
        raise HTTPException(status_code=503, detail="Managed speech is not configured; use browser speech fallback")
    url = f"https://{settings.azure_speech_region}.api.cognitive.microsoft.com/sts/v1.0/issueToken"
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.post(url, headers={"Ocp-Apim-Subscription-Key": settings.azure_speech_key,
                                                       "Content-Type": "application/x-www-form-urlencoded"})
            response.raise_for_status()
            return {"token": response.text, "region": settings.azure_speech_region}
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Managed speech token could not be issued") from exc
