package com.lagun.lagun_mobile

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import java.util.UUID

@Entity(tableName = "usuarios")
data class UsuarioLocal(
    @PrimaryKey(autoGenerate = true) val id: Int = 0,
    val nombre: String,
    val edad: Int,
    val profesion: String,
    val correo: String? = null,
) {
    fun aMapa(): Map<String, Any?> = mapOf(
        "id" to id,
        "nombre" to nombre,
        "edad" to edad,
        "profesion" to profesion,
        "correo" to correo,
    )
}

@Dao
interface UsuarioDao {
    @Query("SELECT * FROM usuarios ORDER BY id")
    fun obtenerTodos(): List<UsuarioLocal>

    @Insert
    fun insertar(usuario: UsuarioLocal): Long

    @Update
    fun actualizar(usuario: UsuarioLocal): Int

    @Query("DELETE FROM usuarios WHERE id = :id")
    fun eliminar(id: Int): Int
}

@Database(entities = [UsuarioLocal::class], version = 2)
abstract class DirectorioDatabase : RoomDatabase() {
    abstract fun usuarios(): UsuarioDao

    companion object {
        val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE usuarios ADD COLUMN correo TEXT")
            }
        }

        private val bases = mutableMapOf<UUID, DirectorioDatabase>()

        @Synchronized
        fun paraCuenta(context: Context, ownerId: UUID): DirectorioDatabase =
            bases.getOrPut(ownerId) {
                Room.databaseBuilder(
                    context.applicationContext,
                    DirectorioDatabase::class.java,
                    "directorio_${ownerId}.db",
                ).addMigrations(MIGRATION_1_2).build()
            }
    }
}
