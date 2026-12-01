package com.lagun.lagun_mobile

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMethodCodec
import java.util.UUID

class MainActivity : FlutterActivity() {
    private var usuariosChannel: MethodChannel? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger
        val context = applicationContext
        usuariosChannel = MethodChannel(
            messenger,
            "com.lagun.lagun_mobile/usuarios",
            StandardMethodCodec.INSTANCE,
            messenger.makeBackgroundTaskQueue(),
        ).also { channel ->
            channel.setMethodCallHandler { call, result ->
                try {
                    val ownerId = UUID.fromString(requireNotNull(call.argument<String>("ownerId")))
                    val dao = DirectorioDatabase.paraCuenta(context, ownerId).usuarios()
                    when (call.method) {
                        "obtenerTodos" -> result.success(dao.obtenerTodos().map(UsuarioLocal::aMapa))
                        "insertar", "actualizar" -> {
                            val id = if (call.method == "actualizar") {
                                requireNotNull(call.argument<Int>("id")).also { require(it > 0) }
                            } else {
                                0
                            }
                            val usuario = UsuarioLocal(
                                id = id,
                                nombre = requireNotNull(call.argument<String>("nombre")).trim(),
                                edad = requireNotNull(call.argument<Int>("edad")),
                                profesion = requireNotNull(call.argument<String>("profesion")).trim(),
                                correo = call.argument<String>("correo")?.trim()?.takeIf { it.isNotEmpty() },
                            )
                            require(usuario.nombre.isNotEmpty() && usuario.profesion.isNotEmpty())
                            require(usuario.edad in 0..130)
                            if (id == 0) {
                                dao.insertar(usuario)
                            } else {
                                check(dao.actualizar(usuario) == 1)
                            }
                            result.success(null)
                        }
                        "eliminar" -> {
                            val id = requireNotNull(call.argument<Int>("id"))
                            require(id > 0)
                            dao.eliminar(id)
                            result.success(null)
                        }
                        else -> result.notImplemented()
                    }
                } catch (_: IllegalArgumentException) {
                    result.error("datos_invalidos", "Los datos del directorio no son válidos.", null)
                } catch (error: Exception) {
                    android.util.Log.e("DirectorioRoom", "Error en ${call.method}", error)
                    result.error("error_room", "No se pudo completar la operación local.", null)
                }
            }
        }
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        usuariosChannel?.setMethodCallHandler(null)
        usuariosChannel = null
        super.cleanUpFlutterEngine(flutterEngine)
    }
}
