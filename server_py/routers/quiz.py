import uuid
from datetime import datetime, date, timedelta, timezone
from typing import List, Optional, Dict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
import models
import schemas
from auth import get_current_user

router = APIRouter(prefix="/api/quiz", tags=["Quiz"])


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def shape_question(
    q: models.Question,
    with_answers: bool = True,
    selected_option_id: Optional[int] = None,
) -> schemas.QuestionSchema:
    opts = []
    for o in q.options:
        opts.append(
            schemas.OptionSchema(
                id=o.id,
                textEn=o.text_en,
                textTa=o.text_ta,
                ok=o.is_correct if with_answers else None,
                orderIndex=o.order_index,
            )
        )

    return schemas.QuestionSchema(
        id=q.id,
        topicId=q.topic_id,
        textEn=q.text_en,
        textTa=q.text_ta,
        difficultyLevel=q.difficulty_level,
        expEn=q.explanation_en if with_answers else None,
        expTa=q.explanation_ta if with_answers else None,
        samacheerRef=q.samacheer_ref if with_answers else None,
        tipEn=q.memory_tip_en if with_answers else None,
        tipTa=q.memory_tip_ta if with_answers else None,
        opts=opts,
        selectedOptionId=selected_option_id,
    )


@router.post("/sessions", response_model=schemas.StartQuizResponse, status_code=status.HTTP_201_CREATED)
def start_quiz(
    req: schemas.StartQuizRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    pref = db.query(models.UserPreference).filter(models.UserPreference.user_id == current_user.id).first()
    target_count = req.questionCount or (pref.default_question_count if pref else 10)
    target_count = max(1, min(200, target_count))

    # Query candidate questions with fallback hierarchy:
    # 1. Topic questions
    questions = []
    if req.topicId:
        questions = (
            db.query(models.Question)
            .filter(models.Question.topic_id == req.topicId, models.Question.is_active == True)
            .order_by(func.random())
            .limit(target_count)
            .all()
        )

    # 2. Subject fallback
    if len(questions) < target_count and req.subjectId:
        needed = target_count - len(questions)
        existing_ids = [q.id for q in questions]
        subject_qs = (
            db.query(models.Question)
            .join(models.Topic, models.Question.topic_id == models.Topic.id)
            .filter(
                models.Topic.subject_id == req.subjectId,
                models.Question.is_active == True,
                ~models.Question.id.in_(existing_ids) if existing_ids else True,
            )
            .order_by(func.random())
            .limit(needed)
            .all()
        )
        questions.extend(subject_qs)

    # 3. Whole exam bank fallback
    if len(questions) < target_count:
        needed = target_count - len(questions)
        existing_ids = [q.id for q in questions]
        exam_qs = (
            db.query(models.Question)
            .join(models.Topic, models.Question.topic_id == models.Topic.id)
            .join(models.ExamSubject, models.ExamSubject.subject_id == models.Topic.subject_id)
            .filter(
                models.ExamSubject.exam_id == req.examId,
                models.Question.is_active == True,
                ~models.Question.id.in_(existing_ids) if existing_ids else True,
            )
            .order_by(func.random())
            .limit(needed)
            .all()
        )
        questions.extend(exam_qs)

    # 4. Global active questions fallback
    if len(questions) < target_count:
        needed = target_count - len(questions)
        existing_ids = [q.id for q in questions]
        fallback_qs = (
            db.query(models.Question)
            .filter(
                models.Question.is_active == True,
                ~models.Question.id.in_(existing_ids) if existing_ids else True,
            )
            .order_by(func.random())
            .limit(needed)
            .all()
        )
        questions.extend(fallback_qs)

    if not questions:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No questions found for the selected criteria",
        )

    session_id = str(uuid.uuid4())
    session = models.QuizSession(
        id=session_id,
        user_id=current_user.id,
        exam_id=req.examId,
        subject_id=req.subjectId,
        topic_id=req.topicId,
        quiz_type=req.quizType,
        question_count=len(questions),
        created_at=utcnow(),
    )
    db.add(session)

    # Pre-write answers pool
    for idx, q in enumerate(questions):
        ans = models.QuizAnswer(
            session_id=session_id,
            question_id=q.id,
            selected_option_id=None,
            order_index=idx,
            is_correct=None,
        )
        db.add(ans)

    db.commit()
    db.refresh(session)

    is_mock = req.quizType == "MOCK_TEST"
    reveal = not is_mock and (pref.reveal_after_answer if pref else True)

    serialized_questions = [shape_question(q, with_answers=not is_mock) for q in questions]

    return schemas.StartQuizResponse(
        sessionId=session_id,
        examId=req.examId,
        quizType=req.quizType,
        reveal=reveal,
        questions=serialized_questions,
    )


@router.post(
    "/sessions/{session_id}/answers",
    response_model=schemas.AnswerResponse,
    response_model_exclude_none=True,
)
def record_answer(
    session_id: str,
    req: schemas.AnswerRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    session = (
        db.query(models.QuizSession)
        .filter(models.QuizSession.id == session_id, models.QuizSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    if session.completed_at:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot answer an already completed quiz attempt",
        )

    ans = (
        db.query(models.QuizAnswer)
        .filter(
            models.QuizAnswer.session_id == session_id,
            models.QuizAnswer.question_id == req.questionId,
        )
        .first()
    )
    if not ans:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not in this quiz session",
        )

    opt = (
        db.query(models.Option)
        .filter(models.Option.id == req.optionId, models.Option.question_id == req.questionId)
        .first()
    )
    if not opt:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Option does not belong to this question",
        )

    ans.selected_option_id = opt.id
    ans.is_correct = opt.is_correct
    ans.answered_at = utcnow()
    db.commit()

    if session.quiz_type == "MOCK_TEST":
        return schemas.AnswerResponse(recorded=True)

    correct_opt = (
        db.query(models.Option)
        .filter(models.Option.question_id == req.questionId, models.Option.is_correct == True)
        .first()
    )
    q = db.query(models.Question).filter(models.Question.id == req.questionId).first()

    return schemas.AnswerResponse(
        recorded=True,
        isCorrect=opt.is_correct,
        correctOptionId=correct_opt.id if correct_opt else None,
        expEn=q.explanation_en if q else None,
        expTa=q.explanation_ta if q else None,
        tipEn=q.memory_tip_en if q else None,
        tipTa=q.memory_tip_ta if q else None,
    )


def compute_result_payload(session: models.QuizSession, db: Session) -> schemas.QuizResultResponse:
    answers = (
        db.query(models.QuizAnswer)
        .filter(models.QuizAnswer.session_id == session.id)
        .order_by(models.QuizAnswer.order_index)
        .all()
    )

    total = len(answers)
    correct = sum(1 for a in answers if a.is_correct is True)
    wrong = sum(1 for a in answers if a.selected_option_id is not None and a.is_correct is False)
    skipped = sum(1 for a in answers if a.selected_option_id is None)
    accuracy = round((correct / total) * 100) if total > 0 else 0

    # Topic breakdown
    topic_map: Dict[int, Dict] = {}
    review = []
    for a in answers:
        q = a.question
        t = q.topic
        if t.id not in topic_map:
            topic_map[t.id] = {
                "id": t.id,
                "nameEn": t.name_en,
                "nameTa": t.name_ta,
                "total": 0,
                "correct": 0,
            }
        topic_map[t.id]["total"] += 1
        if a.is_correct:
            topic_map[t.id]["correct"] += 1

        review.append(shape_question(q, with_answers=True, selected_option_id=a.selected_option_id))

    topics = []
    strong = []
    weak = []
    for t_data in topic_map.values():
        t_acc = round((t_data["correct"] / t_data["total"]) * 100) if t_data["total"] > 0 else 0
        topics.append(
            schemas.TopicBreakdown(
                id=t_data["id"],
                nameEn=t_data["nameEn"],
                nameTa=t_data["nameTa"],
                total=t_data["total"],
                correct=t_data["correct"],
                accuracyPct=t_acc,
            )
        )
        if t_acc >= 70:
            strong.append(t_data["nameEn"])
        elif t_acc < 50:
            weak.append(t_data["nameEn"])

    return schemas.QuizResultResponse(
        sessionId=session.id,
        examId=session.exam_id,
        quizType=session.quiz_type,
        totalQuestions=total,
        correct=correct,
        wrong=wrong,
        skipped=skipped,
        accuracyPct=accuracy,
        timeTakenSecs=session.time_taken_secs,
        topics=topics,
        strong=strong,
        weak=weak,
        review=review,
    )


@router.post("/sessions/{session_id}/submit", response_model=schemas.QuizResultResponse)
def submit_quiz(
    session_id: str,
    req: schemas.SubmitQuizRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    session = (
        db.query(models.QuizSession)
        .filter(models.QuizSession.id == session_id, models.QuizSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    # If already completed, return existing idempotent result
    if session.completed_at:
        return compute_result_payload(session, db)

    session.completed_at = utcnow()
    session.time_taken_secs = req.timeTakenSecs

    answers = (
        db.query(models.QuizAnswer)
        .filter(models.QuizAnswer.session_id == session.id)
        .all()
    )
    correct_count = sum(1 for a in answers if a.is_correct is True)

    # Update User Stats directly
    stats = (
        db.query(models.UserStats)
        .filter(models.UserStats.user_id == current_user.id)
        .first()
    )
    if not stats:
        stats = models.UserStats(user_id=current_user.id)
        db.add(stats)

    stats.total_quizzes += 1
    stats.total_questions += len(answers)
    stats.total_correct += correct_count
    stats.total_time_spent_secs += req.timeTakenSecs

    today = date.today()
    if stats.last_active_date == today:
        pass
    elif stats.last_active_date == today - timedelta(days=1):
        stats.streak_days += 1
        stats.last_active_date = today
    else:
        stats.streak_days = 1
        stats.last_active_date = today

    db.commit()
    db.refresh(session)

    return compute_result_payload(session, db)


@router.get("/sessions/{session_id}/result", response_model=schemas.QuizResultResponse)
def get_quiz_result(
    session_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    session = (
        db.query(models.QuizSession)
        .filter(models.QuizSession.id == session_id, models.QuizSession.user_id == current_user.id)
        .first()
    )
    if not session or not session.completed_at:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Completed session result not found",
        )
    return compute_result_payload(session, db)


@router.get("/sessions")
def get_recent_sessions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    sessions = (
        db.query(models.QuizSession)
        .filter(models.QuizSession.user_id == current_user.id, models.QuizSession.completed_at != None)
        .order_by(models.QuizSession.completed_at.desc())
        .limit(10)
        .all()
    )
    result = []
    for s in sessions:
        res = compute_result_payload(s, db)
        result.append(
            {
                "id": s.id,
                "examId": s.exam_id,
                "quizType": s.quiz_type,
                "totalQuestions": res.totalQuestions,
                "correct": res.correct,
                "accuracyPct": res.accuracyPct,
                "timeTakenSecs": s.time_taken_secs,
                "completedAt": s.completed_at.isoformat() if s.completed_at else None,
            }
        )
    return result
