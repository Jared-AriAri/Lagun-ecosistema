import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../services/directorio_usuarios.dart';

const _background = Color(0xFF0A0712);
const _surface = Color(0xFF130F22);

class DirectorioScreen extends StatefulWidget {
  final DirectorioUsuarios directorio;

  const DirectorioScreen({super.key, required this.directorio});

  @override
  State<DirectorioScreen> createState() => _DirectorioScreenState();
}

class _DirectorioScreenState extends State<DirectorioScreen> {
  List<UsuarioLocal>? _usuarios;
  bool _busy = false;
  String? _error;

  Future<void> _operar({
    Future<void> Function()? cambio,
    required String mensajeError,
  }) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await cambio?.call();
      final usuarios = await widget.directorio.obtenerTodos();
      if (mounted) setState(() => _usuarios = usuarios);
    } catch (_) {
      if (mounted) setState(() => _error = mensajeError);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _editar([UsuarioLocal? usuario]) async {
    final guardado = await showDialog<bool>(
      context: context,
      builder: (_) =>
          _UsuarioForm(usuario: usuario, guardar: widget.directorio.guardar),
    );
    if (!mounted || guardado != true) return;
    await _operar(
      mensajeError: 'No fue posible actualizar la lista de fuentes.',
    );
  }

  Future<void> _eliminar(UsuarioLocal usuario) async {
    final eliminar = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: _surface,
        title: const Text('Eliminar fuente'),
        content: Text('¿Eliminar a ${usuario.nombre} de tu agenda de fuentes?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancelar'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text(
              'Eliminar',
              style: TextStyle(color: Colors.redAccent),
            ),
          ),
        ],
      ),
    );
    if (!mounted || eliminar != true) return;
    await _operar(
      cambio: () => widget.directorio.eliminar(usuario.id!),
      mensajeError: 'No fue posible eliminar la fuente.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final usuarios = _usuarios;
    return Scaffold(
      backgroundColor: _background,
      appBar: AppBar(
        backgroundColor: _surface,
        foregroundColor: Colors.cyanAccent,
        title: const Text('Fuentes de noticias'),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            const Text(
              'Guarda los contactos de tus fuentes para entrevistas y reportajes.',
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _busy ? null : () => _editar(),
              icon: const Icon(Icons.person_add_alt_1_outlined),
              style: FilledButton.styleFrom(
                backgroundColor: Colors.cyanAccent,
                foregroundColor: Colors.black,
              ),
              label: const Text('Registrar fuente'),
            ),
            OutlinedButton.icon(
              onPressed: _busy
                  ? null
                  : () => _operar(
                      mensajeError: 'No fue posible consultar las fuentes.',
                    ),
              icon: const Icon(Icons.people_outline),
              style: OutlinedButton.styleFrom(
                foregroundColor: Colors.cyanAccent,
              ),
              label: const Text('VER usuarios'),
            ),
            if (_busy) const LinearProgressIndicator(color: Colors.cyanAccent),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text(
                  _error!,
                  style: const TextStyle(color: Colors.redAccent),
                ),
              ),
            if (usuarios?.isEmpty == true)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 16),
                child: Text('Todavía no hay fuentes registradas.'),
              ),
            if (usuarios != null)
              for (final usuario in usuarios)
                Card(
                  color: _surface,
                  child: ListTile(
                    title: Text(usuario.nombre),
                    subtitle: Text(
                      [
                        '${usuario.edad} años · ${usuario.profesion}',
                        if (usuario.correo != null) usuario.correo!,
                      ].join('\n'),
                    ),
                    isThreeLine: usuario.correo != null,
                    onTap: _busy ? null : () => _editar(usuario),
                    trailing: IconButton(
                      tooltip: 'Eliminar a ${usuario.nombre}',
                      onPressed: _busy ? null : () => _eliminar(usuario),
                      icon: const Icon(
                        Icons.delete_outline,
                        color: Colors.redAccent,
                      ),
                    ),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}

class _UsuarioForm extends StatefulWidget {
  final UsuarioLocal? usuario;
  final Future<void> Function(UsuarioLocal) guardar;

  const _UsuarioForm({required this.usuario, required this.guardar});

  @override
  State<_UsuarioForm> createState() => _UsuarioFormState();
}

class _UsuarioFormState extends State<_UsuarioForm> {
  final _form = GlobalKey<FormState>();
  late final _nombre = TextEditingController(text: widget.usuario?.nombre);
  late final _edad = TextEditingController(
    text: widget.usuario?.edad.toString(),
  );
  late final _profesion = TextEditingController(
    text: widget.usuario?.profesion,
  );
  late final _correo = TextEditingController(text: widget.usuario?.correo);
  bool _guardando = false;
  bool _error = false;

  Future<void> _guardar() async {
    if (_guardando || !_form.currentState!.validate()) return;
    setState(() {
      _guardando = true;
      _error = false;
    });
    final correo = _correo.text.trim();
    try {
      await widget.guardar(
        UsuarioLocal(
          id: widget.usuario?.id,
          nombre: _nombre.text.trim(),
          edad: int.parse(_edad.text),
          profesion: _profesion.text.trim(),
          correo: correo.isEmpty ? null : correo,
        ),
      );
      if (mounted) Navigator.pop(context, true);
    } catch (_) {
      if (mounted) {
        setState(() {
          _guardando = false;
          _error = true;
        });
      }
    }
  }

  @override
  void dispose() {
    _nombre.dispose();
    _edad.dispose();
    _profesion.dispose();
    _correo.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !_guardando,
      child: AlertDialog(
        backgroundColor: _surface,
        scrollable: true,
        title: Text(
          widget.usuario == null ? 'Registrar fuente' : 'Editar fuente',
        ),
        content: Form(
          key: _form,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _nombre,
                enabled: !_guardando,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(labelText: 'Nombre'),
                validator: (value) =>
                    value!.trim().isEmpty ? 'Escribe el nombre.' : null,
              ),
              TextFormField(
                controller: _edad,
                enabled: !_guardando,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: const InputDecoration(labelText: 'Edad'),
                validator: (value) {
                  final edad = int.tryParse(value ?? '');
                  return edad == null || edad < 0 || edad > 130
                      ? 'Escribe una edad entre 0 y 130.'
                      : null;
                },
              ),
              TextFormField(
                controller: _profesion,
                enabled: !_guardando,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(
                  labelText: 'Profesión o carrera',
                ),
                validator: (value) => value!.trim().isEmpty
                    ? 'Escribe la profesión o carrera.'
                    : null,
              ),
              TextFormField(
                controller: _correo,
                enabled: !_guardando,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Correo (opcional)',
                ),
                validator: (value) {
                  final correo = value!.trim();
                  return correo.isNotEmpty &&
                          !RegExp(r'^\S+@\S+\.\S+$').hasMatch(correo)
                      ? 'Escribe un correo válido.'
                      : null;
                },
              ),
              if (_error)
                const Text(
                  'No fue posible guardar la fuente.',
                  style: TextStyle(color: Colors.redAccent),
                ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: _guardando ? null : () => Navigator.pop(context),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: _guardando ? null : _guardar,
            style: FilledButton.styleFrom(
              backgroundColor: Colors.cyanAccent,
              foregroundColor: Colors.black,
            ),
            child: Text(_guardando ? 'Guardando…' : 'Guardar'),
          ),
        ],
      ),
    );
  }
}
