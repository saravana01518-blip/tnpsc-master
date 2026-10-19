import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:google_fonts/google_fonts.dart';
import '../providers/app_state.dart';

class BilingualText extends StatelessWidget {
  final String textEn;
  final String textTa;
  final TextStyle? style;
  final TextStyle? tamilStyle;
  final TextAlign? textAlign;
  final int? maxLines;
  final TextOverflow? overflow;

  const BilingualText({
    super.key,
    required this.textEn,
    required this.textTa,
    this.style,
    this.tamilStyle,
    this.textAlign,
    this.maxLines,
    this.overflow,
  });

  @override
  Widget build(BuildContext context) {
    final mode = context.watch<AppState>().languageMode;

    if (mode == 'ta') {
      return Text(
        textTa,
        style: GoogleFonts.notoSansTamil(
          textStyle: tamilStyle ?? style,
          height: 1.45,
        ),
        textAlign: textAlign,
        maxLines: maxLines,
        overflow: overflow,
      );
    }

    if (mode == 'both') {
      return Column(
        crossAxisAlignment:
            textAlign == TextAlign.center ? CrossAxisAlignment.center : CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            textEn,
            style: style,
            textAlign: textAlign,
            maxLines: maxLines,
            overflow: overflow,
          ),
          const SizedBox(height: 4),
          Text(
            textTa,
            style: GoogleFonts.notoSansTamil(
              textStyle: (tamilStyle ?? style)?.copyWith(
                fontSize: (style?.fontSize ?? 14) * 0.95,
                color: (style?.color ?? Colors.black87).withOpacity(0.85),
              ),
              height: 1.45,
            ),
            textAlign: textAlign,
            maxLines: maxLines,
            overflow: overflow,
          ),
        ],
      );
    }

    // Default 'en'
    return Text(
      textEn,
      style: style,
      textAlign: textAlign,
      maxLines: maxLines,
      overflow: overflow,
    );
  }
}
