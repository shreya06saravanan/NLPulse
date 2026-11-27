from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .database import Base, engine
from . import models  # noqa: F401 — ensure all models are registered
from .routers import auth, voice, doctors, appointments, reports, payments, feedback, emergency, recommendations, guidance, consents

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Convenient for local MVP only. Use Alembic migrations in production.
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(title=settings.app_name, version="1.0.0", description="Voice-first multilingual healthcare MVP", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "OPTIONS"],
                   allow_headers=["Authorization", "Content-Type"])

for router in [auth.router, voice.router, doctors.router, appointments.router, reports.router,
               payments.router, feedback.router, emergency.router, recommendations.router, guidance.router, consents.router]:
    app.include_router(router, prefix=settings.api_prefix)

@app.get("/health", tags=["Health"])
def health():
    return {"name": settings.app_name, "status": "ok", "environment": settings.app_env}
