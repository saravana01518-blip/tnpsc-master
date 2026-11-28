import os
import sys
from sqlalchemy.orm import Session
from database import engine, Base, SessionLocal
import models
from auth import get_password_hash

SEED_EXAMS = [
    {"id": "g1", "num_label": "I", "name_en": "TNPSC Group 1", "name_ta": "டி.என்.பி.எஸ்.சி. குரூப் 1", "order_index": 1},
    {"id": "g2", "num_label": "II", "name_en": "TNPSC Group 2", "name_ta": "டி.என்.பி.எஸ்.சி. குரூப் 2", "order_index": 2},
    {"id": "g2a", "num_label": "IIA", "name_en": "TNPSC Group 2A", "name_ta": "டி.என்.பி.எஸ்.சி. குரூப் 2A", "order_index": 3},
    {"id": "g4", "num_label": "IV", "name_en": "TNPSC Group 4", "name_ta": "டி.என்.பி.எஸ்.சி. குரூப் 4", "order_index": 4},
    {"id": "vao", "num_label": "V", "name_en": "VAO", "name_ta": "கிராம நிர்வாக அலுவலர்", "order_index": 5},
]

SEED_SUBJECTS = [
    {
        "id": "tamil",
        "name_en": "General Tamil / General English",
        "name_ta": "பொதுத்தமிழ் / பொது ஆங்கிலம்",
        "icon_path": "M4 5h16M4 12h10M4 19h7M17 12l4 7h-8Z",
        "order_index": 1,
    },
    {
        "id": "gs",
        "name_en": "General Studies",
        "name_ta": "பொது அறிவு",
        "icon_path": "M12 3 3 7.5 12 12l9-4.5L12 3ZM3 7.5V16l9 4.5 9-4.5V7.5",
        "order_index": 2,
    },
    {
        "id": "apt",
        "name_en": "Aptitude & Mental Ability",
        "name_ta": "திறனறிவு மற்றும் மனத்திறன்",
        "icon_path": "M5 4h14v16H5zM9 8h6M9 12h6M9 16h3",
        "order_index": 3,
    },
    {
        "id": "agriculture",
        "name_en": "Agriculture",
        "name_ta": "வேளாண்மை",
        "icon_path": "M12 21V11M12 11c0 0-4-1-5-5 4 0 5 3 5 5ZM12 11c0-2 1-5 5-5-1 4-5 5-5 5ZM4 21h16",
        "order_index": 4,
    },
]

SEED_TOPICS = [
    {"id": 1, "subject_id": "tamil", "name_en": "Grammar", "name_ta": "இலக்கணம்", "order_index": 1},
    {"id": 2, "subject_id": "tamil", "name_en": "Literature", "name_ta": "இலக்கியம்", "order_index": 2},
    {"id": 3, "subject_id": "tamil", "name_en": "Thirukkural", "name_ta": "திருக்குறள்", "order_index": 3},
    {"id": 4, "subject_id": "tamil", "name_en": "Sangam Literature", "name_ta": "சங்க இலக்கியம்", "order_index": 4},
    {"id": 5, "subject_id": "tamil", "name_en": "Tamil Scholars", "name_ta": "தமிழ் அறிஞர்கள்", "order_index": 5},
    {"id": 6, "subject_id": "tamil", "name_en": "Vocabulary", "name_ta": "சொல்வளம்", "order_index": 6},
    {"id": 7, "subject_id": "gs", "name_en": "History", "name_ta": "வரலாறு", "order_index": 1},
    {"id": 8, "subject_id": "gs", "name_en": "Tamil Nadu History & Culture", "name_ta": "தமிழ்நாடு வரலாறு மற்றும் பண்பாடு", "order_index": 2},
    {"id": 9, "subject_id": "gs", "name_en": "Indian Polity", "name_ta": "இந்திய அரசியல் அமைப்பு", "order_index": 3},
    {"id": 10, "subject_id": "gs", "name_en": "Indian Economy", "name_ta": "இந்திய பொருளாதாரம்", "order_index": 4},
    {"id": 11, "subject_id": "gs", "name_en": "Geography", "name_ta": "புவியியல்", "order_index": 5},
    {"id": 12, "subject_id": "gs", "name_en": "Science", "name_ta": "அறிவியல்", "order_index": 6},
    {"id": 13, "subject_id": "gs", "name_en": "Environment", "name_ta": "சுற்றுச்சூழல்", "order_index": 7},
    {"id": 14, "subject_id": "gs", "name_en": "Current Affairs", "name_ta": "நடப்பு நிகழ்வுகள்", "order_index": 8},
    {"id": 15, "subject_id": "apt", "name_en": "Number System", "name_ta": "எண் அமைப்பு", "order_index": 1},
    {"id": 16, "subject_id": "apt", "name_en": "Percentage", "name_ta": "சதவீதம்", "order_index": 2},
    {"id": 17, "subject_id": "apt", "name_en": "Ratio", "name_ta": "விகிதம்", "order_index": 3},
    {"id": 18, "subject_id": "apt", "name_en": "Profit and Loss", "name_ta": "லாபம் மற்றும் நட்டம்", "order_index": 4},
    {"id": 19, "subject_id": "apt", "name_en": "Time and Work", "name_ta": "காலம் மற்றும் வேலை", "order_index": 5},
    {"id": 20, "subject_id": "apt", "name_en": "Interest", "name_ta": "வட்டி", "order_index": 6},
    {"id": 21, "subject_id": "apt", "name_en": "Reasoning", "name_ta": "தருக்க அறிவு", "order_index": 7},
    {"id": 22, "subject_id": "apt", "name_en": "Data Interpretation", "name_ta": "தரவு விளக்கம்", "order_index": 8},
]

SEED_QUESTIONS = [
    {
        "id": 1,
        "topic_id": 3,
        "difficulty_level": "EASY",
        "text_en": "How many chapters does the Thirukkural contain in all?",
        "text_ta": "திருக்குறள் மொத்தம் எத்தனை அதிகாரங்களைக் கொண்டது?",
        "explanation_en": "The Thirukkural holds 1,330 couplets arranged ten to a chapter, giving 133 chapters across three books — Aram (38), Porul (70) and Kamam (25).",
        "explanation_ta": "திருக்குறளில் 1,330 குறட்பாக்கள் உள்ளன. ஒரு அதிகாரத்திற்குப் பத்து குறள் என்ற முறையில் 133 அதிகாரங்கள் — அறத்துப்பால் 38, பொருட்பால் 70, காமத்துப்பால் 25.",
        "samacheer_ref": "Std 7 Tamil · Unit 2",
        "memory_tip_en": "1330 ÷ 10 = 133. Books split 38 + 70 + 25.",
        "memory_tip_ta": "1330 ÷ 10 = 133. பால்கள் 38 + 70 + 25.",
        "options": [
            {"id": 1, "text_en": "100 chapters", "text_ta": "100 அதிகாரங்கள்", "is_correct": False, "order_index": 1},
            {"id": 2, "text_en": "108 chapters", "text_ta": "108 அதிகாரங்கள்", "is_correct": False, "order_index": 2},
            {"id": 3, "text_en": "133 chapters", "text_ta": "133 அதிகாரங்கள்", "is_correct": True, "order_index": 3},
            {"id": 4, "text_en": "140 chapters", "text_ta": "140 அதிகாரங்கள்", "is_correct": False, "order_index": 4},
        ],
    },
    {
        "id": 2,
        "topic_id": 9,
        "difficulty_level": "MEDIUM",
        "text_en": "Which Article guarantees the Right to Constitutional Remedies?",
        "text_ta": "அரசியலமைப்புத் தீர்வுக்கான உரிமையை உறுதி செய்யும் பிரிவு எது?",
        "explanation_en": "Article 32 lets a citizen move the Supreme Court directly to enforce Fundamental Rights, through writs such as habeas corpus and mandamus.",
        "explanation_ta": "பிரிவு 32, அடிப்படை உரிமைகளை நிலைநாட்ட உச்ச நீதிமன்றத்தை நேரடியாக அணுகும் உரிமையை — ஆள்கொணர்வு, ஆணைப்பணி போன்ற ஆணைகள் வழியாக — அளிக்கிறது.",
        "samacheer_ref": "Std 11 Political Science · Ch. 5",
        "memory_tip_en": "Ambedkar: 'heart and soul' -> 32. Article 226 is the High Court twin.",
        "memory_tip_ta": "அம்பேத்கர்: 'இதயமும் ஆன்மாவும்' -> 32. உயர் நீதிமன்றம் = 226.",
        "options": [
            {"id": 5, "text_en": "Article 19", "text_ta": "பிரிவு 19", "is_correct": False, "order_index": 1},
            {"id": 6, "text_en": "Article 21", "text_ta": "பிரிவு 21", "is_correct": False, "order_index": 2},
            {"id": 7, "text_en": "Article 32", "text_ta": "பிரிவு 32", "is_correct": True, "order_index": 3},
            {"id": 8, "text_en": "Article 44", "text_ta": "பிரிவு 44", "is_correct": False, "order_index": 4},
        ],
    },
    {
        "id": 3,
        "topic_id": 8,
        "difficulty_level": "MEDIUM",
        "text_en": "Which Chera port does Sangam literature describe as the pepper emporium of the Romans?",
        "text_ta": "ரோமானியரின் மிளகு வணிகத் துறைமுகமாகச் சங்க இலக்கியம் குறிப்பிடும் சேர நாட்டுத் துறைமுகம் எது?",
        "explanation_en": "Musiri, on the Periyar, was the chief Chera port. Korkai was the Pandya pearl port and Puhar the Chola capital port; Tondi was a lesser Chera harbour.",
        "explanation_ta": "பெரியாற்றின் கரையில் அமைந்த முசிறி சேரரின் முதன்மைத் துறைமுகம். கொற்கை பாண்டியரின் முத்துத் துறைமுகம்; பூம்புகார் சோழரின் துறைமுகம்.",
        "samacheer_ref": "Std 6 Social Science · Ch. 8",
        "memory_tip_en": "Chera = Musiri, Pandya = Korkai, Chola = Puhar.",
        "memory_tip_ta": "சேரர் = முசிறி, பாண்டியர் = கொற்கை, சோழர் = பூம்புகார்.",
        "options": [
            {"id": 9, "text_en": "Korkai", "text_ta": "கொற்கை", "is_correct": False, "order_index": 1},
            {"id": 10, "text_en": "Musiri (Muziris)", "text_ta": "முசிறி", "is_correct": True, "order_index": 2},
            {"id": 11, "text_en": "Puhar", "text_ta": "பூம்புகார்", "is_correct": False, "order_index": 3},
            {"id": 12, "text_en": "Tondi", "text_ta": "தொண்டி", "is_correct": False, "order_index": 4},
        ],
    },
    {
        "id": 4,
        "topic_id": 7,
        "difficulty_level": "MEDIUM",
        "text_en": "Who founded the South Indian Liberal Federation (Justice Party) in 1916?",
        "text_ta": "1916 இல் தென்னிந்திய நல உரிமைக் கழகத்தை (நீதிக் கட்சி) நிறுவியவர் யார்?",
        "explanation_en": "Dr. T. M. Nair founded the Federation with P. Theagaraya Chetty; its paper, Justice, gave the party its popular name. Annadurai founded the DMK in 1949.",
        "explanation_ta": "டாக்டர் டி. எம். நாயர், பி. தியாகராய செட்டியுடன் இணைந்து இக்கழகத்தை நிறுவினார். 'ஜஸ்டிஸ்' இதழ் காரணமாக நீதிக் கட்சி எனப் பெயர் பெற்றது.",
        "samacheer_ref": "Std 12 History · Ch. 9",
        "memory_tip_en": "1916 = Nair + Theagaraya; 1949 = Anna + DMK.",
        "memory_tip_ta": "1916 = நாயர் + தியாகராயர்; 1949 = அண்ணா + திமுக.",
        "options": [
            {"id": 13, "text_en": "C. N. Annadurai", "text_ta": "சி. என். அண்ணாதுரை", "is_correct": False, "order_index": 1},
            {"id": 14, "text_en": "Dr. T. M. Nair", "text_ta": "டாக்டர் டி. எம். நாயர்", "is_correct": True, "order_index": 2},
            {"id": 15, "text_en": "V. O. Chidambaram Pillai", "text_ta": "வ. உ. சிதம்பரம் பிள்ளை", "is_correct": False, "order_index": 3},
            {"id": 16, "text_en": "Subramania Bharati", "text_ta": "சுப்பிரமணிய பாரதி", "is_correct": False, "order_index": 4},
        ],
    },
    {
        "id": 5,
        "topic_id": 11,
        "difficulty_level": "EASY",
        "text_en": "Which river is known as the Ganga of the South?",
        "text_ta": "தென்னாட்டுக் கங்கை என அழைக்கப்படும் ஆறு எது?",
        "explanation_en": "The Kaveri rises at Talakaveri in Kodagu and is held sacred along its course, sustaining the Thanjavur delta — hence the epithet.",
        "explanation_ta": "குடகு மலையின் தலைக்காவேரியில் தோன்றும் காவிரி, தஞ்சை டெல்டாவைக் காப்பதுடன் புனித நதியாகவும் கருதப்படுகிறது.",
        "samacheer_ref": "Std 10 Geography · Ch. 2",
        "memory_tip_en": "Talakaveri -> Poompuhar; delta = Thanjavur rice belt.",
        "memory_tip_ta": "தலைக்காவேரி -> பூம்புகார்; டெல்டா = தஞ்சை நெற்களஞ்சியம்.",
        "options": [
            {"id": 17, "text_en": "Vaigai", "text_ta": "வைகை", "is_correct": False, "order_index": 1},
            {"id": 18, "text_en": "Kaveri", "text_ta": "காவிரி", "is_correct": True, "order_index": 2},
            {"id": 19, "text_en": "Thamirabarani", "text_ta": "தாமிரபரணி", "is_correct": False, "order_index": 3},
            {"id": 20, "text_en": "Palar", "text_ta": "பாலாறு", "is_correct": False, "order_index": 4},
        ],
    },
    {
        "id": 6,
        "topic_id": 9,
        "difficulty_level": "EASY",
        "text_en": "Who was the first President of India?",
        "text_ta": "இந்தியாவின் முதல் குடியரசுத் தலைவர் யார்?",
        "explanation_en": "Dr. Rajendra Prasad held office from 1950 to 1962 — the only President to serve two full terms. Dr. Radhakrishnan was his Vice-President and successor.",
        "explanation_ta": "டாக்டர் ராஜேந்திர பிரசாத் 1950 முதல் 1962 வரை பதவியில் இருந்தார்; இரண்டு முழுப் பதவிக்காலம் நிறைவு செய்த ஒரே குடியரசுத் தலைவர் இவரே.",
        "samacheer_ref": "Std 11 Political Science · Ch. 7",
        "memory_tip_en": "Prasad 1950-62 (two terms) -> Radhakrishnan 1962.",
        "memory_tip_ta": "பிரசாத் 1950-62 (இரு பதவிக்காலம்) -> ராதாகிருஷ்ணன் 1962.",
        "options": [
            {"id": 21, "text_en": "Dr. B. R. Ambedkar", "text_ta": "டாக்டர் பி. ஆர். அம்பேத்கர்", "is_correct": False, "order_index": 1},
            {"id": 22, "text_en": "Dr. Rajendra Prasad", "text_ta": "டாக்டர் ராஜேந்திர பிரசாத்", "is_correct": True, "order_index": 2},
            {"id": 23, "text_en": "Dr. S. Radhakrishnan", "text_ta": "டாக்டர் எஸ். ராதாகிருஷ்ணன்", "is_correct": False, "order_index": 3},
            {"id": 24, "text_en": "Jawaharlal Nehru", "text_ta": "ஜவஹர்லால் நேரு", "is_correct": False, "order_index": 4},
        ],
    },
]


def seed_database(db: Session, include_demo_users: bool = True):
    # Ensure tables exist
    Base.metadata.create_all(bind=engine)

    # 1. Exams
    for ex in SEED_EXAMS:
        existing = db.query(models.Exam).filter(models.Exam.id == ex["id"]).first()
        if not existing:
            db.add(models.Exam(**ex))
    db.commit()

    # 2. Subjects
    for s in SEED_SUBJECTS:
        existing = db.query(models.Subject).filter(models.Subject.id == s["id"]).first()
        if not existing:
            db.add(models.Subject(**s))
    db.commit()

    # 3. Exam-Subjects (all exams cover all subjects)
    for ex in SEED_EXAMS:
        for s in SEED_SUBJECTS:
            existing = (
                db.query(models.ExamSubject)
                .filter(models.ExamSubject.exam_id == ex["id"], models.ExamSubject.subject_id == s["id"])
                .first()
            )
            if not existing:
                db.add(models.ExamSubject(exam_id=ex["id"], subject_id=s["id"]))
    db.commit()

    # 4. Topics
    for t in SEED_TOPICS:
        existing = db.query(models.Topic).filter(models.Topic.id == t["id"]).first()
        if not existing:
            db.add(models.Topic(**t))
    db.commit()

    # 5. Questions & Options
    for q_data in SEED_QUESTIONS:
        opts_data = q_data["options"]
        q_kwargs = {k: v for k, v in q_data.items() if k != "options"}
        existing_q = db.query(models.Question).filter(models.Question.id == q_data["id"]).first()
        if not existing_q:
            q = models.Question(**q_kwargs)
            db.add(q)
            db.flush()
            for opt in opts_data:
                db.add(models.Option(question_id=q.id, **opt))
    db.commit()

    # 6. Demo users are opt-in. Production deploys must not ship known passwords.
    if include_demo_users:
        _seed_demo_users(db)

    print("Database seeding completed successfully.")


def _seed_demo_users(db: Session) -> None:
    """Create the well-known local admin/learner accounts (development only)."""
    admin_user = db.query(models.User).filter(models.User.email == "admin@tnpsc.local").first()
    if not admin_user:
        admin_id = "admin-demo-id"
        admin = models.User(
            id=admin_id,
            full_name="TNPSC Administrator",
            email="admin@tnpsc.local",
            mobile="9876543210",
            password_hash=get_password_hash("Admin@1234"),
            role="admin",
            target_exam_id="g4",
        )
        db.add(admin)
        db.add(models.UserPreference(user_id=admin_id, language_mode="both"))
        db.add(models.UserStats(user_id=admin_id))
        db.commit()

    learner_user = db.query(models.User).filter(models.User.email == "learner@tnpsc.local").first()
    if not learner_user:
        learner_id = "learner-demo-id"
        learner = models.User(
            id=learner_id,
            full_name="Aspirant Learner",
            email="learner@tnpsc.local",
            mobile="9876543211",
            password_hash=get_password_hash("Learner@1234"),
            role="learner",
            target_exam_id="g4",
        )
        db.add(learner)
        db.add(models.UserPreference(user_id=learner_id, language_mode="en"))
        db.add(models.UserStats(user_id=learner_id))
        db.commit()


if __name__ == "__main__":
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
