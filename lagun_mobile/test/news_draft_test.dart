import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:image_picker/image_picker.dart';
import 'package:lagun_mobile/services/news_draft_service.dart';
import 'package:lagun_mobile/widgets/news_draft_screen.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

void main() {
  const category = (id: 'category-1', name: 'Tecnología');
  final photo = base64Decode(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/'
    '2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/'
    '8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCagLA7/9k=',
  );

  testWidgets('conserva la foto y el texto si falla el guardado', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(420, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    var attempts = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () async {
                final saved = await Navigator.of(context)
                    .push<NewsPublicationStatus>(
                      MaterialPageRoute(
                        builder: (_) => NewsDraftScreen(
                          capturePhoto: () async => XFile.fromData(photo),
                          loadCategories: () async => [category],
                          saveArticle:
                              (
                                title,
                                content,
                                bytes, {
                                required categoryId,
                                required status,
                              }) async {
                                expect(title, 'Noticia de prueba');
                                expect(content, 'Contenido con foto');
                                expect(bytes, photo);
                                expect(categoryId, category.id);
                                expect(status, NewsPublicationStatus.published);
                                if (++attempts == 1) {
                                  throw const NewsDraftException(
                                    'Error de prueba',
                                  );
                                }
                              },
                        ),
                      ),
                    );
                expect(saved, NewsPublicationStatus.published);
              },
              child: const Text('Abrir editor'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('Abrir editor'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byType(TextFormField).first,
      ' Noticia de prueba ',
    );
    await tester.enterText(
      find.byType(TextFormField).last,
      'Contenido con foto',
    );
    expect(find.text('Guardar borrador'), findsOneWidget);
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text(category.name).last);
    await tester.pumpAndSettle();
    await tester.tap(
      find.byType(DropdownButtonFormField<NewsPublicationStatus>),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Publicado').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Tomar foto'));
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Vista previa de la portada'), findsOneWidget);

    final save = find.text('Publicar noticia');
    await tester.ensureVisible(save);
    await tester.tap(save);
    await tester.pumpAndSettle();
    expect(find.text('Error de prueba'), findsOneWidget);
    expect(find.bySemanticsLabel('Vista previa de la portada'), findsOneWidget);

    await tester.ensureVisible(save);
    await tester.tap(save);
    await tester.pumpAndSettle();
    expect(find.text('Abrir editor'), findsOneWidget);
    expect(attempts, 2);
  });

  testWidgets('maneja la cancelación y el permiso de cámara denegado', (
    tester,
  ) async {
    var attempts = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: NewsDraftScreen(
          loadCategories: () async => [category],
          capturePhoto: () async {
            if (++attempts == 1) return null;
            throw PlatformException(code: 'camera_access_denied');
          },
          saveArticle:
              (_, _, _, {required categoryId, required status}) async =>
                  fail('No se debe guardar sin foto'),
        ),
      ),
    );
    final camera = find.text('Tomar foto');
    await tester.tap(camera);
    await tester.pumpAndSettle();
    expect(find.byType(Image), findsNothing);
    await tester.tap(camera);
    await tester.pumpAndSettle();
    expect(
      find.text('Permite el acceso a la cámara en los ajustes del teléfono.'),
      findsOneWidget,
    );
  });

  for (final status in NewsPublicationStatus.values) {
    test(
      'valida el rol y recupera una noticia en estado ${status.name}',
      () async {
        const userId = '00000000-0000-4000-8000-000000000001';
        Map<String, dynamic>? draft;
        var role = 'reader';
        var uploads = 0;
        var inserts = 0;
        final client = SupabaseClient(
          'https://example.supabase.co',
          'public-test-key',
          httpClient: MockClient((request) async {
            http.Response jsonResponse(Object value, [int status = 200]) =>
                http.Response(
                  jsonEncode(value),
                  status,
                  request: request,
                  headers: {'content-type': 'application/json'},
                );
            final path = request.url.path;
            if (path == '/auth/v1/token') {
              return jsonResponse({
                'access_token': 'test-token',
                'token_type': 'bearer',
                'user': {'id': userId, 'app_metadata': <String, dynamic>{}},
              });
            }
            if (path == '/rest/v1/profiles') {
              expect(request.url.queryParameters['id'], 'eq.$userId');
              return jsonResponse([
                {'role': role, 'is_active': true},
              ]);
            }
            if (path == '/rest/v1/news_categories') {
              expect(
                request.url.queryParameters['order'],
                startsWith('name.asc'),
              );
              return jsonResponse([
                {'id': category.id, 'name': category.name},
              ]);
            }
            if (path.startsWith('/storage/v1/object/media/news/')) {
              uploads++;
              expect(request.method, 'POST');
              expect(path, endsWith('.jpg'));
              expect(latin1.decode(request.bodyBytes), contains('image/jpeg'));
              return jsonResponse({'Key': path}, 200);
            }
            expect(path, '/rest/v1/news_articles');
            if (request.method == 'GET') {
              expect(request.url.queryParameters['author_id'], 'eq.$userId');
              expect(request.url.queryParameters['id'], 'eq.${draft!['id']}');
              return jsonResponse([draft]);
            }
            final payload = jsonDecode(request.body) as Map<String, dynamic>;
            if (++inserts == 1) {
              draft = payload;
              return jsonResponse({'message': 'Respuesta perdida'}, 502);
            }
            expect(
              payload..remove('published_at'),
              {...draft!}..remove('published_at'),
            );
            return jsonResponse({'code': '23505', 'message': 'Duplicate'}, 409);
          }),
        );
        addTearDown(client.dispose);
        await client.auth.signInWithPassword(
          email: 'writer@example.test',
          password: 'test-password',
        );
        final service = NewsDraftService(client, userId);
        expect(await service.loadCategories(), [category]);
        Future<void> save() => service.save(
          'Una noticia',
          'Contenido',
          photo,
          categoryId: category.id,
          status: status,
        );
        await expectLater(save(), throwsA(isA<NewsDraftException>()));
        expect(uploads, 0);

        role = 'writer';
        await expectLater(save(), throwsA(isA<PostgrestException>()));
        await save();
        expect(uploads, 1);
        expect(inserts, 2);
        expect(draft!['status'], status.name);
        expect(draft!['category_id'], category.id);
        if (status == NewsPublicationStatus.published) {
          expect(
            DateTime.parse(draft!['published_at'] as String).isUtc,
            isTrue,
          );
        } else {
          expect(draft, isNot(contains('published_at')));
        }
        expect(draft!['author_id'], userId);
        expect(
          draft!['cover_image_url'],
          startsWith(
            'https://example.supabase.co/storage/v1/object/public/media/news/',
          ),
        );
      },
    );
  }
}
