import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
import models
import schemas
from auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_user,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def serialize_user(user: models.User) -> schemas.UserSchema:
    pref = user.preferences
    pref_schema = None
    if pref:
        pref_schema = schemas.PreferencesSchema(
            languageMode=pref.language_mode,
            timerDefault=pref.timer_default,
            defaultQuestionCount=pref.default_question_count,
            revealAfterAnswer=pref.reveal_after_answer,
            darkMode=pref.dark_mode,
        )

    stats = user.stats
    stats_schema = None
    if stats:
        accuracy = (
            round((stats.total_correct / stats.total_questions) * 100)
            if stats.total_questions > 0
            else 0
        )
        stats_schema = schemas.StatsSchema(
            streakDays=stats.streak_days,
            totalQuizzes=stats.total_quizzes,
            totalQuestions=stats.total_questions,
            totalCorrect=stats.total_correct,
            accuracyPct=accuracy,
            totalTimeSpentSecs=stats.total_time_spent_secs,
        )

    return schemas.UserSchema(
        id=user.id,
        fullName=user.full_name,
        email=user.email,
        mobile=user.mobile,
        role=user.role,
        targetExamId=user.target_exam_id,
        preferences=pref_schema,
        stats=stats_schema,
    )


@router.post("/register", response_model=schemas.AuthResponse, status_code=status.HTTP_201_CREATED)
def register(req: schemas.RegisterRequest, db: Session = Depends(get_db)):
    # Check duplicate email or mobile
    existing_email = db.query(models.User).filter(models.User.email == req.email.lower()).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    existing_mobile = db.query(models.User).filter(models.User.mobile == req.mobile).first()
    if existing_mobile:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this mobile number already exists",
        )

    user_id = str(uuid.uuid4())
    user = models.User(
        id=user_id,
        full_name=req.fullName,
        email=req.email.lower(),
        mobile=req.mobile,
        password_hash=get_password_hash(req.password),
        role="learner",
        target_exam_id=req.targetExamId or "g4",
    )
    db.add(user)

    # Initialize default preferences
    pref = models.UserPreference(
        user_id=user_id,
        language_mode="en",
        timer_default=True,
        default_question_count=10,
        reveal_after_answer=True,
        dark_mode=False,
    )
    db.add(pref)

    # Initialize stats
    stats = models.UserStats(
        user_id=user_id,
        streak_days=0,
        total_quizzes=0,
        total_questions=0,
        total_correct=0,
        total_time_spent_secs=0,
    )
    db.add(stats)

    db.commit()
    db.refresh(user)

    token = create_access_token(data={"sub": user.id})
    return schemas.AuthResponse(token=token, user=serialize_user(user))


@router.post("/login", response_model=schemas.AuthResponse)
def login(req: schemas.LoginRequest, db: Session = Depends(get_db)):
    identifier = req.identifier.strip().lower()
    user = (
        db.query(models.User)
        .filter((models.User.email == identifier) | (models.User.mobile == req.identifier.strip()))
        .first()
    )

    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    token = create_access_token(data={"sub": user.id})
    return schemas.AuthResponse(token=token, user=serialize_user(user))


@router.get("/me", response_model=schemas.UserSchema)
def get_me(current_user: models.User = Depends(get_current_user)):
    return serialize_user(current_user)
