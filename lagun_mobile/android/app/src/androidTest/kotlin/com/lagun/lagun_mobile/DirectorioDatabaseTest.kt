package com.lagun.lagun_mobile

import android.content.Context
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class DirectorioDatabaseTest {
    @Test
    fun conservaEstudiantesAlAgregarCorreoYPermiteCrud() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val name = "prueba_directorio_${UUID.randomUUID()}.db"
        try {
            context.openOrCreateDatabase(name, Context.MODE_PRIVATE, null).use { legacy ->
                legacy.execSQL(
                    "CREATE TABLE usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, " +
                        "nombre TEXT NOT NULL, edad INTEGER NOT NULL, profesion TEXT NOT NULL)",
                )
                legacy.execSQL(
                    "INSERT INTO usuarios (nombre, edad, profesion) VALUES " +
                        "('Ana',20,'Diseño'),('Luis',21,'Informática'),('Eva',22,'Comunicación')",
                )
                legacy.version = 1
            }

            val room = Room.databaseBuilder(context, DirectorioDatabase::class.java, name)
                .addMigrations(DirectorioDatabase.MIGRATION_1_2)
                .build()
            try {
                val dao = room.usuarios()
                val estudiantes = dao.obtenerTodos()
                assertEquals(listOf("Ana", "Luis", "Eva"), estudiantes.map { it.nombre })
                assertNull(estudiantes.first().correo)
                assertEquals(
                    1,
                    dao.actualizar(
                        estudiantes.first().copy(
                            profesion = "Periodismo",
                            correo = "ana@example.test",
                        ),
                    ),
                )
                val id = dao.insertar(
                    UsuarioLocal(nombre = "Juan", edad = 23, profesion = "Diseño", correo = "juan@example.test"),
                )
                assertEquals(1, dao.eliminar(id.toInt()))
            } finally {
                room.close()
            }

            val reopened = Room.databaseBuilder(context, DirectorioDatabase::class.java, name)
                .addMigrations(DirectorioDatabase.MIGRATION_1_2)
                .build()
            try {
                val estudiantes = reopened.usuarios().obtenerTodos()
                assertEquals(listOf("Ana", "Luis", "Eva"), estudiantes.map { it.nombre })
                assertEquals("Periodismo", estudiantes.first().profesion)
                assertEquals("ana@example.test", estudiantes.first().correo)
            } finally {
                reopened.close()
            }
        } finally {
            context.deleteDatabase(name)
        }
    }
}
