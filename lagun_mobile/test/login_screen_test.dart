import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lagun_mobile/auth/login_screen.dart';
import 'package:lagun_mobile/auth/platform_session.dart';
import 'package:lagun_mobile/auth/register_screen.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const loginError =
    'NO SE PUDO INICIAR SESIÓN. VERIFICA TUS DATOS E INTÉNTALO DE NUEVO.';

void main() {
  Future<void> fillLogin(
    WidgetTester tester, {
    String email = 'usuario@lagun.test',
    String password = 'ClaveSegura123',
  }) async {
    await tester.enterText(find.byType(TextField).at(0), email);

    await tester.enterText(find.byType(TextField).at(1), password);
  }

  Future<void> pressLogin(WidgetTester tester) async {
    await tester.tap(find.text('INICIAR SESIÓN'));
    await tester.pump();
  }

  group('White Box - Inicio de sesión', () {
    testWidgets('WB-58: el formulario muestra los campos requeridos', (
      tester,
    ) async {
      await tester.pumpWidget(const MaterialApp(home: LoginScreen()));

      expect(find.byType(TextField), findsNWidgets(2));
      expect(find.text('Correo electrónico'), findsOneWidget);
      expect(find.text('Contraseña'), findsOneWidget);
      expect(find.text('INICIAR SESIÓN'), findsOneWidget);
    });

    testWidgets('WB-59: la contraseña permanece oculta', (tester) async {
      await tester.pumpWidget(const MaterialApp(home: LoginScreen()));

      final passwordField = tester.widget<TextField>(
        find.byType(TextField).at(1),
      );

      expect(passwordField.obscureText, isTrue);
    });

    testWidgets('WB-60: permite navegar al registro', (tester) async {
      await tester.pumpWidget(const MaterialApp(home: LoginScreen()));

      await tester.tap(find.text('¿No tienes cuenta? Regístrate'));

      await tester.pumpAndSettle();

      expect(find.byType(RegisterScreen), findsOneWidget);
      expect(find.text('REGISTRARSE'), findsOneWidget);
    });

    testWidgets('WB-61: permite regresar desde registro al inicio de sesión', (
      tester,
    ) async {
      await tester.pumpWidget(const MaterialApp(home: LoginScreen()));

      await tester.tap(find.text('¿No tienes cuenta? Regístrate'));
      await tester.pumpAndSettle();

      expect(find.byType(RegisterScreen), findsOneWidget);

      await tester.tap(find.text('¿Ya tienes cuenta? Inicia sesión'));
      await tester.pumpAndSettle();

      expect(find.byType(LoginScreen), findsOneWidget);
      expect(find.byType(RegisterScreen), findsNothing);
    });

    testWidgets('WB-62: autenticación correcta y navegación', (tester) async {
      var calls = 0;
      String? receivedEmail;
      String? receivedPassword;

      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator:
                ({required String email, required String password}) async {
                  calls++;
                  receivedEmail = email;
                  receivedPassword = password;
                  return true;
                },
            authenticatedHomeBuilder: (_) => const Scaffold(
              body: Center(child: Text('INICIO CORRECTO DE PRUEBA')),
            ),
          ),
        ),
      );

      await fillLogin(tester, email: '  usuario@lagun.test  ');

      await pressLogin(tester);
      await tester.pumpAndSettle();

      expect(calls, 1);
      expect(receivedEmail, 'usuario@lagun.test');
      expect(receivedPassword, 'ClaveSegura123');

      expect(find.text('INICIO CORRECTO DE PRUEBA'), findsOneWidget);

      expect(find.byType(LoginScreen), findsNothing);
    });

    testWidgets('WB-63: credenciales rechazadas por Supabase', (tester) async {
      const detalleServidor = 'Credenciales incorrectas: detalle interno';
      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator:
                ({required String email, required String password}) async {
                  throw const AuthException(detalleServidor);
                },
          ),
        ),
      );

      await fillLogin(tester);
      await pressLogin(tester);
      await tester.pumpAndSettle();

      expect(find.text(loginError), findsOneWidget);
      expect(find.textContaining(detalleServidor), findsNothing);

      expect(find.byType(LoginScreen), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });

    testWidgets('WB-64: maneja un error inesperado de conexión', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator:
                ({required String email, required String password}) async {
                  throw Exception('Sin conexión de prueba');
                },
          ),
        ),
      );

      await fillLogin(tester);
      await pressLogin(tester);
      await tester.pumpAndSettle();

      expect(find.text(loginError), findsOneWidget);

      expect(find.byType(LoginScreen), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });

    testWidgets('WB-65: rechaza autenticación sin sesión válida', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator:
                ({required String email, required String password}) async {
                  return false;
                },
          ),
        ),
      );

      await fillLogin(tester);
      await pressLogin(tester);
      await tester.pumpAndSettle();

      expect(find.text(loginError), findsOneWidget);

      expect(find.byType(LoginScreen), findsOneWidget);
    });

    testWidgets('WB-66: bloquea envíos mientras autentica', (tester) async {
      final pendingAuthentication = Completer<bool>();
      var calls = 0;

      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator: ({required String email, required String password}) {
              calls++;
              return pendingAuthentication.future;
            },
          ),
        ),
      );

      await fillLogin(tester);
      await pressLogin(tester);

      expect(calls, 1);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      final loginButton = tester.widget<ElevatedButton>(
        find.byType(ElevatedButton),
      );

      expect(loginButton.onPressed, isNull);

      final registerButton = tester.widget<TextButton>(
        find.ancestor(
          of: find.text('¿No tienes cuenta? Regístrate'),
          matching: find.byType(TextButton),
        ),
      );

      expect(registerButton.onPressed, isNull);

      pendingAuthentication.complete(false);

      await tester.pumpAndSettle();

      expect(calls, 1);
      expect(find.byType(CircularProgressIndicator), findsNothing);

      expect(find.text(loginError), findsOneWidget);
    });

    testWidgets('rechaza entradas inválidas antes de contactar a Supabase', (
      tester,
    ) async {
      var calls = 0;
      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator: ({required email, required password}) async {
              calls++;
              return false;
            },
          ),
        ),
      );

      for (final entrada in [
        (email: '   ', password: 'ClaveSegura123'),
        (email: 'usuario@lagun.test', password: ''),
        (email: 'correo-incompleto', password: 'ClaveSegura123'),
        (email: '${'x' * 254}@lagun.test', password: 'ClaveSegura123'),
        (email: 'usuario@lagun.test', password: 'x' * 129),
      ]) {
        await fillLogin(
          tester,
          email: entrada.email,
          password: entrada.password,
        );
        await pressLogin(tester);
      }
      expect(calls, 0);
      expect(
        find.text('REVISA EL FORMATO DEL CORREO Y LA LONGITUD DE LOS CAMPOS.'),
        findsOneWidget,
      );
    });

    testWidgets('delega la validación de claves antiguas sin alterarlas', (
      tester,
    ) async {
      String? received;
      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator: ({required email, required password}) async {
              received = password;
              return false;
            },
          ),
        ),
      );
      await fillLogin(tester, password: ' abcde ');
      await pressLogin(tester);
      expect(received, ' abcde ');
    });

    testWidgets('muestra el rechazo si ya existe una sesión móvil', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: LoginScreen(
            authenticator: ({required email, required password}) async =>
                throw const MobileSessionOccupied(),
          ),
        ),
      );
      await fillLogin(tester);
      await pressLogin(tester);
      await tester.pumpAndSettle();

      expect(find.text(MobileSessionOccupied.message), findsOneWidget);
      expect(find.byType(LoginScreen), findsOneWidget);
    });
  });
}
