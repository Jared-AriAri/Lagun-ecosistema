import 'package:flutter/services.dart';

class UsuarioLocal {
  final int? id;
  final String nombre;
  final int edad;
  final String profesion;
  final String? correo;

  const UsuarioLocal({
    this.id,
    required this.nombre,
    required this.edad,
    required this.profesion,
    this.correo,
  });

  UsuarioLocal.fromMap(Map<Object?, Object?> datos)
    : id = datos['id'] as int,
      nombre = datos['nombre'] as String,
      edad = datos['edad'] as int,
      profesion = datos['profesion'] as String,
      correo = datos['correo'] as String?;
}

class DirectorioUsuarios {
  static const _channel = MethodChannel('com.lagun.lagun_mobile/usuarios');
  final String ownerId;

  const DirectorioUsuarios(this.ownerId);

  Future<List<UsuarioLocal>> obtenerTodos() async {
    final datos = await _channel.invokeListMethod<Map<Object?, Object?>>(
      'obtenerTodos',
      {'ownerId': ownerId},
    );
    return (datos ?? []).map(UsuarioLocal.fromMap).toList();
  }

  Future<void> guardar(UsuarioLocal usuario) {
    return _channel
        .invokeMethod<void>(usuario.id == null ? 'insertar' : 'actualizar', {
          'ownerId': ownerId,
          'id': usuario.id,
          'nombre': usuario.nombre,
          'edad': usuario.edad,
          'profesion': usuario.profesion,
          'correo': usuario.correo,
        });
  }

  Future<void> eliminar(int id) =>
      _channel.invokeMethod<void>('eliminar', {'ownerId': ownerId, 'id': id});
}
