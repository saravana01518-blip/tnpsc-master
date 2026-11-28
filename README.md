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

## Deploy the API to Render

The root [`render.yaml`](render.yaml) is a Render Blueprint for `server_py/`.

1. Create a MySQL 8 database with an external provider (Render does not offer
   managed MySQL). Load [`server_py/db/schema.sql`](server_py/db/schema.sql)
   once if you want its indexes and generated "one correct option" constraint;
   startup's `create_all()` only creates the base tables.
2. In Render, create a new **Blueprint** from this repository. Render reads
   `render.yaml` at the root and prompts for two values:
   - `DATABASE_URL` — use the SQLAlchemy form
     `mysql+pymysql://user:password@host:3306/tnpsc_master?charset=utf8mb4`.
   - `CORS_ORIGIN` — comma-separated browser origins, or leave empty to allow
     all origins without credentials.
3. Render generates `JWT_SECRET` and sets `SEED_DEMO_USERS=false`, so the
   well-known demo accounts are not created. Register your first account
   through `/api/auth/register` (or Run `python seed.py` locally with
   `SEED_DEMO_USERS=true` and point it at the same database).

Render runs `pip install -r requirements.txt` and
`uvicorn main:app --host 0.0.0.0 --port $PORT`, and checks `/health`, which
returns 503 if the database is unreachable. Do not use SQLite on Render: its
disk is ephemeral and the database would be lost on restart.

---

## Features

- **Bilingual Interface**: Full toggle between English (`EN`), Tamil (`TA`), or Bilingual (`Both`) with Tamil typography via Google Fonts.
- **Exam Syllabus Explorer**: Detailed breakdown of Subjects, Units, and Topics with live question bank metrics.
- **Quiz Engine**:
  - Practice mode with instant evaluation, explanations, and Samacheer memory tips.
  - Mock test mode with answer keys withheld until final paper submission.
- **Performance Analytics**: Real-time accuracy gauge, time taken, weak and strong topic diagnostics, and full review.
- **Dark & Light Modes**: High contrast, battery-efficient dark theme and clean light theme.