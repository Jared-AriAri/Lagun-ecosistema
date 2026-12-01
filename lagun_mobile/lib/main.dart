import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'auth/login_screen.dart';
import 'auth/platform_session.dart';
import 'widgets/home_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await dotenv.load(fileName: ".env");

  await Supabase.initialize(
    url: dotenv.env['SUPABASE_URL'] ?? '',
    anonKey: dotenv.env['SUPABASE_ANON_KEY'] ?? '',
    debug: false,
  );

  final client = Supabase.instance.client;
  var sessionAccepted = client.auth.currentSession != null;
  String? loginError;
  if (sessionAccepted) {
    try {
      await claimMobileSession(client).timeout(const Duration(seconds: 5));
    } on MobileSessionOccupied {
      sessionAccepted = false;
      loginError = MobileSessionOccupied.message;
      await discardMobileSession(client);
    } catch (_) {
      // Keep an already saved session available for offline startup.
      // Supabase enforces admission for protected requests when online.
    }
  }
  runApp(
    LagunMobileApp(sessionAccepted: sessionAccepted, loginError: loginError),
  );
}

class LagunMobileApp extends StatelessWidget {
  const LagunMobileApp({
    super.key,
    this.sessionAccepted = false,
    this.loginError,
  });

  final bool sessionAccepted;
  final String? loginError;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'LAGUN',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF0A0712),
        useMaterial3: true,
      ),
      home: sessionAccepted
          ? const HomeScreen()
          : LoginScreen(initialError: loginError),
    );
  }
}
