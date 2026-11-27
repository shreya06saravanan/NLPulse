from ..services.voice_service import normalize

URGENT_PATTERNS = [
    "chest pain", "difficulty breathing", "cannot breathe", "unconscious",
    "severe bleeding", "stroke", "face drooping", "suicidal", "overdose",
    "seizure", "ತೀವ್ರ ಎದೆನೋವು", "ಉಸಿರಾಡಲು ಕಷ್ಟ", "सीने में दर्द", "सांस नहीं",
    "ఛాతి నొప్పి", "శ్వాస తీసుకోవడం", "மார்பு வலி", "மூச்சு விட முடியவில்லை",
]

async def answer_general_health_question(question: str, language: str) -> dict:
    """Safe curated fallback. No diagnosis, treatment plan, or medication suggestions."""
    text = normalize(question)
    if any(pattern in text for pattern in URGENT_PATTERNS):
        return {
            "answer": "Your message includes a possible emergency warning sign. Call your local emergency number or go to the nearest emergency department now. Do not wait for an AI response.",
            "urgency": "URGENT",
            "clarifying_questions": [],
            "disclaimer": "NLPulse cannot assess or manage an emergency.",
        }
    questions = [
        "What symptom or health topic would you like information about?",
        "When did it begin, and has it changed over time?",
        "How severe is it, and is anything making it better or worse?",
        "Do you have any other symptoms or relevant medical conditions?",
    ]
    if any(word in text for word in ["headache", "ತಲೆನೋವು", "सिरदर्द", "తలనొప్పి", "தலைவலி"]):
        answer = "Headaches can have many causes, including dehydration, sleep disruption, stress, eye strain, infections, or other conditions. This information cannot identify the cause. A clinician should assess a new, persistent, worsening, or unusual headache. Seek urgent care for a sudden severe headache, weakness, confusion, fainting, vision loss, or headache after a significant injury."
    elif any(word in text for word in ["fever", "ಜ್ವರ", "बुखार", "జ్వరం", "காய்ச்சல்", "പനി"]):
        answer = "Fever is a sign that the body may be responding to an infection or another condition. Monitor the temperature and overall condition, maintain fluids if able, and contact a clinician for advice—especially for infants, pregnancy, immune suppression, persistent fever, or worsening symptoms. Seek urgent help for breathing difficulty, confusion, severe dehydration, or reduced responsiveness."
    elif any(word in text for word in ["cough", "ಕೆಮ್ಮು", "खांसी", "దగ్గు", "இருமல்", "ചുമ"]):
        answer = "Coughs can have several causes and cannot be diagnosed from a message. Note how long it has lasted, whether there is fever or shortness of breath, and whether symptoms are worsening. Seek urgent medical care for difficulty breathing, chest pain, coughing blood, or blue lips."
    else:
        answer = "I can share general health education and help you prepare clear information for a clinician. I cannot diagnose a condition, interpret your symptoms as a diagnosis, or recommend a prescription. For personal advice, contact a qualified healthcare professional."
    return {"answer": answer, "urgency": "ROUTINE_INFORMATION", "clarifying_questions": questions,
            "disclaimer": "Educational information only. Not a diagnosis, treatment plan, or substitute for a clinician."}
