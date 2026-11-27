from functools import lru_cache
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "NLPulse API"
    app_env: str = "development"
    api_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./nlpulse.db"
    jwt_secret_key: str = "dev-only-change-this-secret-before-deploying-123456"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 45
    cors_origins: str = "http://localhost:3000"
    azure_translator_key: str | None = None
    azure_translator_region: str | None = None
    azure_speech_key: str | None = None
    azure_speech_region: str | None = None
    azure_translator_endpoint: str = "https://api.cognitive.microsofttranslator.com"
    google_maps_api_key: str | None = None
    razorpay_key_id: str | None = None
    razorpay_key_secret: str | None = None
    razorpay_webhook_secret: str | None = None
    llm_api_key: str | None = None
    llm_model: str | None = None

    model_config = SettingsConfigDict(env_file="../.env", env_file_encoding="utf-8", extra="ignore")

    @model_validator(mode="after")
    def validate_security_settings(self):
        if self.jwt_algorithm != "HS256":
            raise ValueError("Only HS256 JWT signing is supported by this application")
        if self.app_env.lower() == "production" and (len(self.jwt_secret_key) < 32 or self.jwt_secret_key.startswith("dev-only")):
            raise ValueError("Set a cryptographically random JWT_SECRET_KEY of at least 32 characters in production")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

@lru_cache
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
