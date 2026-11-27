import re
import httpx
from ..config import settings

LANGUAGE_NAMES = {
    "en-IN": "English", "kn-IN": "Kannada", "hi-IN": "Hindi",
    "te-IN": "Telugu", "ta-IN": "Tamil", "ml-IN": "Malayalam"
}

# Phrase-based baseline for the hackathon demo. Expand with evaluated multilingual NLU.
INTENT_PHRASES = {
    "EMERGENCY": ["emergency", "ambulance", "nearby hospital", "nearest hospital", "hospital near me", "ತುರ್ತು", "ಆಸ್ಪತ್ರೆ", "ಆಂಬುಲೆನ್ಸ್", "आपातकाल", "एम्बुलेंस", "अस्पताल", "అత్యవసరం", "ఆసుపత్రి", "అంబులెన్స్", "அவசரம்", "மருத்துவமனை", "ஆம்புலன்ஸ்", "അടിയന്തര", "ആശുപത്രി"],
    "BOOK_APPOINTMENT": ["appointment", "book doctor", "book a doctor", "consultation", "ನೇಮಕಾತಿ", "ವೈದ್ಯರನ್ನು ಬುಕ್", "डॉक्टर बुक", "अपॉइंटमेंट", "నియామకం", "డాక్టర్ బుక్", "மருத்துவர் சந்திப்பு", "ഡോക്ടറെ ബുക്ക്"],
    "SHOW_REPORTS": ["my report", "show reports", "medical report", "prescription", "ವರದಿ ತೋರಿಸಿ", "ನನ್ನ ವರದಿ", "रिपोर्ट दिखाओ", "मेडिकल रिपोर्ट", "నివేదిక చూపించు", "నా రిపోర్ట్", "அறிக்கையை காட்டு", "என் அறிக்கை", "റിപ്പോർട്ട് കാണിക്കുക"],
    "SYMPTOM_GUIDANCE": ["headache", "fever", "pain", "symptom", "stomach ache", "ತಲೆನೋವು", "ಜ್ವರ", "ನೋವು", "सिरदर्द", "बुखार", "दर्द", "తలనొప్పి", "జ్వరం", "నొప్పి", "தலைவலி", "காய்ச்சல்", "வலி", "തലവേദന", "പനി", "വേദന"],
    "TRANSLATION": ["translate", "translation", "doctor is saying", "ಅನುವಾದ", "अनुवाद", "అనువాదం", "மொழிபெயர்ப்பு", "വിവർത്തനം"],
    "PROFILE": ["my profile", "change language", "ಪ್ರೊಫೈಲ್", "भाषा बदलो", "నా ప్రొఫైల్", "என் சுயவிவரம்"],
}

LOCALIZED_RESPONSES = {
    "kn-IN": {
        "EMERGENCY": "ಹತ್ತಿರದ ತುರ್ತು ಸೇವೆಗಳನ್ನು ಹುಡುಕಲು ನಾನು ಸಹಾಯ ಮಾಡಬಹುದು. ಯಾರಾದರೂ ತಕ್ಷಣದ ಅಪಾಯದಲ್ಲಿದ್ದರೆ, ಈಗಲೇ ಸ್ಥಳೀಯ ತುರ್ತು ಸಂಖ್ಯೆಗೆ ಕರೆ ಮಾಡಿ. AI ಪ್ರತಿಕ್ರಿಯೆಗಾಗಿ ಕಾಯಬೇಡಿ.",
        "BOOK_APPOINTMENT": "ವೈದ್ಯರನ್ನು ಹುಡುಕೋಣ. ವಿಶೇಷತೆ, ವೈದ್ಯರ ಅರ್ಹತೆ ಮತ್ತು ಲಭ್ಯ ಸಮಯವನ್ನು ಪರಿಶೀಲಿಸಿ ನಂತರ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ದೃಢೀಕರಿಸಿ.",
        "SHOW_REPORTS": "ನಿಮ್ಮ ಸಮಾಲೋಚನಾ ವರದಿಗಳನ್ನು ಪರಿಶೀಲಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ಅಂತಿಮಗೊಳಿಸಿದ ವರದಿಗೆ ಅಗತ್ಯ ಪಾವತಿ ದೃಢಪಟ್ಟ ನಂತರವೇ ಪ್ರವೇಶ ಸಿಗುತ್ತದೆ.",
        "SYMPTOM_GUIDANCE": "ನಾನು ವೈದ್ಯರಿಗೆ ಮಾಹಿತಿಯನ್ನು ಸಿದ್ಧಪಡಿಸಲು ಸಹಾಯ ಮಾಡಬಹುದು; ರೋಗನಿರ್ಣಯ ಅಥವಾ ಔಷಧಿ ಸೂಚಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ. ನೋವು ಎಲ್ಲಿ ಇದೆ, ಯಾವಾಗ ಪ್ರಾರಂಭವಾಯಿತು ಮತ್ತು ಎಷ್ಟು ತೀವ್ರವಾಗಿದೆ?",
        "TRANSLATION": "ಲೈವ್ ಅನುವಾದವನ್ನು ತೆರೆಯಿರಿ ಮತ್ತು ವೈದ್ಯರ ಭಾಷೆ ಹಾಗೂ ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಮುಖ್ಯ ವೈದ್ಯಕೀಯ ವಿವರಗಳನ್ನು ವೈದ್ಯರೊಂದಿಗೆ ದೃಢೀಕರಿಸಿ.",
        "PROFILE": "ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ಬದಲಾಯಿಸಬಹುದು.",
        "GENERAL_QUERY": "ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್, ತುರ್ತು ಸೇವೆಗಳು, ವರದಿಗಳು ಮತ್ತು ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ ಮಾಹಿತಿಯಲ್ಲಿ ಸಹಾಯ ಮಾಡಬಹುದು. ನಾನು ರೋಗನಿರ್ಣಯ ಅಥವಾ ಔಷಧಿ ಸೂಚಿಸುವುದಿಲ್ಲ.",
    },
    "hi-IN": {
        "EMERGENCY": "मैं पास की आपातकालीन सेवाएँ खोजने में मदद कर सकता हूँ। यदि किसी को तुरंत खतरा है, तो अभी स्थानीय आपातकालीन नंबर पर कॉल करें। AI के जवाब का इंतज़ार न करें।",
        "BOOK_APPOINTMENT": "आइए डॉक्टर खोजें। विशेषता, योग्यता और उपलब्ध समय जाँचकर ही अपॉइंटमेंट की पुष्टि करें।",
        "SHOW_REPORTS": "मैं आपकी परामर्श रिपोर्ट ढूँढने में मदद कर सकता हूँ। अंतिम रिपोर्ट का भुगतान सत्यापित होने के बाद ही उसे खोला जा सकता है।",
        "SYMPTOM_GUIDANCE": "मैं डॉक्टर के लिए जानकारी व्यवस्थित करने में मदद कर सकता हूँ, लेकिन निदान या दवा नहीं बता सकता। दर्द कहाँ है, कब शुरू हुआ और कितना गंभीर है?",
        "TRANSLATION": "लाइव अनुवाद खोलें और डॉक्टर की भाषा तथा अपनी पसंदीदा भाषा चुनें। महत्वपूर्ण चिकित्सा जानकारी डॉक्टर से दोबारा पुष्टि करें।",
        "PROFILE": "आप अपनी प्रोफ़ाइल सेटिंग में पसंदीदा भाषा बदल सकते हैं।",
        "GENERAL_QUERY": "मैं अपॉइंटमेंट, आपातकालीन सेवाओं, रिपोर्ट और सामान्य स्वास्थ्य शिक्षा में मदद कर सकता हूँ। मैं निदान या दवा नहीं लिखता।",
    },
    "te-IN": {
        "EMERGENCY": "సమీపంలోని అత్యవసర సేవలను కనుగొనడంలో నేను సహాయపడగలను. ఎవరికైనా తక్షణ ప్రమాదం ఉంటే వెంటనే స్థానిక అత్యవసర నంబర్‌కు కాల్ చేయండి. AI సమాధానం కోసం వేచి ఉండకండి.",
        "BOOK_APPOINTMENT": "వైద్యుడిని కనుగొందాం. ప్రత్యేకత, అర్హతలు మరియు అందుబాటులో ఉన్న సమయాన్ని చూసి అపాయింట్‌మెంట్‌ను నిర్ధారించండి.",
        "SHOW_REPORTS": "మీ సంప్రదింపు నివేదికలను కనుగొనడంలో సహాయపడతాను. తుది నివేదికకు చెల్లింపు ధృవీకరించిన తర్వాతే దాన్ని చూడవచ్చు.",
        "SYMPTOM_GUIDANCE": "వైద్యుడికి వివరాలు సిద్ధం చేయడంలో సహాయపడతాను; రోగనిర్ధారణ లేదా మందులు సూచించను. నొప్పి ఎక్కడ ఉంది, ఎప్పుడు మొదలైంది, ఎంత తీవ్రంగా ఉంది?",
        "TRANSLATION": "లైవ్ అనువాదాన్ని తెరిచి వైద్యుడి భాషను, మీ భాషను ఎంచుకోండి. ముఖ్యమైన వైద్య వివరాలను వైద్యుడితో నిర్ధారించండి.",
        "PROFILE": "మీ ప్రొఫైల్ సెట్టింగ్‌లలో ఇష్టమైన భాషను మార్చవచ్చు.",
        "GENERAL_QUERY": "అపాయింట్‌మెంట్లు, అత్యవసర సేవలు, నివేదికలు మరియు సాధారణ ఆరోగ్య సమాచారంలో సహాయపడగలను. నేను రోగనిర్ధారణ లేదా మందుల సూచనలు ఇవ్వను.",
    },
    "ta-IN": {
        "EMERGENCY": "அருகிலுள்ள அவசர சேவைகளைக் கண்டறிய உதவுகிறேன். யாருக்காவது உடனடி ஆபத்து இருந்தால், உள்ளூர் அவசர எண்ணை இப்போதே அழைக்கவும். AI பதிலுக்காகக் காத்திருக்க வேண்டாம்.",
        "BOOK_APPOINTMENT": "ஒரு மருத்துவரைக் கண்டுபிடிப்போம். சிறப்பு, தகுதிகள் மற்றும் கிடைக்கும் நேரத்தைச் சரிபார்த்த பிறகு சந்திப்பை உறுதிப்படுத்தவும்.",
        "SHOW_REPORTS": "உங்கள் ஆலோசனை அறிக்கைகளைக் கண்டறிய உதவுகிறேன். இறுதி அறிக்கைக்கான கட்டணம் உறுதிசெய்யப்பட்ட பிறகே அதை அணுக முடியும்.",
        "SYMPTOM_GUIDANCE": "மருத்துவரிடம் பகிர தகவல்களை ஒழுங்குபடுத்த உதவுகிறேன்; நோயறிதல் அல்லது மருந்து பரிந்துரை செய்ய முடியாது. வலி எங்கே, எப்போது தொடங்கியது, எவ்வளவு தீவிரம்?",
        "TRANSLATION": "நேரடி மொழிபெயர்ப்பைத் திறந்து மருத்துவரின் மொழியையும் உங்கள் மொழியையும் தேர்ந்தெடுக்கவும். முக்கிய மருத்துவ விவரங்களை மருத்துவருடன் உறுதிப்படுத்தவும்.",
        "PROFILE": "உங்கள் சுயவிவர அமைப்புகளில் விருப்பமான மொழியை மாற்றலாம்.",
        "GENERAL_QUERY": "சந்திப்புகள், அவசர சேவைகள், அறிக்கைகள் மற்றும் பொதுவான சுகாதாரக் கல்வியில் உதவ முடியும். நான் நோயறிதல் அல்லது மருந்து பரிந்துரை செய்ய மாட்டேன்.",
    },
    "ml-IN": {
        "EMERGENCY": "അടുത്തുള്ള അടിയന്തര സേവനങ്ങൾ കണ്ടെത്താൻ ഞാൻ സഹായിക്കാം. ആരെങ്കിലും ഉടൻ അപകടത്തിലാണെങ്കിൽ ഇപ്പോൾ തന്നെ പ്രാദേശിക അടിയന്തര നമ്പറിൽ വിളിക്കുക. AI മറുപടിക്കായി കാത്തിരിക്കരുത്.",
        "BOOK_APPOINTMENT": "ഒരു ഡോക്ടറെ കണ്ടെത്താം. സ്പെഷ്യാലിറ്റി, യോഗ്യത, ലഭ്യമായ സമയം എന്നിവ പരിശോധിച്ച ശേഷം അപ്പോയിന്റ്മെന്റ് സ്ഥിരീകരിക്കുക.",
        "SHOW_REPORTS": "നിങ്ങളുടെ കൺസൾട്ടേഷൻ റിപ്പോർട്ടുകൾ കണ്ടെത്താൻ സഹായിക്കാം. അന്തിമ റിപ്പോർട്ടിനുള്ള പേയ്മെന്റ് സ്ഥിരീകരിച്ച ശേഷമേ അത് തുറക്കാനാകൂ.",
        "SYMPTOM_GUIDANCE": "ഡോക്ടറുമായി പങ്കിടാനുള്ള വിവരങ്ങൾ ക്രമീകരിക്കാൻ സഹായിക്കാം; രോഗനിർണയമോ മരുന്ന് നിർദേശമോ നൽകില്ല. വേദന എവിടെയാണ്, എപ്പോൾ തുടങ്ങി, എത്രത്തോളം ഗുരുതരമാണ്?",
        "TRANSLATION": "ലൈവ് വിവർത്തനം തുറന്ന് ഡോക്ടറുടെ ഭാഷയും നിങ്ങളുടെ ഭാഷയും തിരഞ്ഞെടുക്കുക. പ്രധാന മെഡിക്കൽ വിവരങ്ങൾ ഡോക്ടറുമായി സ്ഥിരീകരിക്കുക.",
        "PROFILE": "നിങ്ങളുടെ പ്രൊഫൈൽ ക്രമീകരണങ്ങളിൽ ഇഷ്ടപ്പെട്ട ഭാഷ മാറ്റാം.",
        "GENERAL_QUERY": "അപ്പോയിന്റ്മെന്റുകൾ, അടിയന്തര സേവനങ്ങൾ, റിപ്പോർട്ടുകൾ, പൊതുവായ ആരോഗ്യവിവരങ്ങൾ എന്നിവയിൽ സഹായിക്കാം. രോഗനിർണയമോ മരുന്ന് നിർദേശമോ നൽകില്ല.",
    },
}

RESPONSES = {
    "EMERGENCY": "I can help you find nearby emergency services. If someone is in immediate danger, call your local emergency number now. Do not wait for this app or an AI response.",
    "BOOK_APPOINTMENT": "Let's find a doctor. Choose a specialty and review the doctor's profile and available appointment slots before confirming.",
    "SHOW_REPORTS": "I can help you find your consultation reports. Finalized reports are shown only to the patient after the required payment is verified.",
    "SYMPTOM_GUIDANCE": "I can help organize the information for a clinician, but I cannot diagnose or prescribe. Where are you experiencing the symptom, when did it start, and how severe is it?",
    "TRANSLATION": "Open Live Translation and choose the doctor's language and your preferred language. Please confirm important medical details with the doctor.",
    "PROFILE": "You can update your preferred language in your profile settings.",
    "GENERAL_QUERY": "I can help with appointments, emergency resources, reports, symptom clarification, and general health education. I cannot diagnose or prescribe medication.",
}


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower()).strip()


def detect_intent(text: str) -> tuple[str, float]:
    normalized = normalize(text)
    best_intent, best_score = "GENERAL_QUERY", 0.0
    for intent, phrases in INTENT_PHRASES.items():
        matches = [phrase for phrase in phrases if phrase in normalized]
        if matches:
            score = min(0.98, 0.68 + 0.08 * len(matches) + min(len(max(matches, key=len)) / 100, 0.12))
            if score > best_score:
                best_intent, best_score = intent, score
    return best_intent, best_score if best_score else 0.35


async def translate_text(text: str, target_language: str) -> str | None:
    if not settings.azure_translator_key or not target_language:
        return None
    endpoint = settings.azure_translator_endpoint.rstrip("/") + "/translate"
    params = {"api-version": "3.0", "to": target_language.split("-")[0]}
    headers = {"Ocp-Apim-Subscription-Key": settings.azure_translator_key, "Content-Type": "application/json"}
    if settings.azure_translator_region:
        headers["Ocp-Apim-Subscription-Region"] = settings.azure_translator_region
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.post(endpoint, params=params, headers=headers, json=[{"text": text}])
            response.raise_for_status()
            return response.json()[0]["translations"][0]["text"]
    except (httpx.HTTPError, KeyError, IndexError, ValueError):
        return None


async def process_voice(text: str, language: str, target_language: str | None = None) -> dict:
    intent, confidence = detect_intent(text)
    response = RESPONSES[intent]
    translated = await translate_text(response, target_language) if target_language else None
    if target_language and not translated:
        translated = LOCALIZED_RESPONSES.get(target_language, {}).get(intent)
    lower = normalize(text)
    urgent_markers = ["chest pain", "difficulty breathing", "cannot breathe", "unconscious", "severe bleeding", "suicidal", "ತೀವ್ರ ಎದೆನೋವು", "ಉಸಿರಾಡಲು ಕಷ್ಟ", "सीने में दर्द", "सांस नहीं", "ఛాతి నొప్పి", "శ్వాస తీసుకోవడం", "மார்பு வலி", "மூச்சு விட முடியவில்லை"]
    safety_notice = None
    if any(marker in lower for marker in urgent_markers):
        intent = "EMERGENCY"
        confidence = max(confidence, 0.92)
        response = "This may be urgent. Call local emergency services or go to the nearest emergency department now. Do not drive yourself if you feel faint or severely unwell. This assistant cannot assess an emergency."
        safety_notice = "Emergency warning signs detected. Seek immediate in-person medical help."
        translated = await translate_text(response, target_language) if target_language else None
        if target_language and not translated:
            translated = LOCALIZED_RESPONSES.get(target_language, {}).get("EMERGENCY")
    return {
        "intent": intent,
        "confidence": round(confidence, 2),
        "language": language,
        "response": response,
        "translated_response": translated,
        "requires_confirmation": intent in {"EMERGENCY", "BOOK_APPOINTMENT", "SHOW_REPORTS"},
        "safety_notice": safety_notice,
    }
