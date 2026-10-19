# Tech Stack Migration: React + Node + MongoDB ➔ Flutter + Python + MySQL

This document outlines the transition of the **TNPSC Master** platform to the new technology stack:

- **Frontend**: React + Vite + Capacitor ➔ **Flutter (Dart)**
- **API Backend**: Node.js + Express ➔ **Python (FastAPI)**
- **Database**: MongoDB (Mongoose) ➔ **MySQL 8.0 (SQLAlchemy)**

---

## 1. Stack Comparison

| Component | Previous Stack | New Stack | Rationale & Key Improvements |
| :--- | :--- | :--- | :--- |
| **Mobile App** | React + Capacitor + Vite | **Flutter 3.x (Dart)** | Truly native Android/iOS rendering, 60/120 FPS animations, smooth bilingual Tamil typography with Google Fonts, decoupled from WebViews. |
| **Backend API** | Node.js + Express | **Python (FastAPI)** | High performance async ASGI server, automatic interactive OpenAPI/Swagger docs (`/docs`), strong typing with Pydantic v2. |
| **Database** | MongoDB (Atlas/Mongoose) | **MySQL 8.0+** | Strict relational foreign keys, ACID transactions, native check constraints, stored generated columns for unique single-correct options, `utf8mb4_0900_ai_ci` collation for Tamil. |
| **ORM / Client**| Mongoose | **SQLAlchemy 2.0** | Declarative ORM models, connection pooling with health pings, SQLite fallback support for local testing. |

---

## 2. Database Layer (MySQL)

### Schema & Scripts Location:
- DDL Schema: [`server_py/db/schema.sql`](file:///b:/projects/tnpsc/tnpsc/server_py/db/schema.sql)
- Seed Data: [`server_py/db/seed.sql`](file:///b:/projects/tnpsc/tnpsc/server_py/db/seed.sql)
- Python Seeder: [`server_py/seed.py`](file:///b:/projects/tnpsc/tnpsc/server_py/seed.py)

### Tables:
1. **`exams`**: Primary exam definitions (Group 1, 2, 2A, 4, VAO).
2. **`subjects`**: Core subjects (General Tamil / English, General Studies, Aptitude, Agriculture).
3. **`exam_subjects`**: Many-to-many junction connecting exams and subjects.
4. **`topics`**: Granular syllabus topics under each subject.
5. **`questions`**: Active question bank with bilingual text (`text_en`, `text_ta`), difficulty levels, Samacheer references, and memory tips.
6. **`options`**: Question options with MySQL generated stored column (`correct_marker`) enforcing exactly one correct option per question.
7. **`users`**: Learner and administrator accounts with bcrypt password hashes and UUIDs.
8. **`user_preferences`**: Language preference (`en`, `ta`, `both`), timer defaults, dark mode, and question count.
9. **`user_stats`**: Day streak tracking, total quizzes, total questions, accuracy, and study time.
10. **`quiz_sessions`**: Attempt records tracking exam, subject, topic, quiz type, question count, and time taken.
11. **`quiz_answers`**: Pre-allocated attempt answers tracking selected options, correctness, and timestamps.

---

## 3. Python FastAPI Backend (`server_py/`)

### Directory Structure:
```
server_py/
├── database.py         # SQLAlchemy engine, session maker & connection pool
├── models.py           # Declarative ORM models matching MySQL schema
├── schemas.py          # Pydantic v2 request/response schemas
├── auth.py             # Native bcrypt (12 rounds) & JWT tokens
├── main.py             # FastAPI app, lifespan setup, and router mounts
├── seed.py             # Database seed script for exams, questions, users
├── test_api.py         # Comprehensive test suite (100% passing)
├── requirements.txt    # Python dependencies
└── routers/
    ├── auth.py         # /api/auth/register, /api/auth/login, /api/auth/me
    ├── content.py      # /api/exams, /api/subjects, /api/topics, /api/units
    ├── quiz.py         # /api/quiz/sessions, answers, submit, results
    └── profile.py      # /api/me/preferences, /api/me/stats, /api/me/target-exam
```

### Running the Python Backend:
```bash
cd server_py
# Activate virtual environment
.venv\Scripts\activate

# Run tests
pytest test_api.py -v

# Start development server on port 4000
python main.py
# Or with uvicorn:
uvicorn main:app --port 4000 --reload
```
Swagger UI will be accessible at: `http://localhost:4000/docs`

---

## 4. Flutter Mobile App (`flutter_app/`)

### Directory Structure:
```
flutter_app/
├── pubspec.yaml        # Flutter project configuration
├── README.md           # Instructions for running and building
└── lib/
    ├── main.dart       # App initialization and theme orchestration
    ├── theme/
    │   ├── app_colors.dart  # Tokens: Navy #1B3A72, Orange #F0912D, Green #1E9E62
    │   └── app_theme.dart   # Material 3 light and dark theme configurations
    ├── models/
    │   ├── user.dart        # User, preferences, learning statistics
    │   ├── content.dart     # ExamCard, SubjectCard, TopicCard, UnitCard
    │   └── quiz.dart        # Questions, Options, Feedback, Results
    ├── services/
    │   └── api_service.dart # HTTP client connecting to FastAPI backend
    ├── providers/
    │   └── app_state.dart   # Central reactive ChangeNotifier state
    ├── widgets/
    │   ├── bilingual_text.dart # English/Tamil/Bilingual typography
    │   └── option_tile.dart    # Quiz answer selection tile
    └── screens/
        ├── auth/               # LoginScreen & RegisterScreen
        ├── home/               # HomeScreen dashboard
        ├── syllabus/           # SubjectDetailScreen (Units & Topics)
        ├── quiz/               # QuizScreen & ResultScreen
        └── profile/            # ProfileScreen
```

### Running the Flutter App:
```bash
cd flutter_app
flutter pub get
flutter run
```
