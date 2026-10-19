-- ============================================================================
-- TNPSC Master — Seed Data for MySQL
-- Contains Exams, Subjects, Exam-Subject relations, Topics, Questions and Options
-- ============================================================================

USE tnpsc_master;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE quiz_answers;
TRUNCATE TABLE quiz_sessions;
TRUNCATE TABLE options;
TRUNCATE TABLE questions;
TRUNCATE TABLE topics;
TRUNCATE TABLE exam_subjects;
TRUNCATE TABLE subjects;
TRUNCATE TABLE exams;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. EXAMS
INSERT INTO exams (id, num_label, name_en, name_ta, order_index) VALUES
  ('g1',  'I',   'TNPSC Group 1',  'டி.என்.பி.எஸ்.சி. குரூப் 1',  1),
  ('g2',  'II',  'TNPSC Group 2',  'டி.என்.பி.எஸ்.சி. குரூப் 2',  2),
  ('g2a', 'IIA', 'TNPSC Group 2A', 'டி.என்.பி.எஸ்.சி. குரூப் 2A', 3),
  ('g4',  'IV',  'TNPSC Group 4',  'டி.என்.பி.எஸ்.சி. குரூப் 4',  4),
  ('vao', 'V',   'VAO',            'கிராம நிர்வாக அலுவலர்',        5);

-- 2. SUBJECTS
INSERT INTO subjects (id, name_en, name_ta, icon_path, order_index) VALUES
  ('tamil',       'General Tamil / General English', 'பொதுத்தமிழ் / பொது ஆங்கிலம்', 'M4 5h16M4 12h10M4 19h7M17 12l4 7h-8Z', 1),
  ('gs',          'General Studies',                 'பொது அறிவு',                   'M12 3 3 7.5 12 12l9-4.5L12 3ZM3 7.5V16l9 4.5 9-4.5V7.5', 2),
  ('apt',         'Aptitude & Mental Ability',       'திறனறிவு மற்றும் மனத்திறன்',   'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3', 3),
  ('agriculture', 'Agriculture',                     'வேளாண்மை',                     'M12 21V11M12 11c0 0-4-1-5-5 4 0 5 3 5 5ZM12 11c0-2 1-5 5-5-1 4-5 5-5 5ZM4 21h16', 4);

-- 3. EXAM_SUBJECTS
INSERT INTO exam_subjects (exam_id, subject_id)
SELECT e.id, s.id FROM exams e CROSS JOIN subjects s;

-- 4. TOPICS
INSERT INTO topics (id, subject_id, name_en, name_ta, order_index) VALUES
  (1,  'tamil', 'Grammar',                       'இலக்கணம்',                      1),
  (2,  'tamil', 'Literature',                    'இலக்கியம்',                      2),
  (3,  'tamil', 'Thirukkural',                   'திருக்குறள்',                   3),
  (4,  'tamil', 'Sangam Literature',             'சங்க இலக்கியம்',                4),
  (5,  'tamil', 'Tamil Scholars',                'தமிழ் அறிஞர்கள்',               5),
  (6,  'tamil', 'Vocabulary',                    'சொல்வளம்',                      6),
  (7,  'gs',    'History',                       'வரலாறு',                         1),
  (8,  'gs',    'Tamil Nadu History & Culture',  'தமிழ்நாடு வரலாறு மற்றும் பண்பாடு', 2),
  (9,  'gs',    'Indian Polity',                 'இந்திய அரசியல் அமைப்பு',         3),
  (10, 'gs',    'Indian Economy',                'இந்திய பொருளாதாரம்',            4),
  (11, 'gs',    'Geography',                     'புவியியல்',                     5),
  (12, 'gs',    'Science',                       'அறிவியல்',                      6),
  (13, 'gs',    'Environment',                   'சுற்றுச்சூழல்',                 7),
  (14, 'gs',    'Current Affairs',               'நடப்பு நிகழ்வுகள்',             8),
  (15, 'apt',   'Number System',                 'எண் அமைப்பு',                    1),
  (16, 'apt',   'Percentage',                    'சதவீதம்',                       2),
  (17, 'apt',   'Ratio',                         'விகிதம்',                       3),
  (18, 'apt',   'Profit and Loss',               'லாபம் மற்றும் நட்டம்',           4),
  (19, 'apt',   'Time and Work',                 'காலம் மற்றும் வேலை',            5),
  (20, 'apt',   'Interest',                      'வட்டி',                         6),
  (21, 'apt',   'Reasoning',                     'தருக்க அறிவு',                  7),
  (22, 'apt',   'Data Interpretation',           'தரவு விளக்கம்',                 8);

-- 5. QUESTIONS
INSERT INTO questions (id, topic_id, difficulty_level, text_en, text_ta, explanation_en, explanation_ta, samacheer_ref, memory_tip_en, memory_tip_ta, is_active) VALUES
  (1, 3, 'EASY',
   'How many chapters does the Thirukkural contain in all?',
   'திருக்குறள் மொத்தம் எத்தனை அதிகாரங்களைக் கொண்டது?',
   'The Thirukkural holds 1,330 couplets arranged ten to a chapter, giving 133 chapters across three books — Aram (38), Porul (70) and Kamam (25).',
   'திருக்குறளில் 1,330 குறட்பாக்கள் உள்ளன. ஒரு அதிகாரத்திற்குப் பத்து குறள் என்ற முறையில் 133 அதிகாரங்கள் — அறத்துப்பால் 38, பொருட்பால் 70, காமத்துப்பால் 25.',
   'Std 7 Tamil · Unit 2',
   '1330 ÷ 10 = 133. Books split 38 + 70 + 25.',
   '1330 ÷ 10 = 133. பால்கள் 38 + 70 + 25.',
   TRUE),

  (2, 9, 'MEDIUM',
   'Which Article guarantees the Right to Constitutional Remedies?',
   'அரசியலமைப்புத் தீர்வுக்கான உரிமையை உறுதி செய்யும் பிரிவு எது?',
   'Article 32 lets a citizen move the Supreme Court directly to enforce Fundamental Rights, through writs such as habeas corpus and mandamus.',
   'பிரிவு 32, அடிப்படை உரிமைகளை நிலைநாட்ட உச்ச நீதிமன்றத்தை நேரடியாக அணுகும் உரிமையை — ஆள்கொணர்வு, ஆணைப்பணி போன்ற ஆணைகள் வழியாக — அளிக்கிறது.',
   'Std 11 Political Science · Ch. 5',
   'Ambedkar: "heart and soul" -> 32. Article 226 is the High Court twin.',
   'அம்பேத்கர்: "இதயமும் ஆன்மாவும்" -> 32. உயர் நீதிமன்றம் = 226.',
   TRUE),

  (3, 8, 'MEDIUM',
   'Which Chera port does Sangam literature describe as the pepper emporium of the Romans?',
   'ரோமானியரின் மிளகு வணிகத் துறைமுகமாகச் சங்க இலக்கியம் குறிப்பிடும் சேர நாட்டுத் துறைமுகம் எது?',
   'Musiri, on the Periyar, was the chief Chera port. Korkai was the Pandya pearl port and Puhar the Chola capital port; Tondi was a lesser Chera harbour.',
   'பெரியாற்றின் கரையில் அமைந்த முசிறி சேரரின் முதன்மைத் துறைமுகம். கொற்கை பாண்டியரின் முத்துத் துறைமுகம்; பூம்புகார் சோழரின் துறைமுகம்.',
   'Std 6 Social Science · Ch. 8',
   'Chera = Musiri, Pandya = Korkai, Chola = Puhar.',
   'சேரர் = முசிறி, பாண்டியர் = கொற்கை, சோழர் = பூம்புகார்.',
   TRUE),

  (4, 7, 'MEDIUM',
   'Who founded the South Indian Liberal Federation (Justice Party) in 1916?',
   '1916 இல் தென்னிந்திய நல உரிமைக் கழகத்தை (நீதிக் கட்சி) நிறுவியவர் யார்?',
   'Dr. T. M. Nair founded the Federation with P. Theagaraya Chetty; its paper, Justice, gave the party its popular name. Annadurai founded the DMK in 1949.',
   'டாக்டர் டி. எம். நாயர், பி. தியாகராய செட்டியுடன் இணைந்து இக்கழகத்தை நிறுவினார். "ஜஸ்டிஸ்" இதழ் காரணமாக நீதிக் கட்சி எனப் பெயர் பெற்றது.',
   'Std 12 History · Ch. 9',
   '1916 = Nair + Theagaraya; 1949 = Anna + DMK.',
   '1916 = நாயர் + தியாகராயர்; 1949 = அண்ணா + திமுக.',
   TRUE),

  (5, 11, 'EASY',
   'Which river is known as the Ganga of the South?',
   'தென்னாட்டுக் கங்கை என அழைக்கப்படும் ஆறு எது?',
   'The Kaveri rises at Talakaveri in Kodagu and is held sacred along its course, sustaining the Thanjavur delta — hence the epithet.',
   'குடகு மலையின் தலைக்காவேரியில் தோன்றும் காவிரி, தஞ்சை டெல்டாவைக் காப்பதுடன் புனித நதியாகவும் கருதப்படுகிறது.',
   'Std 10 Geography · Ch. 2',
   'Talakaveri -> Poompuhar; delta = Thanjavur rice belt.',
   'தலைக்காவேரி -> பூம்புகார்; டெல்டா = தஞ்சை நெற்களஞ்சியம்.',
   TRUE),

  (6, 9, 'EASY',
   'Who was the first President of India?',
   'இந்தியாவின் முதல் குடியரசுத் தலைவர் யார்?',
   'Dr. Rajendra Prasad held office from 1950 to 1962 — the only President to serve two full terms. Dr. Radhakrishnan was his Vice-President and successor.',
   'டாக்டர் ராஜேந்திர பிரசாத் 1950 முதல் 1962 வரை பதவியில் இருந்தார்; இரண்டு முழுப் பதவிக்காலம் நிறைவு செய்த ஒரே குடியரசுத் தலைவர் இவரே.',
   'Std 11 Political Science · Ch. 7',
   'Prasad 1950-62 (two terms) -> Radhakrishnan 1962.',
   'பிரசாத் 1950-62 (இரு பதவிக்காலம்) -> ராதாகிருஷ்ணன் 1962.',
   TRUE);

-- 6. OPTIONS
INSERT INTO options (id, question_id, text_en, text_ta, is_correct, order_index) VALUES
  (1,  1, '100 chapters',            '100 அதிகாரங்கள்',            FALSE, 1),
  (2,  1, '108 chapters',            '108 அதிகாரங்கள்',            FALSE, 2),
  (3,  1, '133 chapters',            '133 அதிகாரங்கள்',            TRUE,  3),
  (4,  1, '140 chapters',            '140 அதிகாரங்கள்',            FALSE, 4),

  (5,  2, 'Article 19',              'பிரிவு 19',                   FALSE, 1),
  (6,  2, 'Article 21',              'பிரிவு 21',                   FALSE, 2),
  (7,  2, 'Article 32',              'பிரிவு 32',                   TRUE,  3),
  (8,  2, 'Article 44',              'பிரிவு 44',                   FALSE, 4),

  (9,  3, 'Korkai',                  'கொற்கை',                     FALSE, 1),
  (10, 3, 'Musiri (Muziris)',        'முசிறி',                     TRUE,  2),
  (11, 3, 'Puhar',                   'பூம்புகார்',                   FALSE, 3),
  (12, 3, 'Tondi',                   'தொண்டி',                     FALSE, 4),

  (13, 4, 'C. N. Annadurai',         'சி. என். அண்ணாதுரை',          FALSE, 1),
  (14, 4, 'Dr. T. M. Nair',          'டாக்டர் டி. எம். நாயர்',        TRUE,  2),
  (15, 4, 'V. O. Chidambaram Pillai', 'வ. உ. சிதம்பரம் பிள்ளை',     FALSE, 3),
  (16, 4, 'Subramania Bharati',      'சுப்பிரமணிய பாரதி',          FALSE, 4),

  (17, 5, 'Vaigai',                  'வைகை',                       FALSE, 1),
  (18, 5, 'Kaveri',                  'காவிரி',                     TRUE,  2),
  (19, 5, 'Thamirabarani',           'தாமிரபரணி',                  FALSE, 3),
  (20, 5, 'Palar',                   'பாலாறு',                     FALSE, 4),

  (21, 6, 'Dr. B. R. Ambedkar',      'டாக்டர் பி. ஆர். அம்பேத்கர்', FALSE, 1),
  (22, 6, 'Dr. Rajendra Prasad',     'டாக்டர் ராஜேந்திர பிரசாத்',   TRUE,  2),
  (23, 6, 'Dr. S. Radhakrishnan',    'டாக்டர் எஸ். ராதாகிருஷ்ணன்', FALSE, 3),
  (24, 6, 'Jawaharlal Nehru',        'ஜவஹர்லால் நேரு',              FALSE, 4);
