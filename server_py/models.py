import uuid
from datetime import datetime, date, timezone
from sqlalchemy import (
    Column,
    String,
    Integer,
    Boolean,
    Text,
    ForeignKey,
    DateTime,
    Date,
    Enum,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from database import Base


class Exam(Base):
    __tablename__ = "exams"

    id = Column(String(32), primary_key=True)
    num_label = Column(String(8), nullable=False)
    name_en = Column(String(120), nullable=False)
    name_ta = Column(String(160), nullable=False)
    order_index = Column(Integer, nullable=False, default=0)

    subjects = relationship("ExamSubject", back_populates="exam", cascade="all, delete-orphan")


class Subject(Base):
    __tablename__ = "subjects"

    id = Column(String(32), primary_key=True)
    name_en = Column(String(120), nullable=False)
    name_ta = Column(String(160), nullable=False)
    icon_path = Column(String(512), nullable=True)
    order_index = Column(Integer, nullable=False, default=0)

    topics = relationship("Topic", back_populates="subject", cascade="all, delete-orphan")
    exams = relationship("ExamSubject", back_populates="subject", cascade="all, delete-orphan")


class ExamSubject(Base):
    __tablename__ = "exam_subjects"

    id = Column(Integer, primary_key=True, autoincrement=True)
    exam_id = Column(String(32), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    subject_id = Column(String(32), ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)

    __table_args__ = (UniqueConstraint("exam_id", "subject_id", name="uq_exam_subject"),)

    exam = relationship("Exam", back_populates="subjects")
    subject = relationship("Subject", back_populates="exams")


class Topic(Base):
    __tablename__ = "topics"

    id = Column(Integer, primary_key=True, autoincrement=True)
    subject_id = Column(String(32), ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)
    name_en = Column(String(160), nullable=False)
    name_ta = Column(String(200), nullable=False)
    order_index = Column(Integer, nullable=False, default=0)

    __table_args__ = (UniqueConstraint("subject_id", "name_en", name="uq_topic_name"),)

    subject = relationship("Subject", back_populates="topics")
    questions = relationship("Question", back_populates="topic")


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="RESTRICT"), nullable=False)
    difficulty_level = Column(
        Enum("EASY", "MEDIUM", "HARD", name="difficulty_enum"),
        nullable=False,
        default="MEDIUM",
    )
    text_en = Column(Text, nullable=False)
    text_ta = Column(Text, nullable=False)
    explanation_en = Column(Text, nullable=True)
    explanation_ta = Column(Text, nullable=True)
    samacheer_ref = Column(String(120), nullable=True)
    memory_tip_en = Column(String(512), nullable=True)
    memory_tip_ta = Column(String(512), nullable=True)
    pyq_year = Column(Integer, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.now(timezone.utc))

    topic = relationship("Topic", back_populates="questions")
    options = relationship("Option", back_populates="question", cascade="all, delete-orphan", order_by="Option.order_index")


class Option(Base):
    __tablename__ = "options"

    id = Column(Integer, primary_key=True, autoincrement=True)
    question_id = Column(Integer, ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    text_en = Column(Text, nullable=False)
    text_ta = Column(Text, nullable=False)
    is_correct = Column(Boolean, nullable=False, default=False)
    order_index = Column(Integer, nullable=False, default=0)

    question = relationship("Question", back_populates="options")


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    full_name = Column(String(120), nullable=False)
    email = Column(String(190), unique=True, nullable=False)
    mobile = Column(String(20), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(Enum("learner", "admin", name="role_enum"), nullable=False, default="learner")
    target_exam_id = Column(String(32), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.now(timezone.utc))
    updated_at = Column(DateTime, nullable=False, default=datetime.now(timezone.utc), onupdate=datetime.now(timezone.utc))

    preferences = relationship("UserPreference", back_populates="user", uselist=False, cascade="all, delete-orphan")
    stats = relationship("UserStats", back_populates="user", uselist=False, cascade="all, delete-orphan")
    sessions = relationship("QuizSession", back_populates="user", cascade="all, delete-orphan")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    language_mode = Column(Enum("en", "ta", "both", name="lang_enum"), nullable=False, default="en")
    timer_default = Column(Boolean, nullable=False, default=True)
    default_question_count = Column(Integer, nullable=False, default=10)
    reveal_after_answer = Column(Boolean, nullable=False, default=True)
    dark_mode = Column(Boolean, nullable=False, default=False)
    updated_at = Column(DateTime, nullable=False, default=datetime.now(timezone.utc), onupdate=datetime.now(timezone.utc))

    user = relationship("User", back_populates="preferences")


class UserStats(Base):
    __tablename__ = "user_stats"

    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    streak_days = Column(Integer, nullable=False, default=0)
    last_active_date = Column(Date, nullable=True)
    total_quizzes = Column(Integer, nullable=False, default=0)
    total_questions = Column(Integer, nullable=False, default=0)
    total_correct = Column(Integer, nullable=False, default=0)
    total_time_spent_secs = Column(Integer, nullable=False, default=0)
    updated_at = Column(DateTime, nullable=False, default=datetime.now(timezone.utc), onupdate=datetime.now(timezone.utc))

    user = relationship("User", back_populates="stats")


class QuizSession(Base):
    __tablename__ = "quiz_sessions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    exam_id = Column(String(32), ForeignKey("exams.id", ondelete="RESTRICT"), nullable=False)
    subject_id = Column(String(32), ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="SET NULL"), nullable=True)
    quiz_type = Column(
        Enum("PRACTICE", "MOCK_TEST", "DAILY_CHALLENGE", "PYQ", "TOPIC_TEST", "REVISION", name="quiz_type_enum"),
        nullable=False,
        default="PRACTICE",
    )
    question_count = Column(Integer, nullable=False, default=0)
    time_taken_secs = Column(Integer, nullable=False, default=0)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("User", back_populates="sessions")
    answers = relationship("QuizAnswer", back_populates="session", cascade="all, delete-orphan", order_by="QuizAnswer.order_index")


class QuizAnswer(Base):
    __tablename__ = "quiz_answers"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(36), ForeignKey("quiz_sessions.id", ondelete="CASCADE"), nullable=False)
    question_id = Column(Integer, ForeignKey("questions.id", ondelete="RESTRICT"), nullable=False)
    selected_option_id = Column(Integer, ForeignKey("options.id", ondelete="SET NULL"), nullable=True)
    order_index = Column(Integer, nullable=False, default=0)
    is_correct = Column(Boolean, nullable=True)
    answered_at = Column(DateTime, nullable=True)

    __table_args__ = (UniqueConstraint("session_id", "question_id", name="uq_session_question"),)

    session = relationship("QuizSession", back_populates="answers")
    question = relationship("Question")
    selected_option = relationship("Option")
