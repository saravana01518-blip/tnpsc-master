class QuizOption {
  final int id;
  final String textEn;
  final String textTa;
  bool? ok;
  final int orderIndex;

  QuizOption({
    required this.id,
    required this.textEn,
    required this.textTa,
    this.ok,
    required this.orderIndex,
  });

  factory QuizOption.fromJson(Map<String, dynamic> json) {
    return QuizOption(
      id: json['id'] ?? 0,
      textEn: json['textEn'] ?? '',
      textTa: json['textTa'] ?? '',
      ok: json['ok'],
      orderIndex: json['orderIndex'] ?? 0,
    );
  }
}

class QuizQuestion {
  final int id;
  final int topicId;
  final String textEn;
  final String textTa;
  final String difficultyLevel;
  String? expEn;
  String? expTa;
  String? samacheerRef;
  String? tipEn;
  String? tipTa;
  final List<QuizOption> opts;
  int? selectedOptionId;

  QuizQuestion({
    required this.id,
    required this.topicId,
    required this.textEn,
    required this.textTa,
    required this.difficultyLevel,
    this.expEn,
    this.expTa,
    this.samacheerRef,
    this.tipEn,
    this.tipTa,
    required this.opts,
    this.selectedOptionId,
  });

  factory QuizQuestion.fromJson(Map<String, dynamic> json) {
    final optsList = json['opts'] as List? ?? [];
    return QuizQuestion(
      id: json['id'] ?? 0,
      topicId: json['topicId'] ?? 0,
      textEn: json['textEn'] ?? '',
      textTa: json['textTa'] ?? '',
      difficultyLevel: json['difficultyLevel'] ?? 'MEDIUM',
      expEn: json['expEn'],
      expTa: json['expTa'],
      samacheerRef: json['samacheerRef'],
      tipEn: json['tipEn'],
      tipTa: json['tipTa'],
      opts: optsList.map((e) => QuizOption.fromJson(e)).toList(),
      selectedOptionId: json['selectedOptionId'],
    );
  }
}

class StartQuizResponse {
  final String sessionId;
  final String examId;
  final String quizType;
  final bool reveal;
  final List<QuizQuestion> questions;

  StartQuizResponse({
    required this.sessionId,
    required this.examId,
    required this.quizType,
    required this.reveal,
    required this.questions,
  });

  factory StartQuizResponse.fromJson(Map<String, dynamic> json) {
    final qList = json['questions'] as List? ?? [];
    return StartQuizResponse(
      sessionId: json['sessionId'] ?? '',
      examId: json['examId'] ?? '',
      quizType: json['quizType'] ?? 'PRACTICE',
      reveal: json['reveal'] ?? true,
      questions: qList.map((e) => QuizQuestion.fromJson(e)).toList(),
    );
  }
}

class AnswerFeedback {
  final bool recorded;
  final bool? isCorrect;
  final int? correctOptionId;
  final String? expEn;
  final String? expTa;
  final String? tipEn;
  final String? tipTa;

  AnswerFeedback({
    required this.recorded,
    this.isCorrect,
    this.correctOptionId,
    this.expEn,
    this.expTa,
    this.tipEn,
    this.tipTa,
  });

  factory AnswerFeedback.fromJson(Map<String, dynamic> json) {
    return AnswerFeedback(
      recorded: json['recorded'] ?? false,
      isCorrect: json['isCorrect'],
      correctOptionId: json['correctOptionId'],
      expEn: json['expEn'],
      expTa: json['expTa'],
      tipEn: json['tipEn'],
      tipTa: json['tipTa'],
    );
  }
}

class TopicBreakdown {
  final int id;
  final String nameEn;
  final String nameTa;
  final int total;
  final int correct;
  final int accuracyPct;

  TopicBreakdown({
    required this.id,
    required this.nameEn,
    required this.nameTa,
    required this.total,
    required this.correct,
    required this.accuracyPct,
  });

  factory TopicBreakdown.fromJson(Map<String, dynamic> json) {
    return TopicBreakdown(
      id: json['id'] ?? 0,
      nameEn: json['nameEn'] ?? '',
      nameTa: json['nameTa'] ?? '',
      total: json['total'] ?? 0,
      correct: json['correct'] ?? 0,
      accuracyPct: json['accuracyPct'] ?? 0,
    );
  }
}

class QuizResultResponse {
  final String sessionId;
  final String examId;
  final String quizType;
  final int totalQuestions;
  final int correct;
  final int wrong;
  final int skipped;
  final int accuracyPct;
  final int timeTakenSecs;
  final List<TopicBreakdown> topics;
  final List<String> strong;
  final List<String> weak;
  final List<QuizQuestion> review;

  QuizResultResponse({
    required this.sessionId,
    required this.examId,
    required this.quizType,
    required this.totalQuestions,
    required this.correct,
    required this.wrong,
    required this.skipped,
    required this.accuracyPct,
    required this.timeTakenSecs,
    required this.topics,
    required this.strong,
    required this.weak,
    required this.review,
  });

  factory QuizResultResponse.fromJson(Map<String, dynamic> json) {
    final tList = json['topics'] as List? ?? [];
    final rList = json['review'] as List? ?? [];
    return QuizResultResponse(
      sessionId: json['sessionId'] ?? '',
      examId: json['examId'] ?? '',
      quizType: json['quizType'] ?? 'PRACTICE',
      totalQuestions: json['totalQuestions'] ?? 0,
      correct: json['correct'] ?? 0,
      wrong: json['wrong'] ?? 0,
      skipped: json['skipped'] ?? 0,
      accuracyPct: json['accuracyPct'] ?? 0,
      timeTakenSecs: json['timeTakenSecs'] ?? 0,
      topics: tList.map((e) => TopicBreakdown.fromJson(e)).toList(),
      strong: List<String>.from(json['strong'] ?? []),
      weak: List<String>.from(json['weak'] ?? []),
      review: rList.map((e) => QuizQuestion.fromJson(e)).toList(),
    );
  }
}
