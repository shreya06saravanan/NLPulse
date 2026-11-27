# Deployment guide

## Frontend — Vercel

1. Import the repository into Vercel and set the project root to `frontend`.
2. Framework preset: Next.js.
3. Set `NEXT_PUBLIC_API_URL=https://<your-api-domain>/api/v1`.
4. Deploy. Configure the exact Vercel domain in backend `CORS_ORIGINS`.
5. Use a custom domain and HTTPS for microphone access.

## Backend — Render (or another container/Python host)

1. Create a Python web service with root directory `backend`.
2. Build command: `pip install -r requirements.txt`.
3. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
4. Set environment variables from `.env.example`; do not commit real secrets.
5. Set `DATABASE_URL` to managed PostgreSQL, require SSL, and restrict database network access.
6. Set `CORS_ORIGINS` to the exact production frontend origin(s), comma-separated.
7. Set `JWT_SECRET_KEY` to a cryptographically random secret (32+ bytes) and rotate it through a managed secret store.

## PostgreSQL

Use a managed database with automatic backups, encryption at rest, private networking and point-in-time recovery. Run `database/schema.sql` only for an empty database; the app's development startup also creates tables automatically. For production, add Alembic migrations and apply them in a controlled release step.

## External services

- Azure Speech: create a Speech resource; set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` on the backend. The browser receives only a short-lived speech token.
- Azure Translator: create a Translator resource; set key, region and endpoint on the backend only.
- Google Places: enable Places API (New), restrict the key by API and server IP, and set `GOOGLE_MAPS_API_KEY` on backend.
- Razorpay: use test keys until end-to-end verification is complete; configure webhooks with signature verification and test duplicate/replayed events.
- WebRTC: add a signalling service and authenticated short-lived room tokens. Do not embed long-lived provider secrets in the browser.

## Production readiness checklist

- [ ] Clinical safety / medical content review and emergency routing review
- [ ] Doctor identity and qualification verification workflow
- [ ] Consent capture for audio/transcript processing and retention
- [ ] At-rest encryption for sensitive fields and encrypted backups
- [ ] Audit log coverage for access/export/approval/payment events
- [ ] Alembic migrations, backup restore drills and rollback strategy
- [ ] Rate limiting, bot protection, security headers and request-size limits
- [ ] Refresh tokens / secure session handling and account recovery
- [ ] Payment webhooks, idempotency and reconciliation
- [ ] Observability, error tracking and incident response process
- [ ] Accessibility, regional-language and poor-network testing
- [ ] Privacy/legal review for Indian DPDP and applicable healthcare rules
- [ ] Penetration test and role/object-level authorization test suite

## Important MVP limitations

The current code supports optional Azure Speech ASR/TTS with browser-native speech fallback and optional cloud text translation. It does not yet include reliable offline ASR/MT/TTS, two-speaker streaming translation, WebRTC room creation, notification delivery, or an external LLM assistant. Do not represent those as production-ready until implemented and tested.
