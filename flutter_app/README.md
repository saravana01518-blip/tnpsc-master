# TNPSC Master — Flutter Mobile App

Bilingual (English / Tamil) exam-prep application for TNPSC (Tamil Nadu Public Service Commission), ported from React / Capacitor to **Flutter** with Google Material 3 and modern design system tokens.

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Flutter 3.x / Dart 3.x |
| **Backend API** | Python (FastAPI) at `server_py/` |
| **Database** | MySQL 8.0+ via SQLAlchemy & PyMySQL |
| **State Management**| Provider (`AppState`) |
| **Styling** | Custom Material 3 theme (`AppColors`, `AppTheme`, Google Fonts Inter & Noto Sans Tamil) |
| **Persistence** | `shared_preferences` |

---

## Getting Started

### 1. Prerequisites
- [Flutter SDK](https://docs.flutter.dev/get-started/install) (3.16+ recommended)
- Android Studio / VS Code with Flutter extension
- Python FastAPI backend running at `server_py/` (port 4000)

### 2. Install Dependencies
```bash
cd flutter_app
flutter pub get
```

### 3. Run the App
```bash
# On Android emulator (automatically maps 10.0.2.2:4000 to localhost)
flutter run

# In Chrome / Web
flutter run -d chrome

# In Windows desktop
flutter run -d windows
```

---

## Features
- **Bilingual Interface**: Seamlessly toggles English, Tamil, or Both (`EN` / `TA` / `Both`) with authentic Tamil typography (`Noto Sans Tamil`).
- **Dashboard**: Live target exam selection (Group 1, 2, 2A, 4, VAO), question bank counter, streak tracker, and quick mock test launch.
- **Syllabus Explorer**: Visual cards for Subjects, Units, and Topics with question availability.
- **Interactive Quiz Engine**:
  - Countdown timer with per-question progress tracking.
  - Practice mode with instant feedback, explanations, and memory tips.
  - Mock test mode with answer key suppression until paper submission.
- **Comprehensive Review**: Score gauge, accuracy percentage, time taken, topic mastery (strong/weak), and question review.
- **Dark & Light Mode**: Curated high-contrast palettes following `DESIGN-SYSTEM.md`.
