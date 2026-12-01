import 'dart:convert';

import 'package:http/http.dart' as http;

import '../models/tv_models.dart';

typedef ConsultaWebItem = ({TvItem article, String? excerpt});

class ConsultaWebService {
  final http.Client _client;
  final Uri _supabaseBase;
  final String _apiKey;
  final String _configuredUrl;

  ConsultaWebService({
    required String supabaseUrl,
    required this._apiKey,
    String configuredUrl = const String.fromEnvironment('CONSULTA_WEB_URL'),
    http.Client? client,
  }) : _supabaseBase = Uri.parse(supabaseUrl),
       _configuredUrl = configuredUrl.trim(),
       _client = client ?? http.Client();

  Future<List<ConsultaWebItem>> consult(String query) async {
    var url = _configuredUrl.isEmpty
        ? _supabaseBase
              .resolve('/rest/v1/news_articles')
              .replace(
                queryParameters: {
                  'select': 'id,slug,title,excerpt,content,cover_image_url',
                  'status': 'eq.published',
                  'order': 'published_at.desc',
                  'limit': '20',
                },
              )
        : Uri.parse(_configuredUrl);
    if (url.scheme != 'https' || url.host.isEmpty || url.userInfo.isNotEmpty) {
      throw const FormatException('Se requiere una URL HTTPS válida.');
    }

    final term = query.trim();
    final isSupabase =
        _supabaseBase.host.isNotEmpty &&
        url.origin == _supabaseBase.origin &&
        url.path.startsWith('/rest/v1/');
    if (isSupabase && term.isNotEmpty) {
      final escaped = term.replaceAllMapped(
        RegExp(r'[\\%_*]'),
        (match) => '\\${match[0]}',
      );
      url = url.replace(
        queryParameters: {...url.queryParameters, 'title': 'ilike.%$escaped%'},
      );
    }

    final request = http.Request('GET', url)
      ..followRedirects = false
      ..headers['Accept'] = 'application/json';
    if (isSupabase) {
      request.headers['apikey'] = _apiKey;
    }

    final response = await _client
        .send(request)
        .then(http.Response.fromStream)
        .timeout(const Duration(seconds: 10));
    if (response.statusCode != 200) {
      throw http.ClientException('Respuesta HTTP ${response.statusCode}');
    }

    final json = jsonDecode(utf8.decode(response.bodyBytes));
    if (json is! List) {
      throw const FormatException('Se esperaba una lista JSON.');
    }
    final items = json.cast<Map<String, dynamic>>();
    final visible = isSupabase || term.isEmpty
        ? items
        : items.where(
            (item) => (item['title'] as String).toLowerCase().contains(
              term.toLowerCase(),
            ),
          );
    return [
      for (final item in visible)
        (
          article: TvItem(
            id: item['id'] as String? ?? '',
            slug: item['slug'] as String? ?? '',
            type: 'news',
            title: item['title'] as String,
            subtitle:
                item['content'] as String? ?? item['excerpt'] as String? ?? '',
            imageUrl: item['cover_image_url'] as String?,
            tag: 'NOTICIA',
          ),
          excerpt: item['excerpt'] as String?,
        ),
    ];
  }

  void close() => _client.close();
}
