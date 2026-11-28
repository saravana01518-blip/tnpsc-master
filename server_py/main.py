import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from database import engine, Base, SessionLocal
import models
from routers import auth, content, quiz, profile
from seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables exist and seed default content if empty.
    # Demo accounts with known passwords are opt-in (SEED_DEMO_USERS=true).
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        q_count = db.query(models.Question).count()
        if q_count == 0:
            demo_users = os.getenv("SEED_DEMO_USERS", "false").lower() in {"1", "true", "yes", "on"}
            seed_database(db, include_demo_users=demo_users)
    finally:
        db.close()
    yield


app = FastAPI(
    title="TNPSC Master API",
    description="Python FastAPI backend for TNPSC exam preparation platform with MySQL",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS configuration
origins = [origin.strip() for origin in os.getenv("CORS_ORIGIN", "").split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    # Browsers reject `*` together with credentials, so only send credentials
    # when explicit origins were configured. Native Flutter clients use bearer
    # tokens and are unaffected.
    allow_origins=origins or ["*"],
    allow_credentials=bool(origins) and origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(auth.router)
app.include_router(content.router)
app.include_router(quiz.router)
app.include_router(profile.router)


@app.get("/health", tags=["Health"])
def health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {
        "ok": True,
        "service": "TNPSC Master Python API",
        "database": engine.url.get_backend_name(),
    }


@app.get("/", tags=["Root"])
def root():
    return {
        "name": "TNPSC Master API",
        "version": "2.0.0",
        "documentation": "/docs",
        "status": "online",
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 4000))
    # Use `uvicorn main:app --reload` for local hot reload; never in production.
    uvicorn.run("main:app", host="0.0.0.0", port=port)
