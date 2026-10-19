from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
import models
import schemas
from auth import get_current_user

router = APIRouter(prefix="/api/me", tags=["Profile"])


@router.get("/stats", response_model=schemas.StatsSchema)
def get_user_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    stats = (
        db.query(models.UserStats)
        .filter(models.UserStats.user_id == current_user.id)
        .first()
    )
    if not stats:
        return schemas.StatsSchema()

    acc = (
        round((stats.total_correct / stats.total_questions) * 100)
        if stats.total_questions > 0
        else 0
    )
    return schemas.StatsSchema(
        streakDays=stats.streak_days,
        totalQuizzes=stats.total_quizzes,
        totalQuestions=stats.total_questions,
        totalCorrect=stats.total_correct,
        accuracyPct=acc,
        totalTimeSpentSecs=stats.total_time_spent_secs,
    )


@router.get("/preferences", response_model=schemas.PreferencesSchema)
def get_user_preferences(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    pref = (
        db.query(models.UserPreference)
        .filter(models.UserPreference.user_id == current_user.id)
        .first()
    )
    if not pref:
        return schemas.PreferencesSchema()

    return schemas.PreferencesSchema(
        languageMode=pref.language_mode,
        timerDefault=pref.timer_default,
        defaultQuestionCount=pref.default_question_count,
        revealAfterAnswer=pref.reveal_after_answer,
        darkMode=pref.dark_mode,
    )


@router.put("/preferences", response_model=schemas.PreferencesSchema)
def update_user_preferences(
    req: schemas.PreferencesSchema,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    pref = (
        db.query(models.UserPreference)
        .filter(models.UserPreference.user_id == current_user.id)
        .first()
    )
    if not pref:
        pref = models.UserPreference(user_id=current_user.id)
        db.add(pref)

    if req.languageMode in ["en", "ta", "both"]:
        pref.language_mode = req.languageMode
    pref.timer_default = req.timerDefault
    if 1 <= req.defaultQuestionCount <= 200:
        pref.default_question_count = req.defaultQuestionCount
    pref.reveal_after_answer = req.revealAfterAnswer
    pref.dark_mode = req.darkMode

    db.commit()
    db.refresh(pref)

    return schemas.PreferencesSchema(
        languageMode=pref.language_mode,
        timerDefault=pref.timer_default,
        defaultQuestionCount=pref.default_question_count,
        revealAfterAnswer=pref.reveal_after_answer,
        darkMode=pref.dark_mode,
    )


@router.put("/target-exam")
def update_target_exam(
    req: schemas.TargetExamRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    exam = db.query(models.Exam).filter(models.Exam.id == req.targetExamId).first()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exam not found")

    user = db.query(models.User).filter(models.User.id == current_user.id).first()
    user.target_exam_id = req.targetExamId
    db.commit()
    return {"ok": True, "targetExamId": req.targetExamId}
