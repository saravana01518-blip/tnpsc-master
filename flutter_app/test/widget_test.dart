import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:tnpsc_master/main.dart';
import 'package:tnpsc_master/providers/app_state.dart';

void main() {
  testWidgets('TnpscApp smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(
      ChangeNotifierProvider(
        create: (_) => AppState(),
        child: const TnpscApp(),
      ),
    );
    expect(find.byType(TnpscApp), findsOneWidget);
  });
}
