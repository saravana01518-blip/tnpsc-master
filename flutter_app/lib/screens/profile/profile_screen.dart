import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/app_state.dart';
import '../../theme/app_colors.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  String _formatTime(int seconds) {
    final hours = seconds ~/ 3600;
    final mins = (seconds % 3600) ~/ 60;
    if (hours > 0) return '${hours}h ${mins}m';
    return '${mins}m';
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final user = state.user;
    final stats = state.stats;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Profile & Settings / சுயவிவரம்'),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 18.0, vertical: 12.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // User Card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18.0),
                  child: Row(
                    children: [
                      CircleAvatar(
                        backgroundColor: AppColors.navy,
                        radius: 28,
                        child: Text(
                          (user?.fullName.isNotEmpty == true) ? user!.fullName[0].toUpperCase() : 'T',
                          style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w700),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user?.fullName ?? 'Aspirant',
                              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              user?.email ?? '',
                              style: TextStyle(
                                fontSize: 13,
                                color: isDark ? AppColors.darkMuted1 : AppColors.lightMuted1,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              'Mobile: ${user?.mobile ?? ''}',
                              style: TextStyle(
                                fontSize: 12,
                                color: isDark ? AppColors.darkMuted2 : AppColors.lightMuted2,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),

              // Study Statistics
              const Text(
                'Learning Stats / கற்றல் புள்ளிவிவரங்கள்',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _buildMetricTile(
                      'Streak',
                      '${stats?.streakDays ?? 0} Days',
                      Icons.local_fire_department_rounded,
                      AppColors.orange,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricTile(
                      'Quizzes Done',
                      '${stats?.totalQuizzes ?? 0}',
                      Icons.quiz_rounded,
                      AppColors.navy,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _buildMetricTile(
                      'Accuracy',
                      '${stats?.accuracyPct ?? 0}%',
                      Icons.gps_fixed_rounded,
                      AppColors.correctGreen,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricTile(
                      'Study Time',
                      _formatTime(stats?.totalTimeSpentSecs ?? 0),
                      Icons.access_time_rounded,
                      AppColors.navy2,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),

              // Preferences Settings
              const Text(
                'Preferences / விருப்பத்தேர்வுகள்',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 10),
              Card(
                child: Column(
                  children: [
                    // Language Mode Picker
                    ListTile(
                      title: const Text('Language Mode / மொழி'),
                      subtitle: Text(
                        state.languageMode == 'en'
                            ? 'English'
                            : (state.languageMode == 'ta' ? 'தமிழ்' : 'Bilingual (Both)'),
                      ),
                      trailing: SegmentedButton<String>(
                        segments: const [
                          ButtonSegment(value: 'en', label: Text('EN')),
                          ButtonSegment(value: 'ta', label: Text('TA')),
                          ButtonSegment(value: 'both', label: Text('Both')),
                        ],
                        selected: {state.languageMode},
                        onSelectionChanged: (set) {
                          if (set.isNotEmpty) state.setLanguageMode(set.first);
                        },
                      ),
                    ),
                    Divider(height: 1, color: isDark ? AppColors.darkHairline : AppColors.lightHairline),

                    // Dark Mode Toggle
                    SwitchListTile(
                      title: const Text('Dark Mode / இரவு முறை'),
                      subtitle: const Text('Sleek dark theme for late night study'),
                      value: state.isDarkMode,
                      activeColor: AppColors.orange,
                      onChanged: (val) => state.toggleDarkMode(val),
                    ),
                    Divider(height: 1, color: isDark ? AppColors.darkHairline : AppColors.lightHairline),

                    // Target Exam Selector
                    ListTile(
                      title: const Text('Target Exam / இலக்கு தேர்வு'),
                      subtitle: Text(state.currentExam?.nameEn ?? 'TNPSC Group 4'),
                      trailing: DropdownButton<String>(
                        value: state.selectedExamId,
                        underline: const SizedBox(),
                        items: state.exams.map((e) {
                          return DropdownMenuItem(value: e.id, child: Text(e.num));
                        }).toList(),
                        onChanged: (id) {
                          if (id != null) state.setSelectedExam(id);
                        },
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // Sign Out Button
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 50),
                  foregroundColor: AppColors.wrongRed,
                  side: BorderSide(color: AppColors.wrongRed.withOpacity(0.4)),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                icon: const Icon(Icons.logout_rounded, size: 20),
                label: const Text('Sign Out / வெளியேறுக', style: TextStyle(fontWeight: FontWeight.w700)),
                onPressed: () async {
                  await state.logout();
                  if (context.mounted) Navigator.pop(context);
                },
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMetricTile(String title, String value, IconData icon, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14.0),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: color.withOpacity(0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, color: color, size: 22),
            ),
            const SizedBox(width: 12),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(value, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                const SizedBox(height: 1),
                Text(title, style: const TextStyle(fontSize: 11, color: AppColors.lightMuted2)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
