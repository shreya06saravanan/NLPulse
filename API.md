# NLPulse API reference

Base URL: `http://localhost:8000/api/v1`  
Interactive OpenAPI: `http://localhost:8000/docs`

All authenticated routes use `Authorization: Bearer <access_token>`. The token is returned by `/auth/register` and `/auth/login`. IDs are UUID strings. Datetimes are ISO-8601 with timezone.

## Authentication

| Method | Path | Access | Request / result |
|---|---|---|---|
| POST | `/auth/register` | Public | `full_name`, `email`, `password` (10+ chars), `role`, `preferred_language`; returns token + user |
| POST | `/auth/login` | Public | `email`, `password`; returns token + user |
| GET | `/auth/me` | Authenticated | Current user profile |

**Demo caveat:** doctor self-registration is allowed for local hackathon testing. Production must use administrator-controlled verification and cannot trust a user's self-selected doctor role.

## Voice / language

| Method | Path | Access | Payload / result |
|---|---|---|---|
| POST | `/voice/intent` | Authenticated | `{ "text": "...", "language": "kn-IN", "target_language": "kn-IN" }`; returns intent, confidence, response, optional translation and safety warning |
| GET | `/voice/speech-token` | Authenticated | Issues a short-lived Azure Speech token; returns `503` when managed speech is not configured |
| POST | `/voice/translate` | Authenticated | `{ "text": "...", "from_language": "en-IN", "to_language": "kn-IN" }`; requires Azure Translator configuration |

Speech-to-text and text-to-speech prefer Azure Speech when configured using short-lived backend tokens, then fall back to browser Web Speech APIs. Intent labels: `EMERGENCY`, `BOOK_APPOINTMENT`, `SHOW_REPORTS`, `SYMPTOM_GUIDANCE`, `TRANSLATION`, `PROFILE`, `GENERAL_QUERY`. The phrase classifier is a hackathon baseline, not a clinically validated NLP system.

## AI guidance

| Method | Path | Access | Payload / result |
|---|---|---|---|
| POST | `/guidance` | Authenticated | `{ "question": "...", "language": "kn-IN" }`; safe curated education, urgency and clarification prompts; optional translated answer when Azure is configured |

This endpoint is a deterministic hackathon safety layer, not a deployed clinical LLM.

## Consent

| Method | Path | Access | Payload / result |
|---|---|---|---|
| POST | `/consents` | Authenticated | `{ "consent_type": "VOICE_TRANSCRIPTION", "granted": true, "policy_version": "1.0" }` |
| GET | `/consents` | Authenticated | Current user consent history |

## Doctors

| Method | Path | Access | Payload / result |
|---|---|---|---|
| GET | `/doctors` | Public | Doctor directory and verification status |
| GET | `/doctors/recommend?symptom=...` | Patient | Broad specialty navigation based on symptom text; not a diagnosis |
| GET | `/doctors/me` | Doctor | Own profile |
| PUT | `/doctors/me` | Doctor | Specialization, qualifications, experience, fee, availability |

Only a `VERIFIED` doctor can receive a new appointment request. A profile update does not change verification state.

## Appointments

| Method | Path | Access | Payload / result |
|---|---|---|---|
| POST | `/appointments` | Patient | `{ "doctor_id": "...", "appointment_time": "...", "patient_symptoms": "..." }` |
| GET | `/appointments` | Patient / Doctor | Only appointments related to the signed-in user |
| PATCH | `/appointments/{id}/decision` | Assigned doctor | `{ "action": "accept" | "decline" | "clarification", "note": "..." }` |
| PATCH | `/appointments/{id}/clarify` | Owning patient | `{ "patient_symptoms": "..." }`; resubmits a clarification/expired request with a new 36-hour response deadline |

A new appointment receives a 36-hour acceptance deadline. Expired pending appointments are marked `EXPIRED` when the appointment list is loaded. Production should use a scheduled worker for timely deadline enforcement and notifications.

## Reports

| Method | Path | Access | Payload / result |
|---|---|---|---|
| POST | `/reports` | Doctor assigned to accepted appointment | Draft report fields: `appointment_id`, `diagnosis`, `conditions`, `medications`, `dosage_instructions`, `pharmacy_details`, `recommendations`, `follow_up` |
| POST | `/reports/{id}/finalize?doctor_confirmed=true` | Owning doctor | Finalizes a draft only after explicit confirmation and diagnosis text |
| GET | `/reports` | Patient / Doctor | Patient receives locked metadata unless report is finalized and payment is verified; doctor sees own reports |
| GET | `/reports/{id}` | Patient / owning doctor | Patient receives `402` until finalized and paid |

Finalized reports cannot be edited through the draft endpoint. A production amendment workflow must create a new immutable version and audit event.

## Payments

| Method | Path | Access | Payload / result |
|---|---|---|---|
| POST | `/payments/report-order` | Patient who owns a finalized report | `{ "report_id": "..." }`; creates a Razorpay order in test mode |
| POST | `/payments/verify` | Patient who owns order | `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`; verifies HMAC server-side |

Do not expose report content until backend payment status is `PAID`. Configure webhooks and idempotency before production. The demo currently verifies checkout signature but does not yet include a webhook reconciliation route.

## Emergency / feedback / resources

| Method | Path | Access | Payload / result |
|---|---|---|---|
| POST | `/emergency/nearby` | Authenticated | `{ "latitude": 12.9, "longitude": 77.6, "radius_meters": 5000 }`; uses Google Places when configured; otherwise returns a direct Maps URL |
| POST | `/feedback` | Patient | `{ "module": "TRANSLATION", "rating": 5, "feedback": "..." }` |
| POST | `/recommendations` | Doctor | Patient ID, optional report ID, title and HTTPS education link from allowed domains; saved as clinician-recommended |
| GET | `/recommendations/mine` | Patient | Recommendations associated with the patient |
| GET | `/health` | Public | Service health |

## Standard errors

- `400`: invalid workflow state
- `401`: missing/invalid/expired token
- `403`: role or object-level permission denied
- `404`: resource not found or not owned by caller
- `409`: conflicting state (for example, finalized report edit)
- `422`: validation error
- `402`: patient report remains locked pending verified payment
- `503`: provider keys not configured
