import pytest
import os

# Use SQLite in-memory/file for standalone testing
os.environ["DATABASE_URL"] = "sqlite:///./test_tnpsc.db"

from fastapi.testclient import TestClient
from main import app
from database import engine, Base, SessionLocal
import models
from seed import seed_database

client = TestClient(app)


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_database(db)
    db.close()
    yield
    # Cleanup test db
    try:
        if os.path.exists("./test_tnpsc.db"):
            os.remove("./test_tnpsc.db")
    except Exception:
        pass


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["ok"] is True


def test_content_endpoints_as_guest():
    # Exams
    res = client.get("/api/exams")
    assert res.status_code == 200
    exams = res.json()
    assert len(exams) >= 5
    g4 = next((e for e in exams if e["id"] == "g4"), None)
    assert g4 is not None
    assert g4["nameTa"] == "டி.என்.பி.எஸ்.சி. குரூப் 4"

    # Subjects
    res = client.get("/api/exams/g4/subjects")
    assert res.status_code == 200
    subjects = res.json()
    assert len(subjects) >= 3

    # Topics
    res = client.get("/api/subjects/tamil/topics")
    assert res.status_code == 200
    topics = res.json()
    assert len(topics) >= 6

    # Units
    res = client.get("/api/subjects/tamil/units")
    assert res.status_code == 200
    units = res.json()
    assert len(units) >= 2


def test_auth_and_registration():
    # 1. Register new user
    reg_payload = {
        "fullName": "Kavitha Rajan",
        "email": "kavitha@example.com",
        "mobile": "9940123456",
        "password": "Password123",
        "targetExamId": "g4",
    }
    res = client.post("/api/auth/register", json=reg_payload)
    assert res.status_code == 201
    data = res.json()
    assert "token" in data
    assert data["user"]["fullName"] == "Kavitha Rajan"
    assert data["user"]["email"] == "kavitha@example.com"
    token = data["token"]

    # 2. Duplicate email rejection
    res_dup = client.post("/api/auth/register", json=reg_payload)
    assert res_dup.status_code == 409

    # 3. Login by email
    login_email = client.post(
        "/api/auth/login",
        json={"identifier": "kavitha@example.com", "password": "Password123"},
    )
    assert login_email.status_code == 200

    # 4. Login by mobile
    login_mob = client.post(
        "/api/auth/login",
        json={"identifier": "9940123456", "password": "Password123"},
    )
    assert login_mob.status_code == 200

    # 5. Bad password
    login_bad = client.post(
        "/api/auth/login",
        json={"identifier": "kavitha@example.com", "password": "WrongPassword"},
    )
    assert login_bad.status_code == 401

    # 6. /api/auth/me
    headers = {"Authorization": f"Bearer {token}"}
    me_res = client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "kavitha@example.com"


def test_practice_quiz_flow():
    # Login as learner
    login_res = client.post(
        "/api/auth/login",
        json={"identifier": "learner@tnpsc.local", "password": "Learner@1234"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Start practice quiz
    quiz_req = {
        "examId": "g4",
        "subjectId": "tamil",
        "topicId": 3,
        "quizType": "PRACTICE",
        "questionCount": 5,
    }
    start_res = client.post("/api/quiz/sessions", json=quiz_req, headers=headers)
    assert start_res.status_code == 201
    quiz_data = start_res.json()
    session_id = quiz_data["sessionId"]
    assert len(quiz_data["questions"]) > 0

    first_q = quiz_data["questions"][0]
    # Practice mode reveals options ok flag or explanations on answer
    assert first_q["opts"] is not None

    # Answer question correctly
    ans_res = client.post(
        f"/api/quiz/sessions/{session_id}/answers",
        json={"questionId": first_q["id"], "optionId": first_q["opts"][0]["id"]},
        headers=headers,
    )
    assert ans_res.status_code == 200
    ans_data = ans_res.json()
    assert ans_data["recorded"] is True
    assert "isCorrect" in ans_data
    assert "expEn" in ans_data

    # Submit quiz
    sub_res = client.post(
        f"/api/quiz/sessions/{session_id}/submit",
        json={"timeTakenSecs": 45},
        headers=headers,
    )
    assert sub_res.status_code == 200
    result = sub_res.json()
    assert result["sessionId"] == session_id
    assert "accuracyPct" in result
    assert "review" in result
    assert len(result["review"]) == len(quiz_data["questions"])

    # Verify attempt is closed: answering again returns 409
    late_ans = client.post(
        f"/api/quiz/sessions/{session_id}/answers",
        json={"questionId": first_q["id"], "optionId": first_q["opts"][0]["id"]},
        headers=headers,
    )
    assert late_ans.status_code == 409


def test_mock_quiz_answers_suppressed():
    # Login
    login_res = client.post(
        "/api/auth/login",
        json={"identifier": "learner@tnpsc.local", "password": "Learner@1234"},
    )
    token = login_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Start mock test
    mock_req = {
        "examId": "g4",
        "quizType": "MOCK_TEST",
        "questionCount": 5,
    }
    start_res = client.post("/api/quiz/sessions", json=mock_req, headers=headers)
    assert start_res.status_code == 201
    mock_data = start_res.json()
    session_id = mock_data["sessionId"]

    # Verify that mock test DOES NOT leak answers, explanations, or tips
    for q in mock_data["questions"]:
        assert q["expEn"] is None
        assert q["tipEn"] is None
        for o in q["opts"]:
            assert o["ok"] is None

    # Answer in mock test returns ONLY recorded: True
    first_q = mock_data["questions"][0]
    ans_res = client.post(
        f"/api/quiz/sessions/{session_id}/answers",
        json={"questionId": first_q["id"], "optionId": first_q["opts"][0]["id"]},
        headers=headers,
    )
    assert ans_res.status_code == 200
    ans_data = ans_res.json()
    assert ans_data == {"recorded": True}

    # When submitting mock test, review arrives with revealed answers!
    sub_res = client.post(
        f"/api/quiz/sessions/{session_id}/submit",
        json={"timeTakenSecs": 90},
        headers=headers,
    )
    assert sub_res.status_code == 200
    result = sub_res.json()
    for q in result["review"]:
        assert q["expEn"] is not None
        # At least one option has ok=True
        assert any(o["ok"] is True for o in q["opts"])


def test_user_preferences_and_stats():
    login_res = client.post(
        "/api/auth/login",
        json={"identifier": "learner@tnpsc.local", "password": "Learner@1234"},
    )
    token = login_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Get stats
    stats_res = client.get("/api/me/stats", headers=headers)
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["totalQuizzes"] >= 2

    # Get & Update preferences
    pref_res = client.get("/api/me/preferences", headers=headers)
    assert pref_res.status_code == 200

    update_pref = {
        "languageMode": "both",
        "timerDefault": False,
        "defaultQuestionCount": 20,
        "revealAfterAnswer": True,
        "darkMode": True,
    }
    put_res = client.put("/api/me/preferences", json=update_pref, headers=headers)
    assert put_res.status_code == 200
    updated = put_res.json()
    assert updated["languageMode"] == "both"
    assert updated["darkMode"] is True
    assert updated["defaultQuestionCount"] == 20
