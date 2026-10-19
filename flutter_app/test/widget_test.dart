import 'package:flutter_test/flutter_test.dart';
import 'package:tnpsc_master/main.dart';

void main() {
  testWidgets('TnpscApp smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const TnpscApp());
    expect(find.byType(TnpscApp), findsOneWidget);
  });
}
