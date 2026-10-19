class ExamCard {
  final String id;
  final String num;
  final String nameEn;
  final String nameTa;
  final int orderIndex;
  final int subjectsCount;
  final int totalQuestions;
  final int attemptsCount;
  final int accuracyPct;

  ExamCard({
    required this.id,
    required this.num,
    required this.nameEn,
    required this.nameTa,
    required this.orderIndex,
    required this.subjectsCount,
    required this.totalQuestions,
    required this.attemptsCount,
    required this.accuracyPct,
  });

  factory ExamCard.fromJson(Map<String, dynamic> json) {
    return ExamCard(
      id: json['id'] ?? '',
      num: json['num'] ?? '',
      nameEn: json['nameEn'] ?? '',
      nameTa: json['nameTa'] ?? '',
      orderIndex: json['orderIndex'] ?? 0,
      subjectsCount: json['subjectsCount'] ?? 0,
      totalQuestions: json['totalQuestions'] ?? 0,
      attemptsCount: json['attemptsCount'] ?? 0,
      accuracyPct: json['accuracyPct'] ?? 0,
    );
  }
}

class SubjectCard {
  final String id;
  final String nameEn;
  final String nameTa;
  final String? iconPath;
  final int orderIndex;
  final int topicsCount;
  final int questionCount;
  final int accuracyPct;

  SubjectCard({
    required this.id,
    required this.nameEn,
    required this.nameTa,
    this.iconPath,
    required this.orderIndex,
    required this.topicsCount,
    required this.questionCount,
    required this.accuracyPct,
  });

  factory SubjectCard.fromJson(Map<String, dynamic> json) {
    return SubjectCard(
      id: json['id'] ?? '',
      nameEn: json['nameEn'] ?? '',
      nameTa: json['nameTa'] ?? '',
      iconPath: json['iconPath'],
      orderIndex: json['orderIndex'] ?? 0,
      topicsCount: json['topicsCount'] ?? 0,
      questionCount: json['questionCount'] ?? 0,
      accuracyPct: json['accuracyPct'] ?? 0,
    );
  }
}

class TopicCard {
  final int id;
  final String subjectId;
  final String nameEn;
  final String nameTa;
  final int orderIndex;
  final int questionCount;
  final int accuracyPct;

  TopicCard({
    required this.id,
    required this.subjectId,
    required this.nameEn,
    required this.nameTa,
    required this.orderIndex,
    required this.questionCount,
    required this.accuracyPct,
  });

  factory TopicCard.fromJson(Map<String, dynamic> json) {
    return TopicCard(
      id: json['id'] ?? 0,
      subjectId: json['subjectId'] ?? '',
      nameEn: json['nameEn'] ?? '',
      nameTa: json['nameTa'] ?? '',
      orderIndex: json['orderIndex'] ?? 0,
      questionCount: json['questionCount'] ?? 0,
      accuracyPct: json['accuracyPct'] ?? 0,
    );
  }
}

class UnitCard {
  final int id;
  final String nameEn;
  final String nameTa;
  final List<TopicCard> topics;

  UnitCard({
    required this.id,
    required this.nameEn,
    required this.nameTa,
    required this.topics,
  });

  factory UnitCard.fromJson(Map<String, dynamic> json) {
    final list = json['topics'] as List? ?? [];
    return UnitCard(
      id: json['id'] ?? 0,
      nameEn: json['nameEn'] ?? '',
      nameTa: json['nameTa'] ?? '',
      topics: list.map((e) => TopicCard.fromJson(e)).toList(),
    );
  }
}
