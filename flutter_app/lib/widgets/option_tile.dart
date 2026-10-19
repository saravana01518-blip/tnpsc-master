import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import 'bilingual_text.dart';

class OptionTile extends StatelessWidget {
  final int index;
  final String textEn;
  final String textTa;
  final bool isSelected;
  final bool? isCorrect; // null = unrevealed, true = correct, false = wrong
  final VoidCallback? onTap;

  const OptionTile({
    super.key,
    required this.index,
    required this.textEn,
    required this.textTa,
    this.isSelected = false,
    this.isCorrect,
    this.onTap,
  });

  String get _letter {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    return index < letters.length ? letters[index] : '${index + 1}';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    Color bgColor;
    Color borderColor;
    Color letterBg;
    Color letterColor;

    if (isCorrect == true) {
      bgColor = AppColors.correctGreen.withOpacity(0.12);
      borderColor = AppColors.correctGreen;
      letterBg = AppColors.correctGreen;
      letterColor = Colors.white;
    } else if (isCorrect == false && isSelected) {
      bgColor = AppColors.wrongRed.withOpacity(0.12);
      borderColor = AppColors.wrongRed;
      letterBg = AppColors.wrongRed;
      letterColor = Colors.white;
    } else if (isSelected) {
      bgColor = AppColors.orange.withOpacity(0.10);
      borderColor = AppColors.orange;
      letterBg = AppColors.orange;
      letterColor = Colors.white;
    } else {
      bgColor = isDark ? AppColors.darkCardBg : AppColors.lightCardBg;
      borderColor = isDark ? AppColors.darkCardBorder : AppColors.lightCardBorder;
      letterBg = isDark ? AppColors.darkChipBg : AppColors.lightChipBg;
      letterColor = isDark ? AppColors.darkNavyInk : AppColors.navy2;
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: 12.0),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: bgColor,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: borderColor, width: isSelected || isCorrect != null ? 1.8 : 1.0),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                    color: letterBg,
                    shape: BoxShape.circle,
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    _letter,
                    style: TextStyle(
                      color: letterColor,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: 4.0),
                    child: BilingualText(
                      textEn: textEn,
                      textTa: textTa,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w500,
                        color: isDark ? AppColors.darkText : AppColors.lightText,
                      ),
                    ),
                  ),
                ),
                if (isCorrect == true)
                  const Padding(
                    padding: EdgeInsets.only(top: 4.0, left: 8.0),
                    child: Icon(Icons.check_circle_rounded, color: AppColors.correctGreen, size: 22),
                  )
                else if (isCorrect == false && isSelected)
                  const Padding(
                    padding: EdgeInsets.only(top: 4.0, left: 8.0),
                    child: Icon(Icons.cancel_rounded, color: AppColors.wrongRed, size: 22),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
