import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lagun_mobile/services/consulta_web_service.dart';
import 'package:lagun_mobile/widgets/consulta_web_screen.dart';

void main() {
  testWidgets('consulta y muestra el JSON al pulsar el botón', (tester) async {
    final response = Completer<http.Response>();
    var requests = 0;
    final service = ConsultaWebService(
      supabaseUrl: 'https://lagun.example',
      apiKey: 'public-test-key',
      client: MockClient((request) {
        requests++;
        expect(request.method, 'GET');
        expect(request.url.path, '/rest/v1/news_articles');
        expect(request.url.queryParameters['status'], 'eq.published');
        expect(request.url.queryParameters['limit'], '20');
        expect(request.url.queryParameters['title'], 'ilike.%tecnología%');
        expect(request.headers['apikey'], 'public-test-key');
        return response.future;
      }),
    );
    addTearDown(service.close);

    await tester.pumpWidget(
      MaterialApp(home: ConsultaWebScreen(consult: service.consult)),
    );
    expect(find.text('Consulta de información'), findsOneWidget);
    expect(requests, 0);
    await tester.enterText(find.byType(TextField), ' tecnología ');
    await tester.tap(find.text('CONSULTAR'));
    await tester.pump();
    expect(find.text('Consultando...'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsOneWidget);

    response.complete(
      http.Response.bytes(
        utf8.encode(
          '[{"title":"Tecnología","excerpt":"Noticias publicadas","content":"Aquí está el texto completo."}]',
        ),
        200,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Tecnología'), findsOneWidget);
    expect(find.text('Noticias publicadas'), findsOneWidget);
    expect(find.text('Consultando...'), findsNothing);
    expect(requests, 1);
    await tester.tap(find.text('Tecnología'));
    await tester.pumpAndSettle();
    expect(find.text('Aquí está el texto completo.'), findsOneWidget);
  });

  testWidgets('muestra el mensaje requerido si no hay conexión', (
    tester,
  ) async {
    final service = ConsultaWebService(
      supabaseUrl: 'https://lagun.example',
      apiKey: 'public-test-key',
      client: MockClient((_) async => throw http.ClientException('Sin red')),
    );
    addTearDown(service.close);
    await tester.pumpWidget(
      MaterialApp(home: ConsultaWebScreen(consult: service.consult)),
    );
    await tester.tap(find.text('CONSULTAR'));
    await tester.pumpAndSettle();
    expect(find.text('No fue posible obtener la información.'), findsOneWidget);
    expect(find.text('Consultando...'), findsNothing);
  });

  test('la URL modificada cambia la petición sin enviar la clave', () async {
    const alternateUrl = 'https://datos.example/noticias.json';
    final service = ConsultaWebService(
      supabaseUrl: 'https://lagun.example',
      apiKey: 'public-test-key',
      configuredUrl: alternateUrl,
      client: MockClient((request) async {
        expect(request.url.toString(), alternateUrl);
        expect(request.headers.containsKey('apikey'), isFalse);
        expect(request.followRedirects, isFalse);
        return http.Response('[{"title":"Noticia alternativa"}]', 200);
      }),
    );
    addTearDown(service.close);
    final results = await service.consult('alternativa');
    expect(results.single.article.title, 'Noticia alternativa');
    expect(results.single.excerpt, isNull);
  });
}
