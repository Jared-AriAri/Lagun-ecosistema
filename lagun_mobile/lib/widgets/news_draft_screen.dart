import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

import '../services/news_draft_service.dart';

class NewsDraftScreen extends StatefulWidget {
  final Future<List<NewsCategory>> Function() loadCategories;
  final Future<void> Function(
    String title,
    String content,
    Uint8List photo, {
    required String categoryId,
    required NewsPublicationStatus status,
  })
  saveArticle;
  final Future<XFile?> Function()? capturePhoto;

  const NewsDraftScreen({
    super.key,
    required this.loadCategories,
    required this.saveArticle,
    this.capturePhoto,
  });

  @override
  State<NewsDraftScreen> createState() => _NewsDraftScreenState();
}

class _NewsDraftScreenState extends State<NewsDraftScreen> {
  static const _maxPhotoBytes = 8 * 1024 * 1024;
  static const _background = Color(0xFF0A0712);
  static const _surface = Color(0xFF130F22);
  final _formKey = GlobalKey<FormState>();
  final _title = TextEditingController();
  final _content = TextEditingController();
  Uint8List? _photo;
  List<NewsCategory> _categories = [];
  String? _categoryId;
  NewsPublicationStatus _status = NewsPublicationStatus.draft;
  bool _loadingCategories = true;
  String? _categoryError;
  bool _capturing = false;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadCategories();
  }

  Future<void> _loadCategories() async {
    setState(() {
      _loadingCategories = true;
      _categoryError = null;
    });
    try {
      final categories = await widget.loadCategories();
      if (!mounted) return;
      setState(() => _categories = categories);
    } catch (error) {
      debugPrint('Error al cargar categorías de noticias: $error');
      if (mounted) {
        setState(
          () => _categoryError = 'No se pudieron cargar las categorías.',
        );
      }
    } finally {
      if (mounted) setState(() => _loadingCategories = false);
    }
  }

  Future<void> _takePhoto() async {
    if (_capturing || _saving) return;
    setState(() {
      _capturing = true;
      _error = null;
    });
    try {
      final image =
          await (widget.capturePhoto?.call() ??
              ImagePicker().pickImage(
                source: ImageSource.camera,
                maxWidth: 1600,
                maxHeight: 1600,
                imageQuality: 85,
                requestFullMetadata: false,
              ));
      if (image == null || !mounted) return;
      if (await image.length() > _maxPhotoBytes) {
        if (mounted) {
          setState(() => _error = 'La foto supera el límite de 8 MB.');
        }
        return;
      }
      final bytes = await image.readAsBytes();
      if (!mounted) return;
      if (bytes.length < 3 ||
          bytes[0] != 0xff ||
          bytes[1] != 0xd8 ||
          bytes[2] != 0xff) {
        setState(() => _error = 'La cámara debe devolver una foto JPEG.');
        return;
      }
      setState(() => _photo = bytes);
    } on PlatformException catch (error) {
      if (!mounted) return;
      setState(() {
        _error = switch (error.code) {
          'camera_access_denied' || 'camera_access_denied_without_prompt' =>
            'Permite el acceso a la cámara en los ajustes del teléfono.',
          'camera_access_restricted' =>
            'El acceso a la cámara está restringido en este teléfono.',
          'no_available_camera' => 'No hay una cámara disponible.',
          _ => 'No se pudo abrir la cámara. Inténtalo de nuevo.',
        };
      });
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'No se pudo leer la foto. Tómala de nuevo.');
      }
    } finally {
      if (mounted) setState(() => _capturing = false);
    }
  }

  Future<void> _save() async {
    if (_capturing || _saving || !_formKey.currentState!.validate()) return;
    final categoryId = _categoryId;
    if (categoryId == null) return;
    final photo = _photo;
    if (photo == null) {
      setState(() => _error = 'Toma una foto para la portada.');
      return;
    }

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.saveArticle(
        _title.text.trim(),
        _content.text.trim(),
        photo,
        categoryId: categoryId,
        status: _status,
      );
      if (mounted) Navigator.of(context).pop(_status);
    } on NewsDraftException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } catch (error) {
      debugPrint('Error al guardar la noticia: $error');
      if (mounted) {
        setState(
          () => _error =
              'No se pudo guardar. Comprueba tu conexión e inténtalo de nuevo.',
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  void dispose() {
    _title.dispose();
    _content.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final photo = _photo;
    final busy = _capturing || _saving;
    final theme = Theme.of(context);
    return PopScope(
      canPop: !_saving,
      child: Theme(
        data: theme.copyWith(
          colorScheme: theme.colorScheme.copyWith(
            primary: Colors.cyanAccent,
            onPrimary: Colors.black,
            surface: _surface,
            onSurface: Colors.white,
          ),
          inputDecorationTheme: InputDecorationThemeData(
            filled: true,
            fillColor: _surface,
            floatingLabelStyle: const TextStyle(color: Colors.cyanAccent),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: BorderSide(
                color: Colors.cyanAccent.withValues(alpha: 0.28),
              ),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: Colors.cyanAccent),
            ),
          ),
        ),
        child: Scaffold(
          backgroundColor: _background,
          appBar: AppBar(
            backgroundColor: _surface,
            foregroundColor: Colors.cyanAccent,
            title: const Text('Nueva noticia'),
          ),
          body: SafeArea(
            child: Form(
              key: _formKey,
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  TextFormField(
                    controller: _title,
                    enabled: !busy,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: const InputDecoration(labelText: 'Título'),
                    validator: (value) => value == null || value.trim().isEmpty
                        ? 'Escribe el título de la noticia.'
                        : null,
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _content,
                    enabled: !busy,
                    textCapitalization: TextCapitalization.sentences,
                    minLines: 4,
                    maxLines: 8,
                    decoration: const InputDecoration(labelText: 'Contenido'),
                    validator: (value) => value == null || value.trim().isEmpty
                        ? 'Escribe el contenido de la noticia.'
                        : null,
                  ),
                  const SizedBox(height: 16),
                  DropdownButtonFormField<String>(
                    initialValue: _categoryId,
                    dropdownColor: _surface,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Categoría'),
                    disabledHint: Text(
                      _loadingCategories
                          ? 'Cargando categorías…'
                          : 'Sin categorías disponibles',
                    ),
                    items: [
                      for (final category in _categories)
                        DropdownMenuItem(
                          value: category.id,
                          child: Text(
                            category.name,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                    ],
                    onChanged: busy || _loadingCategories || _categories.isEmpty
                        ? null
                        : (id) => setState(() => _categoryId = id),
                    validator: (id) =>
                        id == null ? 'Selecciona una categoría.' : null,
                  ),
                  if (!_loadingCategories && _categories.isEmpty)
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          _categoryError ??
                              'Aún no hay categorías de noticias.',
                        ),
                        TextButton(
                          onPressed: busy ? null : _loadCategories,
                          child: const Text('Reintentar'),
                        ),
                      ],
                    ),
                  const SizedBox(height: 16),
                  DropdownButtonFormField<NewsPublicationStatus>(
                    initialValue: _status,
                    dropdownColor: _surface,
                    decoration: const InputDecoration(
                      labelText: 'Estado de publicación',
                    ),
                    items: [
                      for (final status in NewsPublicationStatus.values)
                        DropdownMenuItem(
                          value: status,
                          child: Text(status.label),
                        ),
                    ],
                    onChanged: busy
                        ? null
                        : (status) {
                            if (status != null)
                              setState(() => _status = status);
                          },
                  ),
                  const SizedBox(height: 24),
                  if (photo != null) ...[
                    ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: Image.memory(
                        photo,
                        height: 180,
                        fit: BoxFit.cover,
                        semanticLabel: 'Vista previa de la portada',
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  OutlinedButton.icon(
                    onPressed: busy ? null : _takePhoto,
                    icon: const Icon(Icons.camera_alt_outlined),
                    label: Text(
                      photo == null ? 'Tomar foto' : 'Volver a tomar foto',
                    ),
                  ),
                  if (_error != null)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      child: Semantics(
                        liveRegion: true,
                        child: Text(
                          _error!,
                          style: TextStyle(
                            color: Theme.of(context).colorScheme.error,
                          ),
                        ),
                      ),
                    ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: busy || _loadingCategories || _categories.isEmpty
                        ? null
                        : _save,
                    child: Text(_saving ? 'Guardando…' : _status.action),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
