import 'dart:async';
import 'package:flutter/material.dart';
import '../../services/api_service.dart';
import '../../models/quiz.dart';
import '../../theme/app_colors.dart';
import '../../widgets/bilingual_text.dart';
import '../../widgets/option_tile.dart';
import 'result_screen.dart';

class QuizScreen extends StatefulWidget {
  final String examId;
  final String? subjectId;
  final int? topicId;
  final String quizType;
  final String? title;

  const QuizScreen({
    super.key,
    required this.examId,
    this.subjectId,
    this.topicId,
    this.quizType = 'PRACTICE',
    this.title,
  });

  @override
  State<QuizScreen> createState() => _QuizScreenState();
}

class _QuizScreenState extends State<QuizScreen> {
  final ApiService _api = ApiService();

  StartQuizResponse? _quizSession;
  int _currentIndex = 0;
  int _secondsElapsed = 0;
  Timer? _timer;
  bool _loading = true;
  String? _errorMessage;

  // Selected option per question index: index -> optionId
  final Map<int, int> _selectedAnswers = {};
  // Cached feedback per question index: index -> AnswerFeedback
  final Map<int, AnswerFeedback> _feedbackMap = {};

  @override
  void initState() {
    super.initState();
    _startSession();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _startSession() async {
    setState(() => _loading = true);
    try {
      final res = await _api.startQuiz(
        examId: widget.examId,
        subjectId: widget.subjectId,
        topicId: widget.topicId,
        quizType: widget.quizType,
      );
      if (mounted) {
        setState(() {
          _quizSession = res;
          _loading = false;
        });
        _timer = Timer.periodic(const Duration(seconds: 1), (t) {
          if (mounted) setState(() => _secondsElapsed++);
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceAll('Exception: ', '');
          _loading = false;
        });
      }
    }
  }

  Future<void> _selectOption(int optionId) async {
    if (_quizSession == null) return;
    final q = _quizSession!.questions[_currentIndex];

    // If practice mode and already answered, don't allow changing
    if (widget.quizType != 'MOCK_TEST' && _selectedAnswers.containsKey(_currentIndex)) {
      return;
    }

    setState(() {
      _selectedAnswers[_currentIndex] = optionId;
    });

    try {
      final feedback = await _api.recordAnswer(
        sessionId: _quizSession!.sessionId,
        questionId: q.id,
        optionId: optionId,
      );

      if (mounted) {
        setState(() {
          _feedbackMap[_currentIndex] = feedback;
          if (feedback.correctOptionId != null) {
            for (var o in q.opts) {
              if (o.id == feedback.correctOptionId) o.ok = true;
            }
          }
          if (feedback.expEn != null) {
            q.expEn = feedback.expEn;
            q.expTa = feedback.expTa;
            q.tipEn = feedback.tipEn;
            q.tipTa = feedback.tipTa;
          }
        });
      }
    } catch (_) {}
  }

  Future<void> _finishQuiz() async {
    if (_quizSession == null) return;
    _timer?.cancel();

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );

    try {
      final result = await _api.submitQuiz(
        sessionId: _quizSession!.sessionId,
        timeTakenSecs: _secondsElapsed,
      );
      if (mounted) {
        Navigator.pop(context); // close loading
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (_) => ResultScreen(result: result)),
        );
      }
    } catch (e) {
      if (mounted) {
        Navigator.pop(context);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Submission failed: $e')),
        );
      }
    }
  }

  String _formatTime(int seconds) {
    final m = seconds ~/ 60;
    final s = seconds % 60;
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (_loading) {
      return const Scaffold(
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(),
              SizedBox(height: 16),
              Text('Preparing your question paper...'),
            ],
          ),
        ),
      );
    }

    if (_errorMessage != null || _quizSession == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Quiz')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline_rounded, color: AppColors.wrongRed, size: 48),
                const SizedBox(height: 16),
                Text(_errorMessage ?? 'Failed to load questions'),
                const SizedBox(height: 20),
                ElevatedButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Go Back'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final questions = _quizSession!.questions;
    final currentQ = questions[_currentIndex];
    final selectedOptId = _selectedAnswers[_currentIndex];
    final feedback = _feedbackMap[_currentIndex];
    final isMock = widget.quizType == 'MOCK_TEST';

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title ?? (isMock ? 'Mock Test' : 'Quiz Practice')),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.orange.withOpacity(0.12),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                const Icon(Icons.timer_outlined, size: 16, color: AppColors.orange),
                const SizedBox(width: 4),
                Text(
                  _formatTime(_secondsElapsed),
                  style: const TextStyle(
                    color: AppColors.orange,
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            // Progress Bar
            LinearProgressIndicator(
              value: (_currentIndex + 1) / questions.length,
              backgroundColor: isDark ? AppColors.darkTrackBg : AppColors.lightTrackBg,
              valueColor: const AlwaysStoppedAnimation<Color>(AppColors.orange),
              minHeight: 4,
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(18.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Question Count and Difficulty Badges
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Question ${_currentIndex + 1} of ${questions.length}',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: isDark ? AppColors.darkMuted1 : AppColors.lightMuted1,
                          ),
                        ),
                        if (currentQ.samacheerRef != null)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                            decoration: BoxDecoration(
                              color: AppColors.navy.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              currentQ.samacheerRef!,
                              style: const TextStyle(
                                color: AppColors.navy,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 14),

                    // Question Card
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(18.0),
                        child: BilingualText(
                          textEn: currentQ.textEn,
                          textTa: currentQ.textTa,
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            height: 1.4,
                            color: isDark ? AppColors.darkText : AppColors.lightText,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Options List
                    ...List.generate(currentQ.opts.length, (optIdx) {
                      final opt = currentQ.opts[optIdx];
                      final isSelected = selectedOptId == opt.id;
                      bool? isCorrect;
                      if (!isMock && feedback != null) {
                        if (opt.id == feedback.correctOptionId) {
                          isCorrect = true;
                        } else if (isSelected) {
                          isCorrect = false;
                        }
                      }

                      return OptionTile(
                        index: optIdx,
                        textEn: opt.textEn,
                        textTa: opt.textTa,
                        isSelected: isSelected,
                        isCorrect: isCorrect,
                        onTap: () => _selectOption(opt.id),
                      );
                    }),

                    // Explanation Card in Practice Mode after answering
                    if (!isMock && feedback != null && currentQ.expEn != null) ...[
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: (feedback.isCorrect == true ? AppColors.correctGreen : AppColors.wrongRed)
                              .withOpacity(0.08),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: (feedback.isCorrect == true ? AppColors.correctGreen : AppColors.wrongRed)
                                .withOpacity(0.25),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Icon(
                                  feedback.isCorrect == true
                                      ? Icons.check_circle_outline_rounded
                                      : Icons.highlight_off_rounded,
                                  color: feedback.isCorrect == true ? AppColors.correctGreen : AppColors.wrongRed,
                                  size: 20,
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  feedback.isCorrect == true ? 'Correct! / சரியானது' : 'Incorrect / தவறானது',
                                  style: TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 14,
                                    color: feedback.isCorrect == true ? AppColors.correctGreen : AppColors.wrongRed,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            BilingualText(
                              textEn: currentQ.expEn!,
                              textTa: currentQ.expTa ?? '',
                              style: const TextStyle(fontSize: 13, height: 1.45),
                            ),
                            if (currentQ.tipEn != null) ...[
                              const SizedBox(height: 10),
                              Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: AppColors.orange.withOpacity(0.1),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Icon(Icons.lightbulb_outline_rounded, color: AppColors.orange, size: 18),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: BilingualText(
                                        textEn: 'Tip: ${currentQ.tipEn!}',
                                        textTa: 'குறிப்பு: ${currentQ.tipTa ?? currentQ.tipEn!}',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w600,
                                          color: AppColors.orange,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),

            // Bottom Navigation Actions
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: isDark ? AppColors.darkCardBg : AppColors.lightCardBg,
                border: Border(
                  top: BorderSide(
                    color: isDark ? AppColors.darkCardBorder : AppColors.lightCardBorder,
                  ),
                ),
              ),
              child: Row(
                children: [
                  if (_currentIndex > 0)
                    Expanded(
                      flex: 1,
                      child: OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(double.infinity, 48),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        onPressed: () => setState(() => _currentIndex--),
                        child: const Text('Previous'),
                      ),
                    ),
                  if (_currentIndex > 0) const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: (_currentIndex == questions.length - 1) ? AppColors.orange : AppColors.navy,
                        minimumSize: const Size(double.infinity, 48),
                      ),
                      onPressed: () {
                        if (_currentIndex < questions.length - 1) {
                          setState(() => _currentIndex++);
                        } else {
                          _finishQuiz();
                        }
                      },
                      child: Text(
                        _currentIndex == questions.length - 1 ? 'Finish & Submit / சமர்ப்பி' : 'Next / அடுத்து',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
