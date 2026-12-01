import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lagun_mobile/services/directorio_usuarios.dart';
import 'package:lagun_mobile/widgets/directorio_screen.dart';
import 'package:lagun_mobile/widgets/home_screen.dart';

void main() {
  for (final role in ['reader', 'writer', 'admin']) {
    testWidgets('el perfil con rol $role muestra solo sus herramientas', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: HomeScreen(
            enableExternalServices: false,
            identityFetcher: () async =>
                const HomeProfileIdentity(id: 'prueba'),
            profileFetcher: (_) async => {'role': role},
            telemetryFetcher: (_) async => null,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('PERFIL'));
      await tester.pumpAndSettle();
      expect(
        find.text('Fuentes de noticias'),
        role == 'reader' ? findsNothing : findsOneWidget,
      );
    });
  }

  testWidgets('el directorio ejecuta el CRUD local desde la interfaz', (
    tester,
  ) async {
    const channel = MethodChannel('com.lagun.lagun_mobile/usuarios');
    const ownerId = '00000000-0000-4000-8000-000000000001';
    final rows = <int, Map<String, dynamic>>{};
    final calls = <String>[];
    final messenger = tester.binding.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(channel, (call) async {
      final args = Map<String, dynamic>.from(call.arguments as Map);
      expect(args.remove('ownerId'), ownerId);
      calls.add(call.method);
      switch (call.method) {
        case 'obtenerTodos':
          return rows.values.toList();
        case 'insertar':
          rows[1] = {...args, 'id': 1};
        case 'actualizar':
          rows[args['id'] as int] = args;
        case 'eliminar':
          rows.remove(args['id']);
        default:
          fail('Método inesperado: ${call.method}');
      }
      return null;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    await tester.pumpWidget(
      const MaterialApp(
        home: DirectorioScreen(directorio: DirectorioUsuarios(ownerId)),
      ),
    );

    await tester.tap(find.text('VER usuarios'));
    await tester.pumpAndSettle();
    expect(find.text('Todavía no hay fuentes registradas.'), findsOneWidget);
    expect(calls, ['obtenerTodos']);
    await tester.tap(find.text('Registrar fuente'));
    await tester.pumpAndSettle();

    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), 'Ana');
    await tester.enterText(fields.at(1), '20');
    await tester.enterText(fields.at(2), 'Diseño');
    await tester.enterText(fields.at(3), 'ana@example.test');
    await tester.tap(find.text('Guardar'));
    await tester.pumpAndSettle();
    expect(find.text('Ana'), findsOneWidget);
    expect(rows[1]?['correo'], 'ana@example.test');

    await tester.tap(find.text('Ana'));
    await tester.pumpAndSettle();
    await tester.enterText(fields.at(2), 'Periodismo');
    await tester.tap(find.text('Guardar'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Periodismo'), findsOneWidget);
    expect(rows[1]?['profesion'], 'Periodismo');

    await tester.tap(find.byTooltip('Eliminar a Ana'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Eliminar'));
    await tester.pumpAndSettle();
    expect(find.text('Ana'), findsNothing);
    expect(rows, isEmpty);
    expect(calls, [
      'obtenerTodos',
      'insertar',
      'obtenerTodos',
      'actualizar',
      'obtenerTodos',
      'eliminar',
      'obtenerTodos',
    ]);
  });
}
