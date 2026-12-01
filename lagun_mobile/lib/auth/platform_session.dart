import 'package:supabase_flutter/supabase_flutter.dart';

class MobileSessionOccupied implements Exception {
  const MobileSessionOccupied();

  static const message =
      'YA HAY UNA SESIÓN MÓVIL ACTIVA. CIÉRRALA EN EL OTRO DISPOSITIVO E INTÉNTALO DE NUEVO.';
}

Future<void> claimMobileSession(SupabaseClient client) async {
  try {
    final admitted = await client.rpc<bool>(
      'lagun_claim_platform_session',
      params: {'p_platform': 'mobile'},
    );
    if (!admitted) throw const MobileSessionOccupied();
  } on PostgrestException catch (error) {
    // Allow clients to roll out before the database migration is applied.
    if (error.code != 'PGRST202') rethrow;
  }
}

Future<void> admitNewMobileSession(SupabaseClient client) async {
  try {
    await claimMobileSession(client);
  } catch (error, stack) {
    await discardMobileSession(client);
    Error.throwWithStackTrace(error, stack);
  }
}

Future<void> discardMobileSession(SupabaseClient client) async {
  try {
    await client.auth.signOut(scope: SignOutScope.local);
  } catch (_) {
    // The server continues to reject this session's protected requests.
  }
}

Future<void> closeMobileSession(SupabaseClient client) async {
  final session = client.auth.currentSession;
  if (session == null) return;
  // Dart clears local state before calling Auth. Confirm server revocation
  // first so a failed connection doesn't leave an occupied slot behind.
  try {
    await client.auth.admin.signOut(
      session.accessToken,
      scope: SignOutScope.local,
    );
  } on AuthException catch (error) {
    if (!['401', '403', '404'].contains(error.statusCode)) rethrow;
  }
  await discardMobileSession(client);
}
