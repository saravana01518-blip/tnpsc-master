import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/user.dart';
import '../models/content.dart';
import '../models/quiz.dart';

class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal();

  static const String _tokenKey = 'tnpsc_auth_token';

  // Override at build time, e.g. --dart-define=API_BASE_URL=https://api.example.com
  static const String _configuredBaseUrl = String.fromEnvironment('API_BASE_URL');

  // Automatically adapt base URL depending on platform
  String get baseUrl {
    if (_configuredBaseUrl.isNotEmpty) return _configuredBaseUrl;
    if (kIsWeb) return 'http://localhost:4000';
    if (Platform.isAndroid) return 'http://10.0.2.2:4000';
    return 'http://localhost:4000';
  }

  String? _token;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
  }

  bool get isSignedIn => _token != null && _token!.isNotEmpty;
  String? get token => _token;

  Future<void> setToken(String? token) async {
    _token = token;
    final prefs = await SharedPreferences.getInstance();
    if (token == null) {
      await prefs.remove(_tokenKey);
    } else {
      await prefs.setString(_tokenKey, token);
    }
  }

  Map<String, String> _headers({bool auth = true}) {
    final headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (auth && _token != null) {
      headers['Authorization'] = 'Bearer $_token';
    }
    return headers;
  }

  // --------------------------------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------------------------------

  Future<User> register({
    required String fullName,
    required String email,
    required String mobile,
    required String password,
    String? targetExamId,
  }) async {
    final url = Uri.parse('$baseUrl/api/auth/register');
    final res = await http.post(
      url,
      headers: _headers(auth: false),
      body: jsonEncode({
        'fullName': fullName,
        'email': email,
        'mobile': mobile,
        'password': password,
        'targetExamId': targetExamId ?? 'g4',
      }),
    );

    if (res.statusCode == 201) {
      final data = jsonDecode(res.body);
      await setToken(data['token']);
      return User.fromJson(data['user']);
    } else {
      final err = jsonDecode(res.body);
      throw Exception(err['detail'] ?? 'Registration failed (${res.statusCode})');
    }
  }

  Future<User> login({required String identifier, required String password}) async {
    final url = Uri.parse('$baseUrl/api/auth/login');
    final res = await http.post(
      url,
      headers: _headers(auth: false),
      body: jsonEncode({
        'identifier': identifier,
        'password': password,
      }),
    );

    if (res.statusCode == 200) {
      final data = jsonDecode(res.body);
      await setToken(data['token']);
      return User.fromJson(data['user']);
    } else {
      final err = jsonDecode(res.body);
      throw Exception(err['detail'] ?? 'Login failed (${res.statusCode})');
    }
  }

  Future<User> getMe() async {
    final url = Uri.parse('$baseUrl/api/auth/me');
    final res = await http.get(url, headers: _headers());
    if (res.statusCode == 200) {
      return User.fromJson(jsonDecode(res.body));
    } else {
      await setToken(null);
      throw Exception('Session expired');
    }
  }

  Future<void> logout() async {
    await setToken(null);
  }

  // --------------------------------------------------------------------------
  // CONTENT
  // --------------------------------------------------------------------------

  Future<List<ExamCard>> getExams() async {
    final url = Uri.parse('$baseUrl/api/exams');
    final res = await http.get(url, headers: _headers(auth: isSignedIn));
    if (res.statusCode == 200) {
      final List list = jsonDecode(res.body);
      return list.map((e) => ExamCard.fromJson(e)).toList();
    }
    throw Exception('Failed to load exams');
  }

  Future<List<SubjectCard>> getSubjects(String examId) async {
    final url = Uri.parse('$baseUrl/api/exams/$examId/subjects');
    final res = await http.get(url, headers: _headers(auth: isSignedIn));
    if (res.statusCode == 200) {
      final List list = jsonDecode(res.body);
      return list.map((e) => SubjectCard.fromJson(e)).toList();
    }
    throw Exception('Failed to load subjects');
  }

  Future<List<TopicCard>> getTopics(String subjectId) async {
    final url = Uri.parse('$baseUrl/api/subjects/$subjectId/topics');
    final res = await http.get(url, headers: _headers(auth: isSignedIn));
    if (res.statusCode == 200) {
      final List list = jsonDecode(res.body);
      return list.map((e) => TopicCard.fromJson(e)).toList();
    }
    throw Exception('Failed to load topics');
  }

  Future<List<UnitCard>> getUnits(String subjectId) async {
    final url = Uri.parse('$baseUrl/api/subjects/$subjectId/units');
    final res = await http.get(url, headers: _headers(auth: isSignedIn));
    if (res.statusCode == 200) {
      final List list = jsonDecode(res.body);
      return list.map((e) => UnitCard.fromJson(e)).toList();
    }
    throw Exception('Failed to load units');
  }

  // --------------------------------------------------------------------------
  // QUIZ ORCHESTRATION
  // --------------------------------------------------------------------------

  Future<StartQuizResponse> startQuiz({
    required String examId,
    String? subjectId,
    int? topicId,
    String quizType = 'PRACTICE',
    int? questionCount,
  }) async {
    final url = Uri.parse('$baseUrl/api/quiz/sessions');
    final res = await http.post(
      url,
      headers: _headers(),
      body: jsonEncode({
        'examId': examId,
        'subjectId': subjectId,
        'topicId': topicId,
        'quizType': quizType,
        'questionCount': questionCount,
      }),
    );

    if (res.statusCode == 201) {
      return StartQuizResponse.fromJson(jsonDecode(res.body));
    }
    final err = jsonDecode(res.body);
    throw Exception(err['detail'] ?? 'Failed to start quiz');
  }

  Future<AnswerFeedback> recordAnswer({
    required String sessionId,
    required int questionId,
    required int optionId,
  }) async {
    final url = Uri.parse('$baseUrl/api/quiz/sessions/$sessionId/answers');
    final res = await http.post(
      url,
      headers: _headers(),
      body: jsonEncode({
        'questionId': questionId,
        'optionId': optionId,
      }),
    );

    if (res.statusCode == 200) {
      return AnswerFeedback.fromJson(jsonDecode(res.body));
    }
    final err = jsonDecode(res.body);
    throw Exception(err['detail'] ?? 'Failed to record answer');
  }

  Future<QuizResultResponse> submitQuiz({
    required String sessionId,
    required int timeTakenSecs,
  }) async {
    final url = Uri.parse('$baseUrl/api/quiz/sessions/$sessionId/submit');
    final res = await http.post(
      url,
      headers: _headers(),
      body: jsonEncode({
        'timeTakenSecs': timeTakenSecs,
      }),
    );

    if (res.statusCode == 200) {
      return QuizResultResponse.fromJson(jsonDecode(res.body));
    }
    final err = jsonDecode(res.body);
    throw Exception(err['detail'] ?? 'Failed to submit quiz');
  }

  Future<QuizResultResponse> getQuizResult(String sessionId) async {
    final url = Uri.parse('$baseUrl/api/quiz/sessions/$sessionId/result');
    final res = await http.get(url, headers: _headers());
    if (res.statusCode == 200) {
      return QuizResultResponse.fromJson(jsonDecode(res.body));
    }
    throw Exception('Failed to fetch quiz result');
  }

  Future<List<dynamic>> getRecentSessions() async {
    final url = Uri.parse('$baseUrl/api/quiz/sessions');
    final res = await http.get(url, headers: _headers());
    if (res.statusCode == 200) {
      return jsonDecode(res.body);
    }
    return [];
  }

  // --------------------------------------------------------------------------
  // PROFILE & PREFERENCES
  // --------------------------------------------------------------------------

  Future<UserStats> getStats() async {
    final url = Uri.parse('$baseUrl/api/me/stats');
    final res = await http.get(url, headers: _headers());
    if (res.statusCode == 200) {
      return UserStats.fromJson(jsonDecode(res.body));
    }
    throw Exception('Failed to fetch user stats');
  }

  Future<UserPreferences> getPreferences() async {
    final url = Uri.parse('$baseUrl/api/me/preferences');
    final res = await http.get(url, headers: _headers());
    if (res.statusCode == 200) {
      return UserPreferences.fromJson(jsonDecode(res.body));
    }
    throw Exception('Failed to fetch preferences');
  }

  Future<UserPreferences> updatePreferences(UserPreferences prefs) async {
    final url = Uri.parse('$baseUrl/api/me/preferences');
    final res = await http.put(
      url,
      headers: _headers(),
      body: jsonEncode(prefs.toJson()),
    );
    if (res.statusCode == 200) {
      return UserPreferences.fromJson(jsonDecode(res.body));
    }
    throw Exception('Failed to update preferences');
  }

  Future<void> updateTargetExam(String targetExamId) async {
    final url = Uri.parse('$baseUrl/api/me/target-exam');
    final res = await http.put(
      url,
      headers: _headers(),
      body: jsonEncode({'targetExamId': targetExamId}),
    );
    if (res.statusCode != 200) {
      throw Exception('Failed to update target exam');
    }
  }
}
