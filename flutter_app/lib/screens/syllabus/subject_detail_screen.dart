import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/content.dart';
import '../../services/api_service.dart';
import '../../providers/app_state.dart';
import '../../theme/app_colors.dart';
import '../../widgets/bilingual_text.dart';
import '../quiz/quiz_screen.dart';

class SubjectDetailScreen extends StatefulWidget {
  final SubjectCard subject;

  const SubjectDetailScreen({super.key, required this.subject});

  @override
  State<SubjectDetailScreen> createState() => _SubjectDetailScreenState();
}

class _SubjectDetailScreenState extends State<SubjectDetailScreen> {
  final ApiService _api = ApiService();
  List<UnitCard> _units = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadUnits();
  }

  Future<void> _loadUnits() async {
    setState(() => _loading = true);
    try {
      final units = await _api.getUnits(widget.subject.id);
      if (mounted) {
        setState(() {
          _units = units;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _startTopicQuiz(TopicCard topic) {
    final examId = context.read<AppState>().selectedExamId;
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => QuizScreen(
          examId: examId,
          subjectId: widget.subject.id,
          topicId: topic.id,
          quizType: 'PRACTICE',
          title: topic.nameEn,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        title: BilingualText(
          textEn: widget.subject.nameEn,
          textTa: widget.subject.nameTa,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
              itemCount: _units.length,
              itemBuilder: (context, uIdx) {
                final unit = _units[uIdx];
                return Padding(
                  padding: const EdgeInsets.only(bottom: 18.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4.0, vertical: 6.0),
                        child: Row(
                          children: [
                            Container(
                              width: 6,
                              height: 18,
                              decoration: BoxDecoration(
                                color: AppColors.orange,
                                borderRadius: BorderRadius.circular(4),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '${unit.nameEn} · ${unit.nameTa}',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                                color: isDark ? AppColors.darkNavyInk : AppColors.navy,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Card(
                        child: ListView.separated(
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          itemCount: unit.topics.length,
                          separatorBuilder: (_, __) => Divider(
                            height: 1,
                            color: isDark ? AppColors.darkHairline : AppColors.lightHairline,
                          ),
                          itemBuilder: (context, tIdx) {
                            final topic = unit.topics[tIdx];
                            return ListTile(
                              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                              title: BilingualText(
                                textEn: topic.nameEn,
                                textTa: topic.nameTa,
                                style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
                              ),
                              subtitle: Text(
                                '${topic.questionCount} Questions available',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: isDark ? AppColors.darkMuted1 : AppColors.lightMuted1,
                                ),
                              ),
                              trailing: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                decoration: BoxDecoration(
                                  color: AppColors.orange.withOpacity(0.12),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: const Text(
                                  'Practice',
                                  style: TextStyle(
                                    color: AppColors.orange,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              onTap: () => _startTopicQuiz(topic),
                            );
                          },
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }
}
