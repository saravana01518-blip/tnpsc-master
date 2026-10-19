import 'package:flutter/material.dart';
import '../../models/quiz.dart';
import '../../theme/app_colors.dart';
import '../../widgets/bilingual_text.dart';

class ResultScreen extends StatelessWidget {
  final QuizResultResponse result;

  const ResultScreen({super.key, required this.result});

  String _formatTime(int seconds) {
    final m = seconds ~/ 60;
    final s = seconds % 60;
    return '${m}m ${s}s';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Quiz Results / தேர்வு முடிவு'),
        leading: IconButton(
          icon: const Icon(Icons.close_rounded),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(18.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Score Banner
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(22.0),
                  child: Column(
                    children: [
                      Center(
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            SizedBox(
                              width: 110,
                              height: 110,
                              child: CircularProgressIndicator(
                                value: result.accuracyPct / 100,
                                strokeWidth: 10,
                                backgroundColor: isDark ? AppColors.darkTrackBg : AppColors.lightTrackBg,
                                valueColor: AlwaysStoppedAnimation<Color>(
                                  result.accuracyPct >= 70
                                      ? AppColors.correctGreen
                                      : (result.accuracyPct >= 40 ? AppColors.orange : AppColors.wrongRed),
                                ),
                              ),
                            ),
                            Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  '${result.accuracyPct}%',
                                  style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800),
                                ),
                                const Text(
                                  'Accuracy',
                                  style: TextStyle(fontSize: 11, color: AppColors.lightMuted2),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 22),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceAround,
                        children: [
                          _buildStatColumn('Correct', '${result.correct}', AppColors.correctGreen),
                          _buildStatColumn('Wrong', '${result.wrong}', AppColors.wrongRed),
                          _buildStatColumn('Skipped', '${result.skipped}', AppColors.lightMuted2),
                          _buildStatColumn('Time', _formatTime(result.timeTakenSecs), AppColors.navy),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),

              // Topic Mastery Section
              if (result.topics.isNotEmpty) ...[
                const Text(
                  'Topic Breakdown / தலைப்பு வாரியான மதிப்பீடு',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 10),
                ...result.topics.map((t) {
                  return Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                BilingualText(
                                  textEn: t.nameEn,
                                  textTa: t.nameTa,
                                  style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${t.correct}/${t.total} Correct',
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: isDark ? AppColors.darkMuted1 : AppColors.lightMuted1,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '${t.accuracyPct}%',
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 15,
                              color: t.accuracyPct >= 70 ? AppColors.correctGreen : AppColors.orange,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }),
                const SizedBox(height: 18),
              ],

              // Answer Review Section
              const Text(
                'Review Answers / வினாக்கள் ஆய்வு',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 10),
              ...List.generate(result.review.length, (idx) {
                final q = result.review[idx];
                return Card(
                  margin: const EdgeInsets.only(bottom: 14),
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: AppColors.navy.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                'Q${idx + 1}',
                                style: const TextStyle(
                                  color: AppColors.navy,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 12,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: BilingualText(
                                textEn: q.textEn,
                                textTa: q.textTa,
                                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        ...q.opts.map((opt) {
                          final isUserChoice = opt.id == q.selectedOptionId;
                          final isCorrectOpt = opt.ok == true;

                          Color border = Colors.transparent;
                          Color bg = Colors.transparent;
                          IconData? icon;
                          Color iconColor = Colors.transparent;

                          if (isCorrectOpt) {
                            border = AppColors.correctGreen;
                            bg = AppColors.correctGreen.withOpacity(0.1);
                            icon = Icons.check_circle_rounded;
                            iconColor = AppColors.correctGreen;
                          } else if (isUserChoice && !isCorrectOpt) {
                            border = AppColors.wrongRed;
                            bg = AppColors.wrongRed.withOpacity(0.1);
                            icon = Icons.cancel_rounded;
                            iconColor = AppColors.wrongRed;
                          }

                          return Container(
                            margin: const EdgeInsets.only(bottom: 6),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                            decoration: BoxDecoration(
                              color: bg,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: border, width: 1.2),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: BilingualText(
                                    textEn: opt.textEn,
                                    textTa: opt.textTa,
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: isCorrectOpt || isUserChoice ? FontWeight.w600 : FontWeight.w400,
                                    ),
                                  ),
                                ),
                                if (icon != null) Icon(icon, color: iconColor, size: 18),
                              ],
                            ),
                          );
                        }),
                        if (q.expEn != null) ...[
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: isDark ? AppColors.darkChipBg : AppColors.lightChipBg,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Explanation / விளக்கம்:',
                                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(height: 4),
                                BilingualText(
                                  textEn: q.expEn!,
                                  textTa: q.expTa ?? '',
                                  style: const TextStyle(fontSize: 12),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              }),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Back to Dashboard / முகப்புக்கு செல்க'),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStatColumn(String label, String value, Color color) {
    return Column(
      children: [
        Text(value, style: TextStyle(color: color, fontSize: 18, fontWeight: FontWeight.w800)),
        const SizedBox(height: 2),
        Text(label, style: const TextStyle(fontSize: 12, color: AppColors.lightMuted2)),
      ],
    );
  }
}
