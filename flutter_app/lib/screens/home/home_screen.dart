import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/app_state.dart';
import '../../models/content.dart';
import '../../services/api_service.dart';
import '../../theme/app_colors.dart';
import '../../widgets/bilingual_text.dart';
import '../syllabus/subject_detail_screen.dart';
import '../quiz/quiz_screen.dart';
import '../profile/profile_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final ApiService _api = ApiService();
  List<SubjectCard> _subjects = [];
  List<dynamic> _recentSessions = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadDashboardData();
  }

  Future<void> _loadDashboardData() async {
    setState(() => _loading = true);
    final examId = context.read<AppState>().selectedExamId;
    try {
      final subjects = await _api.getSubjects(examId);
      final recents = await _api.getRecentSessions();
      if (mounted) {
        setState(() {
          _subjects = subjects;
          _recentSessions = recents;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _startQuiz({required String quizType, String? subjectId, int? topicId}) {
    final examId = context.read<AppState>().selectedExamId;
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => QuizScreen(
          examId: examId,
          subjectId: subjectId,
          topicId: topicId,
          quizType: quizType,
        ),
      ),
    ).then((_) {
      if (mounted) {
        context.read<AppState>().refreshStats();
        _loadDashboardData();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final currentExam = state.currentExam;

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async {
            await state.refreshStats();
            await _loadDashboardData();
          },
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.symmetric(horizontal: 18.0, vertical: 14.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Top App Bar
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        CircleAvatar(
                          backgroundColor: AppColors.navy,
                          radius: 20,
                          child: Text(
                            (state.user?.fullName.isNotEmpty == true)
                                ? state.user!.fullName[0].toUpperCase()
                                : 'T',
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'வணக்கம், ${state.user?.fullName.split(' ').first ?? 'Aspirant'}!',
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                                color: isDark ? AppColors.darkNavyInk : AppColors.navy,
                              ),
                            ),
                            Text(
                              'TNPSC Master Preparation',
                              style: TextStyle(
                                fontSize: 12,
                                color: isDark ? AppColors.darkMuted1 : AppColors.lightMuted1,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    Row(
                      children: [
                        // Language mode toggle chip
                        PopupMenuButton<String>(
                          initialValue: state.languageMode,
                          tooltip: 'Change Language',
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              color: AppColors.orange.withOpacity(0.12),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: AppColors.orange.withOpacity(0.3)),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.language_rounded, size: 16, color: AppColors.orange),
                                const SizedBox(width: 4),
                                Text(
                                  state.languageMode.toUpperCase(),
                                  style: const TextStyle(
                                    color: AppColors.orange,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          onSelected: (mode) => state.setLanguageMode(mode),
                          itemBuilder: (_) => const [
                            PopupMenuItem(value: 'en', child: Text('English (EN)')),
                            PopupMenuItem(value: 'ta', child: Text('தமிழ் (TA)')),
                            PopupMenuItem(value: 'both', child: Text('இருமொழி (Both)')),
                          ],
                        ),
                        const SizedBox(width: 8),
                        IconButton(
                          icon: const Icon(Icons.settings_outlined),
                          onPressed: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(builder: (_) => const ProfileScreen()),
                            ).then((_) {
                              _loadDashboardData();
                            });
                          },
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 18),

                // Target Exam Card
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: AppColors.navy.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                'GROUP ${currentExam?.num ?? 'IV'}',
                                style: const TextStyle(
                                  color: AppColors.navy,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 12,
                                ),
                              ),
                            ),
                            DropdownButton<String>(
                              value: state.selectedExamId,
                              underline: const SizedBox(),
                              icon: const Icon(Icons.keyboard_arrow_down_rounded, color: AppColors.orange),
                              items: state.exams.map((e) {
                                return DropdownMenuItem(
                                  value: e.id,
                                  child: Text(e.nameEn, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                );
                              }).toList(),
                              onChanged: (newId) {
                                if (newId != null) {
                                  state.setSelectedExam(newId);
                                  _loadDashboardData();
                                }
                              },
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        BilingualText(
                          textEn: currentExam?.nameEn ?? 'TNPSC Exam Preparation',
                          textTa: currentExam?.nameTa ?? 'டி.என்.பி.எஸ்.சி. தேர்வுக்கான பயிற்சி',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            _buildExamStat(
                              'Questions',
                              '${currentExam?.totalQuestions ?? 0}',
                              Icons.menu_book_rounded,
                            ),
                            _buildExamStat(
                              'Attempts',
                              '${currentExam?.attemptsCount ?? 0}',
                              Icons.history_rounded,
                            ),
                            _buildExamStat(
                              'Accuracy',
                              '${currentExam?.accuracyPct ?? 0}%',
                              Icons.speed_rounded,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // Daily Challenge & Streak Banner
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [AppColors.navy, AppColors.navy2],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.navy.withOpacity(0.2),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.orange.withOpacity(0.2),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.local_fire_department_rounded, color: AppColors.orange, size: 28),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Text(
                                  'Daily Challenge',
                                  style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16),
                                ),
                                const SizedBox(width: 8),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: AppColors.orange,
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    '${state.stats?.streakDays ?? 0} DAY STREAK',
                                    style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 2),
                            const Text(
                              'தினசரி 10 வினாக்கள் பயிற்சி செய்து திறனை மேம்படுத்துங்கள்',
                              style: TextStyle(color: Colors.white70, fontSize: 12),
                            ),
                          ],
                        ),
                      ),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.orange,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                          minimumSize: Size.zero,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        onPressed: () => _startQuiz(quizType: 'DAILY_CHALLENGE'),
                        child: const Text('Start / தொடங்கு', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // Quick Mode Actions
                Row(
                  children: [
                    Expanded(
                      child: _buildActionTile(
                        title: 'Mock Test',
                        subtitle: 'முழு தேர்வு',
                        icon: Icons.timer_outlined,
                        color: AppColors.navy,
                        onTap: () => _startQuiz(quizType: 'MOCK_TEST'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _buildActionTile(
                        title: 'PYQ Papers',
                        subtitle: 'முந்தைய வினாக்கள்',
                        icon: Icons.auto_stories_outlined,
                        color: AppColors.orange,
                        onTap: () => _startQuiz(quizType: 'PYQ'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 22),

                // Subjects Section
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Syllabus & Subjects / பாடங்கள்',
                      style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                    ),
                    Text(
                      '${_subjects.length} Subjects',
                      style: TextStyle(
                        fontSize: 13,
                        color: isDark ? AppColors.darkMuted1 : AppColors.lightMuted1,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),

                if (_loading)
                  const Center(
                    child: Padding(
                      padding: EdgeInsets.all(32.0),
                      child: CircularProgressIndicator(),
                    ),
                  )
                else
                  ListView.separated(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: _subjects.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, i) {
                      final s = _subjects[i];
                      return Card(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => SubjectDetailScreen(subject: s),
                              ),
                            ).then((_) => _loadDashboardData());
                          },
                          child: Padding(
                            padding: const EdgeInsets.all(16.0),
                            child: Row(
                              children: [
                                Container(
                                  width: 44,
                                  height: 44,
                                  decoration: BoxDecoration(
                                    color: (i % 2 == 0 ? AppColors.navy : AppColors.orange).withOpacity(0.12),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Icon(
                                    Icons.menu_book_rounded,
                                    color: i % 2 == 0 ? AppColors.navy : AppColors.orange,
                                    size: 22,
                                  ),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      BilingualText(
                                        textEn: s.nameEn,
                                        textTa: s.nameTa,
                                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        '${s.topicsCount} Topics · ${s.questionCount} Questions',
                                        style: TextStyle(
                                          fontSize: 12,
                                          color: isDark ? AppColors.darkMuted1 : AppColors.lightMuted1,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const Icon(Icons.arrow_forward_ios_rounded, size: 16, color: AppColors.lightMuted3),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                if (_recentSessions.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  const Text(
                    'Recent Activity / சமீபத்திய முயற்சிகள்',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 10),
                  ..._recentSessions.take(3).map((sess) {
                    final acc = sess['accuracyPct'] ?? 0;
                    return Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: (acc >= 70 ? AppColors.correctGreen : AppColors.orange).withOpacity(0.12),
                          child: Icon(
                            acc >= 70 ? Icons.check_circle_rounded : Icons.history_rounded,
                            color: acc >= 70 ? AppColors.correctGreen : AppColors.orange,
                          ),
                        ),
                        title: Text('${sess['quizType']} Attempt', style: const TextStyle(fontWeight: FontWeight.w600)),
                        subtitle: Text('${sess['correct']}/${sess['totalQuestions']} Correct'),
                        trailing: Text(
                          '$acc%',
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: acc >= 70 ? AppColors.correctGreen : AppColors.orange,
                          ),
                        ),
                      ),
                    );
                  }),
                ],
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildExamStat(String label, String value, IconData icon) {
    return Expanded(
      child: Row(
        children: [
          Icon(icon, size: 16, color: AppColors.orange),
          const SizedBox(width: 6),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(value, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
              Text(label, style: const TextStyle(fontSize: 11, color: AppColors.lightMuted2)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildActionTile({
    required String title,
    required String subtitle,
    required IconData icon,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: color.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: color, size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                    Text(subtitle, style: const TextStyle(fontSize: 11, color: AppColors.lightMuted2)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
