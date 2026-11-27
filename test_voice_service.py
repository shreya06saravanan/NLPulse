import pytest
from app.services.voice_service import detect_intent

@pytest.mark.parametrize("phrase,intent", [
    ("Find a nearby hospital", "EMERGENCY"),
    ("Book a doctor appointment", "BOOK_APPOINTMENT"),
    ("ನನಗೆ ತಲೆನೋವು ಇದೆ", "SYMPTOM_GUIDANCE"),
    ("मुझे बुखार है", "SYMPTOM_GUIDANCE"),
    ("నివేదిక చూపించు", "SHOW_REPORTS"),
    ("அவசரம் மருத்துவமனை", "EMERGENCY"),
])
def test_multilingual_intent_phrases(phrase, intent):
    detected, confidence = detect_intent(phrase)
    assert detected == intent
    assert 0 <= confidence <= 1

def test_unknown_phrase_is_general():
    detected, _ = detect_intent("Tell me about healthy sleep habits")
    assert detected == "GENERAL_QUERY"

def test_high_risk_symptom_escalates_to_emergency():
    import asyncio
    from app.services.voice_service import process_voice
    result = asyncio.run(process_voice("I have severe chest pain", "en-IN"))
    assert result["intent"] == "EMERGENCY"
    assert result["safety_notice"]
    assert "Call local emergency services" in result["response"]

def test_password_and_token_helpers():
    from app.security import hash_password, verify_password, create_access_token, decode_access_token
    hashed = hash_password("a-strong-test-password")
    assert verify_password("a-strong-test-password", hashed)
    assert not verify_password("wrong-password", hashed)
    token = create_access_token("test-user", "PATIENT")
    assert decode_access_token(token)["sub"] == "test-user"

@pytest.mark.parametrize("phrase,language", [
    ("Find a nearby hospital", "kn-IN"),
    ("Book a doctor appointment", "hi-IN"),
    ("నివేదిక చూపించు", "te-IN"),
    ("அவசரம் மருத்துவமனை", "ta-IN"),
    ("അടുത്തുള്ള ആശുപത്രി", "ml-IN"),
])
def test_localized_voice_responses_without_cloud_translation(phrase, language):
    import asyncio
    from app.services.voice_service import process_voice
    result = asyncio.run(process_voice(phrase, language, language))
    assert result["translated_response"]


def test_public_registration_cannot_create_admin():
    from pydantic import ValidationError
    from app.schemas import RegisterRequest
    from app.models import Role
    with pytest.raises(ValidationError):
        RegisterRequest(full_name="Site Admin", email="admin@example.com", password="a-very-strong-password", role=Role.ADMIN)
    request = RegisterRequest(full_name="Demo Doctor", email="doctor@example.com", password="a-very-strong-password", role=Role.DOCTOR)
    assert request.role == Role.DOCTOR
