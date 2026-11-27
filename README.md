# NLPulse — Voice-first multilingual healthcare MVP

NLPulse is a full-stack hackathon MVP for voice-led patient and doctor workflows. Its primary interaction is a multilingual voice assistant that captures speech, shows an editable transcript, classifies the user's intent, and speaks a response. The project is deliberately structured so speech, translation, AI, payments, maps, and video providers can be enabled independently.

> **Clinical and security boundary:** This is a development/demo foundation, not a certified medical device or production clinical system. AI output is informational and must never independently diagnose or prescribe. Do not use real patient data in this demo. Before real deployment, complete clinical, privacy, security, legal, and regulatory reviews.

## What is included

- Next.js 15 + React + TypeScript + Tailwind responsive UI.
- Patient and doctor workspaces with role-aware navigation.
- Azure Speech (optional managed ASR/TTS using short-lived server-issued tokens), with browser speech recognition/synthesis fallback, editable transcript and text fallback.
- FastAPI voice endpoint with multilingual intent phrases, confidence scoring, safety escalation language, optional Azure Translator integration, a curated non-diagnostic health-guidance endpoint, and consent records.
- FastAPI JWT authentication, hashed passwords, role guards, PostgreSQL/SQLAlchemy models.
- Doctor directory, appointment requests and acceptance, clinician-authored report workflow, report payment gating, ratings/feedback, emergency location lookup hook, and educational links.
- Razorpay test-mode order creation/signature verification hooks.
- PostgreSQL Docker Compose, `.env.example`, SQL schema, API reference, tests, and deployment notes.

Some provider-dependent features need credentials to become live: external translation, payment gateway, Google Places, LLM answers, and video rooms. The app remains usable for a local demo without those credentials. Browser speech recognition depends on browser/device language support and generally requires HTTPS outside localhost.

## MVP scope and implementation status

**Working in this source tree:** account registration/login and patient/doctor role guards; multilingual phrase-based voice intent routing; explicit voice-processing consent; browser speech fallback and optional Azure Speech ASR/TTS; optional Azure Translator; emergency hospital lookup adapter; doctor listing and broad specialty suggestions; appointment request/accept/clarification/36-hour expiry; clinician-authored draft/final report; payment-gated report access with Razorpay test-mode order/signature endpoints; feedback; and doctor-to-patient educational links.

**Not yet a complete implementation of the original brief:** simultaneous two-speaker audio translation with interruption/noise handling; true offline speech/translation models; WebRTC video consultation rooms; push/SMS/email notification delivery; production LLM integration; favorite/recent doctor workflows; ambulance dispatch integration; PDF report export; automatic verified-doctor onboarding/admin console; and production-grade payment webhook reconciliation. The current language intent classifier is a hackathon baseline, not a validated NLP model. Use the README and API guide as the exact contract for this MVP; do not present unimplemented items as live features.

## Architecture

```text
Browser (Next.js)
  ├── Voice UI: Azure Speech (optional) / Web Speech API (STT/TTS) + text fallback
  ├── Patient dashboard / Doctor dashboard
  └── REST calls (JWT)
          │
          ▼
FastAPI
  ├── Auth + role authorization
  ├── Voice intent / language / translation service
  ├── Doctors / appointments / reports / feedback
  ├── Emergency Places adapter
  └── Payment order + signature verification
          │
          ▼
PostgreSQL (SQLAlchemy)
```

## Repository layout

```text
frontend/      Next.js application
backend/       FastAPI service
database/       SQL schema reference
 docs/         API and deployment notes
 docker-compose.yml
 .env.example
```

## Requirements

- Node.js 20.9+ and npm
- Python 3.11+
- Docker Desktop (recommended for PostgreSQL)
- Optional provider credentials: Azure Speech, Azure Translator, Google Places, Razorpay test keys

## Quick start

### 1. Configure environment

```bash
cp .env.example .env
```

Set at minimum a strong `JWT_SECRET_KEY` and `DATABASE_URL`. For local Docker PostgreSQL, the default URL in `.env.example` works with the included Compose file. In a separate terminal, also copy the frontend configuration: `cp frontend/.env.example frontend/.env.local`.

### 2. Start PostgreSQL

```bash
docker compose up -d db
```

### 3. Start the backend

```bash
cd backend
python -m venv .venv
# macOS/Linux
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API documentation: http://localhost:8000/docs
Health check: http://localhost:8000/health

### 4. Start the frontend

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

The app includes a clear demo sign-up flow. Create a patient account first. Doctor accounts can also be registered for local demonstration, but a real deployment must restrict doctor onboarding to verified administrators and check professional credentials before enabling clinical actions. For a controlled local demo only, after checking a test clinician's credentials, an administrator can mark the account verified with: `UPDATE doctor_profiles SET verification_status = 'VERIFIED' WHERE user_id = (SELECT id FROM users WHERE email = 'doctor@example.com');`. Never run this automatically for self-registered users.

## Voice-first demo walkthrough

1. Create a patient account and choose Kannada, Hindi, Telugu, Tamil, Malayalam, or English.
2. Open the large microphone control. Grant microphone permission.
3. Say a request such as “ನನಗೆ ತಲೆನೋವು ಇದೆ”, “Book a doctor”, “Find a nearby hospital”, or “show my reports”.
4. Review and correct the transcript before sending. This correction is important for medical safety.
5. NLPulse returns the detected intent and speaks its response in the selected language where the browser has a suitable voice.
6. Create a second account with the doctor role to demonstrate accepting appointment requests and drafting/finalizing clinician reports.

For devices/browsers without Web Speech API support, the transcript text field and text-to-speech fallback controls remain available. Production-quality multilingual voice should use a managed speech provider or vetted on-device models; do not assume browser support is uniform.

## Optional integrations

### Azure Speech

Set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` on the backend. The backend exchanges the subscription key for a short-lived speech token; the key itself is never sent to the browser. The frontend uses the Azure Speech SDK when configured and falls back to browser speech otherwise.

### Azure Translator

Set `AZURE_TRANSLATOR_KEY`, `AZURE_TRANSLATOR_REGION`, and optionally `AZURE_TRANSLATOR_ENDPOINT`. Translation is used only when configured; otherwise the voice intent endpoint returns a safe localized fallback for the supported phrase set. The standalone live-translation screen requires the configured translator.

### Google Places

Set `GOOGLE_MAPS_API_KEY` and enable Places API (New) in Google Cloud. Emergency nearby search returns an integration-not-configured response when the key is absent. Always keep emergency call options and the local emergency number visible; never block emergency access on AI or location success.

### Razorpay test mode

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Create orders using test credentials only. A report remains locked until the backend validates the gateway signature. Do not unlock reports based on a frontend success callback alone. Configure and validate webhooks before production.

### LLM

The MVP does not send medical content to an LLM by default. The current AI guidance endpoint uses curated safety-first responses and clarification prompts, not an LLM. Add a provider behind `backend/app/services/ai_service.py` only after defining consent, retention, redaction, evaluation, clinical safeguards, and a strict output schema. The LLM must not diagnose or prescribe.

## Environment variables

See `.env.example` for the complete list. Secrets belong only in backend environment variables. Never prefix server secrets with `NEXT_PUBLIC_`.

## Security notes before deployment

- Replace demo self-registration of doctor roles with an administrator-controlled credential-verification process.
- Configure HTTPS, secure cookies or hardened token storage, short token expiry, refresh-token rotation, rate limits, request size limits, CSRF protection where cookie auth is used, and security headers.
- Add Alembic migrations; do not rely on `create_all` for production schema changes.
- Encrypt sensitive fields and backups at rest; use managed secrets and key rotation.
- Enforce object-level authorization and tenant boundaries in every report/appointment query. Never trust IDs from the browser.
- Add immutable audit events for report views, edits, approvals, exports, and payment events.
- Require explicit consent before recording or saving audio/transcripts. Set retention/deletion rules.
- Verify Razorpay signatures and webhooks server-side and make payment processing idempotent.
- Obtain clinical/legal review for prescriptions, emergency routing, doctor verification, medical content, and applicable Indian DPDP / healthcare requirements.
- Do not claim that the browser demo is offline capable. For offline face-to-face translation, bundle and test on-device ASR/translation/TTS models and define a degraded-mode safety protocol.

## Testing

```bash
cd backend
pip install -r requirements.txt
pytest
```

Frontend type check/build:

```bash
cd frontend
npm install
npm run typecheck
npm run build
```

## Deployment outline

- **Frontend:** Vercel. Set `NEXT_PUBLIC_API_URL` to the public HTTPS FastAPI URL.
- **Backend:** Render, Railway, or a container platform. Set all backend secrets in its environment panel; bind Uvicorn to `$PORT`.
- **Database:** Managed PostgreSQL with SSL required. Set `DATABASE_URL` to the provider's private/internal connection URL where possible.
- Set `CORS_ORIGINS` to the exact deployed frontend origin(s), not `*` with credentials.
- Configure HTTPS, domain, logging, monitoring, backups, migrations, rate limiting, and provider webhooks before inviting real users.

See [`docs/API.md`](docs/API.md) and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
