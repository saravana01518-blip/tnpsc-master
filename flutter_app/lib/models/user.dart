class UserPreferences {
  final String languageMode; // 'en', 'ta', 'both'
  final bool timerDefault;
  final int defaultQuestionCount;
  final bool revealAfterAnswer;
  final bool darkMode;

  UserPreferences({
    required this.languageMode,
    required this.timerDefault,
    required this.defaultQuestionCount,
    required this.revealAfterAnswer,
    required this.darkMode,
  });

  factory UserPreferences.fromJson(Map<String, dynamic> json) {
    return UserPreferences(
      languageMode: json['languageMode'] ?? 'en',
      timerDefault: json['timerDefault'] ?? true,
      defaultQuestionCount: json['defaultQuestionCount'] ?? 10,
      revealAfterAnswer: json['revealAfterAnswer'] ?? true,
      darkMode: json['darkMode'] ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'languageMode': languageMode,
      'timerDefault': timerDefault,
      'defaultQuestionCount': defaultQuestionCount,
      'revealAfterAnswer': revealAfterAnswer,
      'darkMode': darkMode,
    };
  }
}

class UserStats {
  final int streakDays;
  final int totalQuizzes;
  final int totalQuestions;
  final int totalCorrect;
  final int accuracyPct;
  final int totalTimeSpentSecs;

  UserStats({
    required this.streakDays,
    required this.totalQuizzes,
    required this.totalQuestions,
    required this.totalCorrect,
    required this.accuracyPct,
    required this.totalTimeSpentSecs,
  });

  factory UserStats.fromJson(Map<String, dynamic> json) {
    return UserStats(
      streakDays: json['streakDays'] ?? 0,
      totalQuizzes: json['totalQuizzes'] ?? 0,
      totalQuestions: json['totalQuestions'] ?? 0,
      totalCorrect: json['totalCorrect'] ?? 0,
      accuracyPct: json['accuracyPct'] ?? 0,
      totalTimeSpentSecs: json['totalTimeSpentSecs'] ?? 0,
    );
  }
}

class User {
  final String id;
  final String fullName;
  final String email;
  final String mobile;
  final String role;
  final String? targetExamId;
  final UserPreferences? preferences;
  final UserStats? stats;

  User({
    required this.id,
    required this.fullName,
    required this.email,
    required this.mobile,
    required this.role,
    this.targetExamId,
    this.preferences,
    this.stats,
  });

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'] ?? '',
      fullName: json['fullName'] ?? '',
      email: json['email'] ?? '',
      mobile: json['mobile'] ?? '',
      role: json['role'] ?? 'learner',
      targetExamId: json['targetExamId'],
      preferences: json['preferences'] != null
          ? UserPreferences.fromJson(json['preferences'])
          : null,
      stats: json['stats'] != null ? UserStats.fromJson(json['stats']) : null,
    );
  }
}
