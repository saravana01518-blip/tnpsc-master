/**
 * TNPSC Master — seed data.
 *
 * Lifted verbatim from the EXAMS / SUBJECTS / TOPICS / QUESTIONS constants in
 * "TNPSC Quiz v2.dc.html" so the wired app renders exactly what the prototype
 * did. The MongoDB counterpart of the old seed.sql.
 *
 * Ids are the same numbers the AUTO_INCREMENT columns handed out, so a bank
 * exported from MySQL and one seeded here refer to the same questions.
 */

export const EXAMS = [
  { _id: 'g1', num: 'I', nameEn: 'TNPSC Group 1', nameTa: 'டி.என்.பி.எஸ்.சி. குரூப் 1', orderIndex: 1 },
  { _id: 'g2', num: 'II', nameEn: 'TNPSC Group 2', nameTa: 'டி.என்.பி.எஸ்.சி. குரூப் 2', orderIndex: 2 },
  { _id: 'g2a', num: 'IIA', nameEn: 'TNPSC Group 2A', nameTa: 'டி.என்.பி.எஸ்.சி. குரூப் 2A', orderIndex: 3 },
  { _id: 'g4', num: 'IV', nameEn: 'TNPSC Group 4', nameTa: 'டி.என்.பி.எஸ்.சி. குரூப் 4', orderIndex: 4 },
  { _id: 'vao', num: 'V', nameEn: 'VAO', nameTa: 'கிராம நிர்வாக அலுவலர்', orderIndex: 5 }
];

// iconPath is the SVG 'd' the subject cards draw.
export const SUBJECTS = [
  {
    _id: 'tamil',
    nameEn: 'General Tamil / General English',
    nameTa: 'பொதுத்தமிழ் / பொது ஆங்கிலம்',
    iconPath: 'M4 5h16M4 12h10M4 19h7M17 12l4 7h-8Z',
    orderIndex: 1
  },
  {
    _id: 'gs',
    nameEn: 'General Studies',
    nameTa: 'பொது அறிவு',
    iconPath: 'M12 3 3 7.5 12 12l9-4.5L12 3ZM3 7.5V16l9 4.5 9-4.5V7.5',
    orderIndex: 2
  },
  {
    _id: 'apt',
    nameEn: 'Aptitude & Mental Ability',
    nameTa: 'திறனறிவு மற்றும் மனத்திறன்',
    iconPath: 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3',
    orderIndex: 3
  },
  // Not from the prototype: added with the agriculture question import. It
  // seeds with no topics or questions of its own -- those come from the CSV
  // import -- so on a fresh bank it lists with 0 questions until then.
  {
    _id: 'agriculture',
    nameEn: 'Agriculture',
    nameTa: 'வேளாண்மை',
    iconPath: 'M12 21V11M12 11c0 0-4-1-5-5 4 0 5 3 5 5ZM12 11c0-2 1-5 5-5-1 4-5 5-5 5ZM4 21h16',
    orderIndex: 4
  }
];

// Every listed exam covers every subject — the old
// "INSERT INTO exam_subjects ... CROSS JOIN subjects" is now this array.
export const EXAM_SUBJECT_IDS = SUBJECTS.map((s) => s._id);

export const TOPICS = [
  { _id: 1, subjectId: 'tamil', nameEn: 'Grammar', nameTa: 'இலக்கணம்', orderIndex: 1 },
  { _id: 2, subjectId: 'tamil', nameEn: 'Literature', nameTa: 'இலக்கியம்', orderIndex: 2 },
  { _id: 3, subjectId: 'tamil', nameEn: 'Thirukkural', nameTa: 'திருக்குறள்', orderIndex: 3 },
  { _id: 4, subjectId: 'tamil', nameEn: 'Sangam Literature', nameTa: 'சங்க இலக்கியம்', orderIndex: 4 },
  { _id: 5, subjectId: 'tamil', nameEn: 'Tamil Scholars', nameTa: 'தமிழ் அறிஞர்கள்', orderIndex: 5 },
  { _id: 6, subjectId: 'tamil', nameEn: 'Vocabulary', nameTa: 'சொல்வளம்', orderIndex: 6 },
  { _id: 7, subjectId: 'gs', nameEn: 'History', nameTa: 'வரலாறு', orderIndex: 1 },
  { _id: 8, subjectId: 'gs', nameEn: 'Tamil Nadu History & Culture', nameTa: 'தமிழ்நாடு வரலாறு மற்றும் பண்பாடு', orderIndex: 2 },
  { _id: 9, subjectId: 'gs', nameEn: 'Indian Polity', nameTa: 'இந்திய அரசியல் அமைப்பு', orderIndex: 3 },
  { _id: 10, subjectId: 'gs', nameEn: 'Indian Economy', nameTa: 'இந்திய பொருளாதாரம்', orderIndex: 4 },
  { _id: 11, subjectId: 'gs', nameEn: 'Geography', nameTa: 'புவியியல்', orderIndex: 5 },
  { _id: 12, subjectId: 'gs', nameEn: 'Science', nameTa: 'அறிவியல்', orderIndex: 6 },
  { _id: 13, subjectId: 'gs', nameEn: 'Environment', nameTa: 'சுற்றுச்சூழல்', orderIndex: 7 },
  { _id: 14, subjectId: 'gs', nameEn: 'Current Affairs', nameTa: 'நடப்பு நிகழ்வுகள்', orderIndex: 8 },
  { _id: 15, subjectId: 'apt', nameEn: 'Number System', nameTa: 'எண் அமைப்பு', orderIndex: 1 },
  { _id: 16, subjectId: 'apt', nameEn: 'Percentage', nameTa: 'சதவீதம்', orderIndex: 2 },
  { _id: 17, subjectId: 'apt', nameEn: 'Ratio', nameTa: 'விகிதம்', orderIndex: 3 },
  { _id: 18, subjectId: 'apt', nameEn: 'Profit and Loss', nameTa: 'லாபம் மற்றும் நட்டம்', orderIndex: 4 },
  { _id: 19, subjectId: 'apt', nameEn: 'Time and Work', nameTa: 'காலம் மற்றும் வேலை', orderIndex: 5 },
  { _id: 20, subjectId: 'apt', nameEn: 'Interest', nameTa: 'வட்டி', orderIndex: 6 },
  { _id: 21, subjectId: 'apt', nameEn: 'Reasoning', nameTa: 'தருக்க அறிவு', orderIndex: 7 },
  { _id: 22, subjectId: 'apt', nameEn: 'Data Interpretation', nameTa: 'தரவு விளக்கம்', orderIndex: 8 }
];

/**
 * Options are embedded. Their ids continue the numbering the old options
 * table produced (1..24 in insertion order), because the app sends an option
 * id back when the learner picks one.
 */
export const QUESTIONS = [
  {
    _id: 1,
    topicId: 3,
    difficultyLevel: 'EASY',
    textEn: 'How many chapters does the Thirukkural contain in all?',
    textTa: 'திருக்குறள் மொத்தம் எத்தனை அதிகாரங்களைக் கொண்டது?',
    explanationEn:
      'The Thirukkural holds 1,330 couplets arranged ten to a chapter, giving 133 chapters across three books — Aram (38), Porul (70) and Kamam (25).',
    explanationTa:
      'திருக்குறளில் 1,330 குறட்பாக்கள் உள்ளன. ஒரு அதிகாரத்திற்குப் பத்து குறள் என்ற முறையில் 133 அதிகாரங்கள் — அறத்துப்பால் 38, பொருட்பால் 70, காமத்துப்பால் 25.',
    samacheerRef: 'Std 7 Tamil · Unit 2',
    memoryTipEn: '1330 ÷ 10 = 133. Books split 38 + 70 + 25.',
    memoryTipTa: '1330 ÷ 10 = 133. பால்கள் 38 + 70 + 25.',
    options: [
      { id: 1, textEn: '100 chapters', textTa: '100 அதிகாரங்கள்', isCorrect: false, orderIndex: 1 },
      { id: 2, textEn: '108 chapters', textTa: '108 அதிகாரங்கள்', isCorrect: false, orderIndex: 2 },
      { id: 3, textEn: '133 chapters', textTa: '133 அதிகாரங்கள்', isCorrect: true, orderIndex: 3 },
      { id: 4, textEn: '140 chapters', textTa: '140 அதிகாரங்கள்', isCorrect: false, orderIndex: 4 }
    ]
  },
  {
    _id: 2,
    topicId: 9,
    difficultyLevel: 'MEDIUM',
    textEn: 'Which Article guarantees the Right to Constitutional Remedies?',
    textTa: 'அரசியலமைப்புத் தீர்வுக்கான உரிமையை உறுதி செய்யும் பிரிவு எது?',
    explanationEn:
      'Article 32 lets a citizen move the Supreme Court directly to enforce Fundamental Rights, through writs such as habeas corpus and mandamus.',
    explanationTa:
      'பிரிவு 32, அடிப்படை உரிமைகளை நிலைநாட்ட உச்ச நீதிமன்றத்தை நேரடியாக அணுகும் உரிமையை — ஆள்கொணர்வு, ஆணைப்பணி போன்ற ஆணைகள் வழியாக — அளிக்கிறது.',
    samacheerRef: 'Std 11 Political Science · Ch. 5',
    memoryTipEn: 'Ambedkar: "heart and soul" -> 32. Article 226 is the High Court twin.',
    memoryTipTa: 'அம்பேத்கர்: "இதயமும் ஆன்மாவும்" -> 32. உயர் நீதிமன்றம் = 226.',
    options: [
      { id: 5, textEn: 'Article 19', textTa: 'பிரிவு 19', isCorrect: false, orderIndex: 1 },
      { id: 6, textEn: 'Article 21', textTa: 'பிரிவு 21', isCorrect: false, orderIndex: 2 },
      { id: 7, textEn: 'Article 32', textTa: 'பிரிவு 32', isCorrect: true, orderIndex: 3 },
      { id: 8, textEn: 'Article 44', textTa: 'பிரிவு 44', isCorrect: false, orderIndex: 4 }
    ]
  },
  {
    _id: 3,
    topicId: 8,
    difficultyLevel: 'MEDIUM',
    textEn: 'Which Chera port does Sangam literature describe as the pepper emporium of the Romans?',
    textTa: 'ரோமானியரின் மிளகு வணிகத் துறைமுகமாகச் சங்க இலக்கியம் குறிப்பிடும் சேர நாட்டுத் துறைமுகம் எது?',
    explanationEn:
      'Musiri, on the Periyar, was the chief Chera port. Korkai was the Pandya pearl port and Puhar the Chola capital port; Tondi was a lesser Chera harbour.',
    explanationTa:
      'பெரியாற்றின் கரையில் அமைந்த முசிறி சேரரின் முதன்மைத் துறைமுகம். கொற்கை பாண்டியரின் முத்துத் துறைமுகம்; பூம்புகார் சோழரின் துறைமுகம்.',
    samacheerRef: 'Std 6 Social Science · Ch. 8',
    memoryTipEn: 'Chera = Musiri, Pandya = Korkai, Chola = Puhar.',
    memoryTipTa: 'சேரர் = முசிறி, பாண்டியர் = கொற்கை, சோழர் = பூம்புகார்.',
    options: [
      { id: 9, textEn: 'Korkai', textTa: 'கொற்கை', isCorrect: false, orderIndex: 1 },
      { id: 10, textEn: 'Musiri (Muziris)', textTa: 'முசிறி', isCorrect: true, orderIndex: 2 },
      { id: 11, textEn: 'Puhar', textTa: 'பூம்புகார்', isCorrect: false, orderIndex: 3 },
      { id: 12, textEn: 'Tondi', textTa: 'தொண்டி', isCorrect: false, orderIndex: 4 }
    ]
  },
  {
    _id: 4,
    topicId: 7,
    difficultyLevel: 'MEDIUM',
    textEn: 'Who founded the South Indian Liberal Federation (Justice Party) in 1916?',
    textTa: '1916 இல் தென்னிந்திய நல உரிமைக் கழகத்தை (நீதிக் கட்சி) நிறுவியவர் யார்?',
    explanationEn:
      'Dr. T. M. Nair founded the Federation with P. Theagaraya Chetty; its paper, Justice, gave the party its popular name. Annadurai founded the DMK in 1949.',
    explanationTa:
      'டாக்டர் டி. எம். நாயர், பி. தியாகராய செட்டியுடன் இணைந்து இக்கழகத்தை நிறுவினார். "ஜஸ்டிஸ்" இதழ் காரணமாக நீதிக் கட்சி எனப் பெயர் பெற்றது.',
    samacheerRef: 'Std 12 History · Ch. 9',
    memoryTipEn: '1916 = Nair + Theagaraya; 1949 = Anna + DMK.',
    memoryTipTa: '1916 = நாயர் + தியாகராயர்; 1949 = அண்ணா + திமுக.',
    options: [
      { id: 13, textEn: 'C. N. Annadurai', textTa: 'சி. என். அண்ணாதுரை', isCorrect: false, orderIndex: 1 },
      { id: 14, textEn: 'Dr. T. M. Nair', textTa: 'டாக்டர் டி. எம். நாயர்', isCorrect: true, orderIndex: 2 },
      { id: 15, textEn: 'V. O. Chidambaram Pillai', textTa: 'வ. உ. சிதம்பரம் பிள்ளை', isCorrect: false, orderIndex: 3 },
      { id: 16, textEn: 'Subramania Bharati', textTa: 'சுப்பிரமணிய பாரதி', isCorrect: false, orderIndex: 4 }
    ]
  },
  {
    _id: 5,
    topicId: 11,
    difficultyLevel: 'EASY',
    textEn: 'Which river is known as the Ganga of the South?',
    textTa: 'தென்னாட்டுக் கங்கை என அழைக்கப்படும் ஆறு எது?',
    explanationEn:
      'The Kaveri rises at Talakaveri in Kodagu and is held sacred along its course, sustaining the Thanjavur delta — hence the epithet.',
    explanationTa:
      'குடகு மலையின் தலைக்காவேரியில் தோன்றும் காவிரி, தஞ்சை டெல்டாவைக் காப்பதுடன் புனித நதியாகவும் கருதப்படுகிறது.',
    samacheerRef: 'Std 10 Geography · Ch. 2',
    memoryTipEn: 'Talakaveri -> Poompuhar; delta = Thanjavur rice belt.',
    memoryTipTa: 'தலைக்காவேரி -> பூம்புகார்; டெல்டா = தஞ்சை நெற்களஞ்சியம்.',
    options: [
      { id: 17, textEn: 'Vaigai', textTa: 'வைகை', isCorrect: false, orderIndex: 1 },
      { id: 18, textEn: 'Kaveri', textTa: 'காவிரி', isCorrect: true, orderIndex: 2 },
      { id: 19, textEn: 'Thamirabarani', textTa: 'தாமிரபரணி', isCorrect: false, orderIndex: 3 },
      { id: 20, textEn: 'Palar', textTa: 'பாலாறு', isCorrect: false, orderIndex: 4 }
    ]
  },
  {
    _id: 6,
    topicId: 9,
    difficultyLevel: 'EASY',
    textEn: 'Who was the first President of India?',
    textTa: 'இந்தியாவின் முதல் குடியரசுத் தலைவர் யார்?',
    explanationEn:
      'Dr. Rajendra Prasad held office from 1950 to 1962 — the only President to serve two full terms. Dr. Radhakrishnan was his Vice-President and successor.',
    explanationTa:
      'டாக்டர் ராஜேந்திர பிரசாத் 1950 முதல் 1962 வரை பதவியில் இருந்தார்; இரண்டு முழுப் பதவிக்காலம் நிறைவு செய்த ஒரே குடியரசுத் தலைவர் இவரே.',
    samacheerRef: 'Std 11 Political Science · Ch. 7',
    memoryTipEn: 'Prasad 1950-62 (two terms) -> Radhakrishnan 1962.',
    memoryTipTa: 'பிரசாத் 1950-62 (இரு பதவிக்காலம்) -> ராதாகிருஷ்ணன் 1962.',
    options: [
      { id: 21, textEn: 'Dr. B. R. Ambedkar', textTa: 'டாக்டர் பி. ஆர். அம்பேத்கர்', isCorrect: false, orderIndex: 1 },
      { id: 22, textEn: 'Dr. Rajendra Prasad', textTa: 'டாக்டர் ராஜேந்திர பிரசாத்', isCorrect: true, orderIndex: 2 },
      { id: 23, textEn: 'Dr. S. Radhakrishnan', textTa: 'டாக்டர் எஸ். ராதாகிருஷ்ணன்', isCorrect: false, orderIndex: 3 },
      { id: 24, textEn: 'Jawaharlal Nehru', textTa: 'ஜவஹர்லால் நேரு', isCorrect: false, orderIndex: 4 }
    ]
  }
];

/**
 * Replaces the content collections and resets the id counters past the seeded
 * ids, so the CSV importer's next question carries on from 7 rather than
 * colliding with what is already here. Leaves users and quizSessions alone.
 */
export async function applySeed(db) {
  const now = new Date();

  await db.collection('exams').deleteMany({});
  await db.collection('exams').insertMany(
    EXAMS.map((e) => ({ ...e, subjectIds: [...EXAM_SUBJECT_IDS] }))
  );

  await db.collection('subjects').deleteMany({});
  await db.collection('subjects').insertMany(SUBJECTS.map((s) => ({ ...s })));

  await db.collection('topics').deleteMany({});
  await db.collection('topics').insertMany(TOPICS.map((t) => ({ ...t })));

  await db.collection('questions').deleteMany({});
  await db.collection('questions').insertMany(
    QUESTIONS.map((q) => ({
      pyqYear: null,
      ...q,
      isActive: true,
      createdAt: now,
      updatedAt: now
    }))
  );

  const maxOptionId = Math.max(...QUESTIONS.flatMap((q) => q.options.map((o) => o.id)));
  await db.collection('counters').bulkWrite(
    [
      { _id: 'topics', seq: Math.max(...TOPICS.map((t) => t._id)) },
      { _id: 'questions', seq: Math.max(...QUESTIONS.map((q) => q._id)) },
      { _id: 'options', seq: maxOptionId }
    ].map((doc) => ({
      replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true }
    }))
  );

  return {
    exams: EXAMS.length,
    subjects: SUBJECTS.length,
    topics: TOPICS.length,
    questions: QUESTIONS.length,
    options: QUESTIONS.reduce((n, q) => n + q.options.length, 0)
  };
}
