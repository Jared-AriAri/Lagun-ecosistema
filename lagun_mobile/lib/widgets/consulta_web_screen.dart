import 'package:flutter/material.dart';

import '../services/consulta_web_service.dart';
import 'article_detail.dart';

class ConsultaWebScreen extends StatefulWidget {
  final Future<List<ConsultaWebItem>> Function(String query) consult;
  final String initialQuery;

  const ConsultaWebScreen({
    super.key,
    required this.consult,
    this.initialQuery = '',
  });

  @override
  State<ConsultaWebScreen> createState() => _ConsultaWebScreenState();
}

class _ConsultaWebScreenState extends State<ConsultaWebScreen> {
  late final _query = TextEditingController(text: widget.initialQuery);
  List<ConsultaWebItem>? _items;
  bool _loading = false;
  bool _failed = false;

  Future<void> _consult() async {
    if (_loading) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _loading = true;
      _failed = false;
      _items = null;
    });
    try {
      final items = await widget.consult(_query.text);
      if (mounted) setState(() => _items = items);
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    const surface = Color(0xFF130F22);
    final items = _items;
    return Scaffold(
      backgroundColor: const Color(0xFF0A0712),
      appBar: AppBar(
        backgroundColor: surface,
        foregroundColor: Colors.cyanAccent,
        title: const Text('Consulta de información'),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            TextField(
              controller: _query,
              enabled: !_loading,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _consult(),
              decoration: const InputDecoration(
                labelText: 'Buscar por título',
                prefixIcon: Icon(Icons.search, color: Colors.cyanAccent),
                filled: true,
                fillColor: surface,
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: _loading ? null : _consult,
              style: FilledButton.styleFrom(
                backgroundColor: Colors.cyanAccent,
                foregroundColor: Colors.black,
              ),
              icon: const Icon(Icons.cloud_download_outlined),
              label: const Text('CONSULTAR'),
            ),
            const SizedBox(height: 16),
            if (_loading)
              Semantics(
                liveRegion: true,
                child: const Column(
                  children: [
                    LinearProgressIndicator(color: Colors.cyanAccent),
                    SizedBox(height: 12),
                    Text('Consultando...'),
                  ],
                ),
              )
            else if (_failed)
              Semantics(
                liveRegion: true,
                child: const Text(
                  'No fue posible obtener la información.',
                  style: TextStyle(color: Colors.redAccent),
                ),
              )
            else if (items != null && items.isEmpty)
              const Text('No se encontraron noticias.')
            else if (items != null)
              for (final item in items)
                Card(
                  color: surface,
                  child: ListTile(
                    title: Text(item.article.title),
                    subtitle: item.excerpt == null || item.excerpt!.isEmpty
                        ? null
                        : Text(item.excerpt!),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => ArticleDetailModal.show(context, item.article),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}
