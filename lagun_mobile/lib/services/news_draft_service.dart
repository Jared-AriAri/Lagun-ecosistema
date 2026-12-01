import 'dart:typed_data';

import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:uuid/uuid.dart';

typedef NewsCategory = ({String id, String name});

enum NewsPublicationStatus {
  draft('Borrador', 'Guardar borrador', 'Borrador de noticia guardado.'),
  published('Publicado', 'Publicar noticia', 'Noticia publicada.'),
  archived('Archivado', 'Guardar como archivada', 'Noticia archivada.');

  const NewsPublicationStatus(this.label, this.action, this.confirmation);

  final String label;
  final String action;
  final String confirmation;
}

class NewsDraftException implements Exception {
  final String message;

  const NewsDraftException(this.message);
}

class NewsDraftService {
  final SupabaseClient _client;
  final String _authorId;
  final String _draftId = const Uuid().v4();
  Uint8List? _lastPhoto;
  String? _coverPath;
  bool _coverUploaded = false;

  NewsDraftService(this._client, this._authorId);

  static bool canWrite(Object? role) =>
      role == 'writer' || role == 'admin' || role == 'superadmin';

  void _requireSession() {
    if (_client.auth.currentUser?.id != _authorId) {
      throw const NewsDraftException(
        'Tu sesión cambió. Vuelve a iniciar sesión para crear la noticia.',
      );
    }
  }

  Future<List<NewsCategory>> loadCategories() async {
    _requireSession();
    final rows = await _client
        .from('news_categories')
        .select('id, name')
        .order('name', ascending: true);
    return [
      for (final row in rows)
        (id: row['id'] as String, name: row['name'] as String),
    ];
  }

  Future<void> save(
    String title,
    String content,
    Uint8List photo, {
    required String categoryId,
    required NewsPublicationStatus status,
  }) async {
    _requireSession();
    final profile = await _client
        .from('profiles')
        .select('role, is_active')
        .eq('id', _authorId)
        .maybeSingle();
    if (profile?['is_active'] != true || !canWrite(profile?['role'])) {
      throw const NewsDraftException(
        'Tu cuenta no tiene permiso para crear noticias.',
      );
    }
    _requireSession();

    if (!identical(_lastPhoto, photo)) {
      _lastPhoto = photo;
      _coverPath = 'news/${_authorId}_${const Uuid().v4()}.jpg';
      _coverUploaded = false;
    }
    final path = _coverPath!;
    final media = _client.storage.from('media');
    if (!_coverUploaded) {
      try {
        await media.uploadBinary(
          path,
          photo,
          fileOptions: const FileOptions(contentType: 'image/jpeg'),
        );
      } on StorageException catch (error) {
        // A retry after a lost response can find the same immutable photo.
        if (error.statusCode != '409' && error.error != 'Duplicate') rethrow;
      }
      _coverUploaded = true;
    }

    _requireSession();
    final coverUrl = media.getPublicUrl(path);
    final articles = _client.from('news_articles');
    try {
      await articles.insert({
        'id': _draftId,
        'slug': 'noticia-$_draftId',
        'title': title,
        'content': content,
        'cover_image_url': coverUrl,
        'category_id': categoryId,
        'status': status.name,
        if (status == NewsPublicationStatus.published)
          'published_at': DateTime.now().toUtc().toIso8601String(),
        'author_id': _authorId,
        'last_edited_by': _authorId,
      });
    } on PostgrestException catch (error) {
      if (error.code != '23505') rethrow;
      // The first insert may have succeeded even if its response was lost.
      final existing = await articles
          .select('title, content, cover_image_url, category_id, status')
          .eq('id', _draftId)
          .eq('author_id', _authorId)
          .maybeSingle();
      if (existing == null) rethrow;
      if (existing['title'] != title ||
          existing['content'] != content ||
          existing['cover_image_url'] != coverUrl ||
          existing['category_id'] != categoryId ||
          existing['status'] != status.name) {
        throw const NewsDraftException(
          'La noticia ya existe. Abre el panel web para editarla.',
        );
      }
    }
  }
}
