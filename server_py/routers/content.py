from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
import models
import schemas
from auth import get_current_user_optional

router = APIRouter(prefix="/api", tags=["Content"])


@router.get("/exams", response_model=List[schemas.ExamCard])
def get_exams(
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_current_user_optional),
):
    exams = db.query(models.Exam).order_by(models.Exam.order_index).all()
    result = []

    for exam in exams:
        # Count subjects linked to exam
        subjects_count = (
            db.query(models.ExamSubject).filter(models.ExamSubject.exam_id == exam.id).count()
        )

        # Count total active questions
        # All questions in topics of subjects in this exam
        total_questions = (
            db.query(func.count(models.Question.id))
            .join(models.Topic, models.Question.topic_id == models.Topic.id)
            .join(
                models.ExamSubject,
                models.ExamSubject.subject_id == models.Topic.subject_id,
            )
            .filter(models.ExamSubject.exam_id == exam.id, models.Question.is_active == True)
            .scalar()
            or 0
        )

        attempts_count = 0
        accuracy_pct = 0
        if current_user:
            sessions = (
                db.query(models.QuizSession)
                .filter(
                    models.QuizSession.user_id == current_user.id,
                    models.QuizSession.exam_id == exam.id,
                    models.QuizSession.completed_at != None,
                )
                .all()
            )
            attempts_count = len(sessions)
            if attempts_count > 0:
                total_ans = (
                    db.query(models.QuizAnswer)
                    .join(models.QuizSession, models.QuizAnswer.session_id == models.QuizSession.id)
                    .filter(
                        models.QuizSession.user_id == current_user.id,
                        models.QuizSession.exam_id == exam.id,
                        models.QuizAnswer.selected_option_id != None,
                    )
                    .all()
                )
                correct_ans = sum(1 for a in total_ans if a.is_correct)
                accuracy_pct = (
                    round((correct_ans / len(total_ans)) * 100) if total_ans else 0
                )

        result.append(
            schemas.ExamCard(
                id=exam.id,
                num=exam.num_label,
                nameEn=exam.name_en,
                nameTa=exam.name_ta,
                orderIndex=exam.order_index,
                subjectsCount=subjects_count,
                totalQuestions=total_questions,
                attemptsCount=attempts_count,
                accuracyPct=accuracy_pct,
            )
        )

    return result


@router.get("/exams/{exam_id}/subjects", response_model=List[schemas.SubjectCard])
def get_exam_subjects(
    exam_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_current_user_optional),
):
    exam = db.query(models.Exam).filter(models.Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exam not found")

    subjects = (
        db.query(models.Subject)
        .join(models.ExamSubject, models.ExamSubject.subject_id == models.Subject.id)
        .filter(models.ExamSubject.exam_id == exam_id)
        .order_by(models.Subject.order_index)
        .all()
    )

    result = []
    for s in subjects:
        topics_count = db.query(models.Topic).filter(models.Topic.subject_id == s.id).count()
        question_count = (
            db.query(func.count(models.Question.id))
            .join(models.Topic, models.Question.topic_id == models.Topic.id)
            .filter(models.Topic.subject_id == s.id, models.Question.is_active == True)
            .scalar()
            or 0
        )

        accuracy_pct = 0
        if current_user:
            answers = (
                db.query(models.QuizAnswer)
                .join(models.QuizSession, models.QuizAnswer.session_id == models.QuizSession.id)
                .filter(
                    models.QuizSession.user_id == current_user.id,
                    models.QuizSession.subject_id == s.id,
                    models.QuizAnswer.selected_option_id != None,
                )
                .all()
            )
            if answers:
                correct = sum(1 for a in answers if a.is_correct)
                accuracy_pct = round((correct / len(answers)) * 100)

        result.append(
            schemas.SubjectCard(
                id=s.id,
                nameEn=s.name_en,
                nameTa=s.name_ta,
                iconPath=s.icon_path,
                orderIndex=s.order_index,
                topicsCount=topics_count,
                questionCount=question_count,
                accuracyPct=accuracy_pct,
            )
        )

    return result


@router.get("/subjects/{subject_id}/topics", response_model=List[schemas.TopicCard])
def get_subject_topics(
    subject_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_current_user_optional),
):
    topics = (
        db.query(models.Topic)
        .filter(models.Topic.subject_id == subject_id)
        .order_by(models.Topic.order_index)
        .all()
    )

    result = []
    for t in topics:
        q_count = (
            db.query(func.count(models.Question.id))
            .filter(models.Question.topic_id == t.id, models.Question.is_active == True)
            .scalar()
            or 0
        )
        accuracy_pct = 0
        if current_user:
            answers = (
                db.query(models.QuizAnswer)
                .join(models.QuizSession, models.QuizAnswer.session_id == models.QuizSession.id)
                .filter(
                    models.QuizSession.user_id == current_user.id,
                    models.QuizSession.topic_id == t.id,
                    models.QuizAnswer.selected_option_id != None,
                )
                .all()
            )
            if answers:
                correct = sum(1 for a in answers if a.is_correct)
                accuracy_pct = round((correct / len(answers)) * 100)

        result.append(
            schemas.TopicCard(
                id=t.id,
                subjectId=t.subject_id,
                nameEn=t.name_en,
                nameTa=t.name_ta,
                orderIndex=t.order_index,
                questionCount=q_count,
                accuracyPct=accuracy_pct,
            )
        )
    return result


@router.get("/subjects/{subject_id}/units", response_model=List[schemas.UnitCard])
def get_subject_units(
    subject_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_current_user_optional),
):
    topics_cards = get_subject_topics(subject_id, db, current_user)
    # Group topics 3 to a unit as defined in the TNPSC prototype
    units = []
    chunk_size = 3
    for i in range(0, len(topics_cards), chunk_size):
        chunk = topics_cards[i : i + chunk_size]
        unit_idx = (i // chunk_size) + 1
        units.append(
            schemas.UnitCard(
                id=unit_idx,
                nameEn=f"Unit {unit_idx}",
                nameTa=f"அலகு {unit_idx}",
                topics=chunk,
            )
        )
    return units
