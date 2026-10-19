from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field, EmailStr, ConfigDict


# Auth Schemas
class RegisterRequest(BaseModel):
    fullName: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    mobile: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=6)
    targetExamId: Optional[str] = None


class LoginRequest(BaseModel):
    identifier: str  # email or mobile
    password: str


class PreferencesSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    languageMode: str = "en"
    timerDefault: bool = True
    defaultQuestionCount: int = 10
    revealAfterAnswer: bool = True
    darkMode: bool = False


class StatsSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    streakDays: int = 0
    totalQuizzes: int = 0
    totalQuestions: int = 0
    totalCorrect: int = 0
    accuracyPct: int = 0
    totalTimeSpentSecs: int = 0


class UserSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    fullName: str
    email: str
    mobile: str
    role: str
    targetExamId: Optional[str] = None
    preferences: Optional[PreferencesSchema] = None
    stats: Optional[StatsSchema] = None


class AuthResponse(BaseModel):
    token: str
    user: UserSchema


# Content Schemas
class ExamCard(BaseModel):
    id: str
    num: str
    nameEn: str
    nameTa: str
    orderIndex: int = 0
    subjectsCount: int = 0
    totalQuestions: int = 0
    attemptsCount: int = 0
    accuracyPct: int = 0


class SubjectCard(BaseModel):
    id: str
    nameEn: str
    nameTa: str
    iconPath: Optional[str] = None
    orderIndex: int = 0
    topicsCount: int = 0
    questionCount: int = 0
    accuracyPct: int = 0


class TopicCard(BaseModel):
    id: int
    subjectId: str
    nameEn: str
    nameTa: str
    orderIndex: int = 0
    questionCount: int = 0
    accuracyPct: int = 0


class UnitCard(BaseModel):
    id: int
    nameEn: str
    nameTa: str
    topics: List[TopicCard]


# Quiz Schemas
class OptionSchema(BaseModel):
    id: int
    textEn: str
    textTa: str
    ok: Optional[bool] = None
    orderIndex: int = 0


class QuestionSchema(BaseModel):
    id: int
    topicId: int
    textEn: str
    textTa: str
    difficultyLevel: Optional[str] = "MEDIUM"
    expEn: Optional[str] = None
    expTa: Optional[str] = None
    samacheerRef: Optional[str] = None
    tipEn: Optional[str] = None
    tipTa: Optional[str] = None
    opts: List[OptionSchema]
    selectedOptionId: Optional[int] = None


class StartQuizRequest(BaseModel):
    examId: str
    subjectId: Optional[str] = None
    topicId: Optional[int] = None
    quizType: str = "PRACTICE"  # PRACTICE, MOCK_TEST, DAILY_CHALLENGE, PYQ, TOPIC_TEST, REVISION
    questionCount: Optional[int] = None


class StartQuizResponse(BaseModel):
    sessionId: str
    examId: str
    quizType: str
    reveal: bool
    questions: List[QuestionSchema]


class AnswerRequest(BaseModel):
    questionId: int
    optionId: int


class AnswerResponse(BaseModel):
    recorded: bool
    isCorrect: Optional[bool] = None
    correctOptionId: Optional[int] = None
    expEn: Optional[str] = None
    expTa: Optional[str] = None
    tipEn: Optional[str] = None
    tipTa: Optional[str] = None


class SubmitQuizRequest(BaseModel):
    timeTakenSecs: int = 0


class TopicBreakdown(BaseModel):
    id: int
    nameEn: str
    nameTa: str
    total: int
    correct: int
    accuracyPct: int


class QuizResultResponse(BaseModel):
    sessionId: str
    examId: str
    quizType: str
    totalQuestions: int
    correct: int
    wrong: int
    skipped: int
    accuracyPct: int
    timeTakenSecs: int
    topics: List[TopicBreakdown]
    strong: List[str]
    weak: List[str]
    review: List[QuestionSchema]


class TargetExamRequest(BaseModel):
    targetExamId: str
