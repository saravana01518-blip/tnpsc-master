import 'package:flutter/material.dart';
import '../models/user.dart';
import '../models/content.dart';
import '../services/api_service.dart';

class AppState extends ChangeNotifier {
  final ApiService _api = ApiService();

  User? _user;
  bool _isLoading = true;
  String _languageMode = 'en'; // 'en', 'ta', 'both'
  bool _isDarkMode = false;
  String _selectedExamId = 'g4';
  List<ExamCard> _exams = [];
  UserStats? _stats;

  User? get user => _user;
  bool get isLoading => _isLoading;
  bool get isAuthenticated => _user != null;
  String get languageMode => _languageMode;
  bool get isDarkMode => _isDarkMode;
  String get selectedExamId => _selectedExamId;
  List<ExamCard> get exams => _exams;
  UserStats? get stats => _stats;

  ExamCard? get currentExam {
    if (_exams.isEmpty) return null;
    return _exams.firstWhere(
      (e) => e.id == _selectedExamId,
      orElse: () => _exams.first,
    );
  }

  Future<void> init() async {
    _isLoading = true;
    notifyListeners();

    await _api.init();
    if (_api.isSignedIn) {
      try {
        _user = await _api.getMe();
        if (_user?.preferences != null) {
          _languageMode = _user!.preferences!.languageMode;
          _isDarkMode = _user!.preferences!.darkMode;
        }
        if (_user?.targetExamId != null) {
          _selectedExamId = _user!.targetExamId!;
        }
      } catch (e) {
        _user = null;
      }
    }

    try {
      _exams = await _api.getExams();
    } catch (_) {}

    if (_user != null) {
      try {
        _stats = await _api.getStats();
      } catch (_) {}
    }

    _isLoading = false;
    notifyListeners();
  }

  Future<void> login(String identifier, String password) async {
    _isLoading = true;
    notifyListeners();
    try {
      _user = await _api.login(identifier: identifier, password: password);
      if (_user?.preferences != null) {
        _languageMode = _user!.preferences!.languageMode;
        _isDarkMode = _user!.preferences!.darkMode;
      }
      if (_user?.targetExamId != null) {
        _selectedExamId = _user!.targetExamId!;
      }
      _exams = await _api.getExams();
      _stats = await _api.getStats();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> register({
    required String fullName,
    required String email,
    required String mobile,
    required String password,
    String? targetExamId,
  }) async {
    _isLoading = true;
    notifyListeners();
    try {
      _user = await _api.register(
        fullName: fullName,
        email: email,
        mobile: mobile,
        password: password,
        targetExamId: targetExamId,
      );
      _exams = await _api.getExams();
      _stats = await _api.getStats();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await _api.logout();
    _user = null;
    _stats = null;
    notifyListeners();
  }

  void setLanguageMode(String mode) {
    if (['en', 'ta', 'both'].contains(mode)) {
      _languageMode = mode;
      notifyListeners();
      _syncPreferences();
    }
  }

  void toggleDarkMode(bool val) {
    _isDarkMode = val;
    notifyListeners();
    _syncPreferences();
  }

  Future<void> setSelectedExam(String examId) async {
    _selectedExamId = examId;
    notifyListeners();
    if (_user != null) {
      try {
        await _api.updateTargetExam(examId);
      } catch (_) {}
    }
  }

  Future<void> refreshStats() async {
    if (_user != null) {
      try {
        _stats = await _api.getStats();
        _exams = await _api.getExams();
        notifyListeners();
      } catch (_) {}
    }
  }

  Future<void> _syncPreferences() async {
    if (_user != null) {
      try {
        final current = await _api.getPreferences();
        final updated = UserPreferences(
          languageMode: _languageMode,
          timerDefault: current.timerDefault,
          defaultQuestionCount: current.defaultQuestionCount,
          revealAfterAnswer: current.revealAfterAnswer,
          darkMode: _isDarkMode,
        );
        await _api.updatePreferences(updated);
      } catch (_) {}
    }
  }
}
