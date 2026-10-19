import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base, SessionLocal
import models
from routers import auth, content, quiz, profile
from seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables exist and seed default content if empty
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        q_count = db.query(models.Question).count()
        if q_count == 0:
            seed_database(db)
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
origins = os.getenv("CORS_ORIGIN", "*").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins != ["*"] else ["*"],
    allow_credentials=True,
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
    return {"ok": True, "service": "TNPSC Master Python API", "database": "mysql"}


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
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
