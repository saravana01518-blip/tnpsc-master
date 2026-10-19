# TNPSC Master — Exam Preparation Platform

A bilingual (English / Tamil) exam-preparation mobile app and API for the Tamil Nadu Public Service Commission (TNPSC) examinations (Group 1, Group 2, Group 2A, Group 4, and VAO).

## Tech Stack

- **Mobile Application**: [Flutter](https://flutter.dev) (Dart) with Material 3 and custom TNPSC Design System.
- **Backend API**: [Python FastAPI](https://fastapi.tiangolo.com) with asynchronous endpoints, JWT authentication, and automatic OpenAPI documentation.
- **Database**: [MySQL 8.0+](https://www.mysql.com) with `utf8mb4` encoding for Tamil script, strict relational constraints, and SQLAlchemy 2.0 ORM.

For details on the migration from React/Node/MongoDB, see [MIGRATION.md](file:///b:/projects/tnpsc/tnpsc/MIGRATION.md).

---

## Repository Structure

```
tnpsc/
├── flutter_app/     # Flutter mobile application
├── server_py/       # Python FastAPI backend + MySQL models & seeders
├── server/          # (Legacy) Node.js + Express + MongoDB backend
├── app/             # (Legacy) React + Capacitor frontend
├── DESIGN-SYSTEM.md # Design tokens, colors, and typography rules
└── MIGRATION.md     # Full architectural migration guide
```

---

## Quick Start

### 1. Backend (Python + MySQL)

```bash
cd server_py

# 1. Activate Python virtual environment
.venv\Scripts\activate

# 2. Configure environment (optional, defaults to local MySQL or SQLite)
copy .env.example .env

# 3. Run automated tests (100% passing)
pytest test_api.py -v

# 4. Start the API server on port 4000
python main.py
```

The interactive API documentation is accessible at:
- **Swagger UI**: [http://localhost:4000/docs](http://localhost:4000/docs)
- **Health Check**: [http://localhost:4000/health](http://localhost:4000/health)

---

### 2. Mobile App (Flutter)

```bash
cd flutter_app

# 1. Install Flutter dependencies
flutter pub get

# 2. Run the application
flutter run
```

---

## Features

- **Bilingual Interface**: Full toggle between English (`EN`), Tamil (`TA`), or Bilingual (`Both`) with Tamil typography via Google Fonts.
- **Exam Syllabus Explorer**: Detailed breakdown of Subjects, Units, and Topics with live question bank metrics.
- **Quiz Engine**:
  - Practice mode with instant evaluation, explanations, and Samacheer memory tips.
  - Mock test mode with answer keys withheld until final paper submission.
- **Performance Analytics**: Real-time accuracy gauge, time taken, weak and strong topic diagnostics, and full review.
- **Dark & Light Modes**: High contrast, battery-efficient dark theme and clean light theme.