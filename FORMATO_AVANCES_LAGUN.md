# Formato de avances

## Título del proyecto

LAGUN — Plataforma de noticias y reseñas con integración de dispositivos inteligentes.

## Resumen del curso anterior

LAGUN contaba con una aplicación web para consultar, publicar y administrar noticias y reseñas. La aplicación móvil permitía iniciar sesión y consultar contenido. Wear OS aportaba un flujo de telemetría con valores simulados de estrés y sueño.

## Justificación

La evolución móvil permite crear contenido desde el teléfono. Un escritor puede capturar una foto, usarla como portada y publicar una noticia desde LAGUN Mobile.

## Selección de smart device

El teléfono inteligente es el dispositivo principal. El reloj complementa el proyecto como emisor de telemetría.

## Apartado para preguntas de temas

### Preguntas de análisis de la Práctica 3

1. **¿Qué es una URL?** Es la dirección que identifica un recurso y especifica cómo acceder a él, por ejemplo, mediante HTTPS.
2. **¿Qué significa que una URL sea preasignada?** La aplicación conoce la dirección de consulta antes de que el usuario pulse el botón.
3. **¿Qué protocolo utiliza la aplicación para comunicarse con el servidor?** HTTPS. ConsultaWeb realiza una petición HTTP GET sobre una conexión cifrada.
4. **¿Qué formato tiene la información recibida?** Un arreglo JSON de objetos que incluye el título, el resumen y el contenido de cada noticia, además de la portada cuando está disponible.
5. **¿Qué función cumple JSON?** Representa los datos estructurados de la respuesta. Flutter los decodifica para mostrar los resultados y abrir una noticia.
6. **¿Qué sucede si la URL no está disponible?** La aplicación termina la consulta y muestra «No fue posible obtener la información».
7. **¿Por qué es importante controlar los errores de conexión?** Permite terminar el indicador de carga, comunicar el fallo y darle al usuario la opción de reintentar.
8. **¿Qué diferencia existe entre una URL y una API?** La URL identifica dónde se encuentra un recurso. La API define qué operaciones y datos ofrece el servicio, además de cómo solicitarlos.
9. **¿Qué ventajas tiene separar la URL de la lógica principal de la aplicación?** Permite probar otro recurso o cambiar de entorno sin modificar la pantalla ni el procesamiento de la respuesta.
10. **¿Cómo podría utilizarse esta misma técnica para una aplicación real?** LAGUN la usa para buscar noticias por título en el archivo de publicaciones de Supabase. El mismo flujo puede ofrecer búsquedas sobre otros catálogos.

### Preguntas de análisis de la Práctica 4

1. **¿Qué es almacenamiento estructurado?** Es la organización de datos según un esquema. En el directorio, cada estudiante ocupa una fila con campos definidos.
2. **¿Qué diferencia existe entre almacenamiento estructurado y almacenamiento de texto?** Una base de datos permite consultar y modificar campos concretos con reglas de tipo. En un archivo de texto, la aplicación debe interpretar el contenido y aplicar esas reglas al leerlo.
3. **¿Qué es SQLite?** Es un motor de base de datos relacional integrado que guarda los datos en un archivo del dispositivo.
4. **¿Qué función cumple Room?** Es la biblioteca de Android que vincula clases de Kotlin con tablas de SQLite. Verifica consultas al compilar y permite declarar migraciones entre versiones.
5. **¿Qué es una entidad?** Es la clase que representa una tabla. Cada instancia de `UsuarioLocal` corresponde a una fila de `usuarios`.
6. **¿Qué función cumple un DAO?** Define cómo leer y modificar la tabla. Por ejemplo, `UsuarioDao.obtenerTodos()` consulta los registros ordenados por identificador.
7. **¿Qué significa CRUD?** Crear, consultar, actualizar y eliminar registros.
8. **¿Qué diferencia existe entre INSERT, SELECT, UPDATE y DELETE?** `INSERT` agrega filas, `SELECT` las consulta, `UPDATE` cambia sus campos y `DELETE` las elimina.
9. **¿Qué sucede con los datos cuando se cierra la aplicación?** Los registros permanecen en el archivo SQLite y vuelven a estar disponibles al abrir la aplicación con la misma cuenta en el mismo dispositivo.
10. **¿Qué ventajas tiene utilizar una base de datos local en una aplicación móvil?** Permite consultar y modificar datos sin conexión, conserva los registros entre sesiones y evita depender de una petición de red para cada operación local.

### Preguntas de análisis de la Práctica 6

1. **¿Qué significa la interacción entre dispositivos móviles?** Dos aplicaciones en dispositivos distintos se comunican mediante un canal. En LAGUN, el reloj envía telemetría y el teléfono la procesa.
2. **¿Qué tecnologías permiten intercambiar información entre dispositivos?** Bluetooth clásico, Bluetooth Low Energy y Wi-Fi permiten la comunicación inalámbrica. También se pueden intercambiar datos por Internet mediante un servidor.
3. **¿Qué diferencia existe entre una simulación local y una comunicación real?** En una simulación local, una sola instancia representa a ambos dispositivos. En la prueba de LAGUN, dos instancias en emuladores distintos intercambiaron datos por un puente TCP. Los valores de estrés y sueño se generaron como datos de prueba.
4. **¿Qué función cumple el estado en Jetpack Compose?** El estado contiene los datos que la interfaz presenta. Cuando cambia un valor observable, Compose vuelve a ejecutar los composables que lo leen. En LAGUN, Flutter actualiza la interfaz cuando cambia el estado de la telemetría. [Estado en Jetpack Compose](https://developer.android.com/develop/ui/compose/state)
5. **¿Por qué es importante validar los mensajes antes de enviarlos?** La validación evita mensajes vacíos o incompatibles con el formato esperado. En telemetría, también es necesario validar los paquetes recibidos antes de interpretar sus campos.
6. **¿Qué se necesitaría para una comunicación real por Bluetooth o Wi-Fi?** Definir el formato de datos y el protocolo, configurar el descubrimiento o direccionamiento, solicitar los permisos necesarios y manejar desconexiones y reintentos.
7. **¿Qué ventajas tiene un servidor intermediario?** Permite comunicar equipos en redes distintas, guardar datos y entregarlos a otros clientes. En LAGUN, Supabase permite consultar la telemetría sincronizada desde otros dispositivos.

## División de entregables en 3 secciones

### Primer parcial

El trabajo del primer parcial se centró en la aplicación web de LAGUN. Se desarrollaron la consulta de noticias y reseñas, la publicación de contenido y la administración de usuarios.

### Segundo parcial

En el segundo parcial se desarrollaron LAGUN Mobile y LAGUN Wear. La aplicación móvil incorporó el inicio de sesión y la consulta de noticias y reseñas. La aplicación para el reloj generó y transmitió telemetría al teléfono.

### Tercer parcial

En el tercer parcial se está trabajando en la aplicación de las prácticas de laboratorio a LAGUN. Se integró y verificó en el emulador Android la creación de noticias desde el móvil. El formulario permite tomar una foto de portada, elegir una categoría, seleccionar el estado y publicar la noticia. También se comprobó la transmisión de telemetría entre los emuladores del reloj y del móvil.

Se incorporó la búsqueda por título en el archivo de noticias publicadas mediante una URL configurada. Los resultados permiten abrir el contenido de una noticia.

Se incorporó una agenda local de fuentes de noticias en Android. Los escritores y administradores pueden guardar, consultar, editar y eliminar los datos de posibles entrevistados mediante Room.

El acceso móvil aplica las pautas de código seguro de la Práctica 5. El inicio de sesión y el registro validan que los campos requeridos estén completos, que el correo tenga un formato válido y que se respeten los límites de longitud. La contraseña permanece enmascarada. Los errores del servicio se muestran con mensajes genéricos y la salida de depuración del SDK de Supabase está desactivada.

La app pide al menos ocho caracteres al registrar una cuenta nueva. Al iniciar sesión con una cuenta existente, Supabase verifica la contraseña según sus reglas para evitar que una validación nueva en la interfaz bloquee cuentas previas. El acceso simulado de la práctica no aplica a LAGUN, porque los usuarios solo pueden acceder después de que Supabase valide sus credenciales y emita una sesión.

## Sección de prácticas de laboratorio aplicadas al proyecto

### Práctica 1. Comunicación IoT mediante ESP32, sensor infrarrojo y dispositivo móvil

El ejercicio de laboratorio consiste en leer un sensor infrarrojo con el ESP32, encender o apagar un LED y enviar al teléfono el estado de detección por Bluetooth clásico/SPP. Queda pendiente adjuntar la evidencia de las pruebas indicadas por el docente.

En LAGUN, el reloj transmite telemetría al móvil mediante BLE o un puente TCP entre emuladores. El móvil procesa los datos y los sincroniza con Supabase para su visualización. La captura del 30 de noviembre de 2026 muestra las mismas métricas simuladas en el emulador móvil y en Wear OS.

### Práctica 2. Introducción al firmware mediante script

El ejercicio de laboratorio consiste en leer un botón con el ESP32, controlar un LED y mostrar ambos estados en el monitor serial. Queda pendiente adjuntar la evidencia del botón presionado y liberado.

En LAGUN Mobile, la aplicación usa la cámara del sistema para tomar una foto de portada. El flujo se verificó el 30 de noviembre de 2026 en un emulador Android. Una captura muestra la foto tomada y otra muestra la noticia «Nueva» con esa imagen en el listado y el mensaje «Noticia publicada».

### Práctica 3. Consumo de una URL preasignada desde una aplicación móvil

La función ConsultaWeb se abre desde **Noticias → Archivo**. La pantalla muestra «Consulta de información». Al pulsar **CONSULTAR**, realiza una petición GET al recurso `/rest/v1/news_articles` del proyecto Supabase. La búsqueda por título se ejecuta en el servidor sobre todas las noticias publicadas. La pantalla muestra «Consultando...» durante la solicitud y presenta hasta 20 coincidencias, ordenadas por fecha de publicación. Al tocar un resultado se abre la noticia. Si falla la consulta, muestra «No fue posible obtener la información».

| Prueba | Procedimiento en el emulador | Resultado esperado |
| --- | --- | --- |
| Con conexión | Abrir **Noticias → Archivo**, escribir parte de un título y pulsar **CONSULTAR**. | Aparecen las coincidencias. Al tocar un resultado se abre la noticia. |
| Sin conexión | Con la pantalla abierta, desactivar Wi-Fi y datos móviles y pulsar **CONSULTAR**. | Aparece «No fue posible obtener la información». |
| Modificación de la URL | Ejecutar Flutter con `--dart-define=CONSULTA_WEB_URL=...` y usar la misma URL HTTPS con el parámetro `limit=1`. | La app consulta la dirección configurada y muestra como máximo una noticia. |

El 30 de noviembre de 2026 se verificaron las respuestas directas de Supabase. La consulta con «Nueva» respondió HTTP 200 y devolvió dos coincidencias con contenido. En la prueba de modificación de URL, el servidor respondió HTTP 200 y devolvió un resultado con `limit=1`. Las pruebas automatizadas comprueban la búsqueda, la apertura del resultado, el indicador de carga, el mensaje ante una pérdida de conexión simulada y la consulta de una URL alternativa. Quedan pendientes las capturas de los tres casos en el emulador.

### Práctica 4. Almacenamiento estructurado en una aplicación móvil

En Android, los escritores y administradores abren **Perfil → Fuentes de noticias** para guardar los contactos de posibles entrevistados para una nota. Los registros se guardan en SQLite mediante Room, en una base local por cuenta. Los campos son `id` (entero autogenerado), `nombre` (texto), `edad` (entero), `profesion` (texto que se muestra como «Profesión o carrera») y `correo` (texto opcional). Al pulsar **VER usuarios**, Flutter llama a Android mediante un canal de plataforma y Android ejecuta `UsuarioDao.obtenerTodos()`.

La migración de la versión 1 a la 2 agrega la columna `correo` mediante `ALTER TABLE`. Los registros previos conservan su identificador, nombre, edad y carrera. Su correo queda vacío hasta que se edita el registro. El cambio se refleja en la entidad de Room, la versión de la base, el formulario, la lista y las operaciones de inserción y actualización. [Migraciones en Room](https://developer.android.com/training/data-storage/room/migrating-db-versions)

| Caso | Procedimiento | Resultado esperado |
| --- | --- | --- |
| Insertar | Registrar tres estudiantes con nombre, edad y carrera. | Se guardan tres registros con identificadores distintos. |
| Consultar | Pulsar **VER usuarios**. | La lista muestra los tres registros. |
| Actualizar | Tocar un estudiante, cambiar su carrera y guardar. | La lista muestra la carrera nueva. |
| Agregar correo | Abrir con Room una base de versión 1 con tres registros y comprobar la migración. Después, editar un correo y registrar otro estudiante con correo. | La migración conserva los estudiantes anteriores y permite guardar y consultar el campo nuevo. |
| Eliminar | Pulsar el icono de papelera de un estudiante y confirmar. | El registro desaparece del directorio local. |

La prueba de Android crea una base de versión 1 con tres estudiantes, la abre con Room 2.8.4 mediante la migración y comprueba las operaciones y la persistencia. Se compiló el APK de esta prueba. La migración SQL se comprobó localmente con SQLite y conservó las tres filas. La prueba de interfaz Flutter comprobó las cuatro operaciones mediante un canal de plataforma simulado. Quedan pendientes la ejecución instrumentada y las capturas en el emulador.

### Práctica 6. Interacción entre dispositivos

**Aplicación en LAGUN.** LAGUN Wear envía un paquete de cuatro bytes con el tiempo de lectura y valores simulados de estrés y sueño. LAGUN Mobile interpreta esos datos, los sincroniza con Supabase y muestra las métricas en la pantalla de noticias. Así el usuario puede consultar desde el teléfono los valores que envía el reloj.

**Evidencia.** El 30 de noviembre de 2026 se comprobó la transmisión mediante un puente TCP entre los emuladores de Wear OS y Android. Se recibió un paquete de cuatro bytes y ambos dispositivos mostraron 1088 segundos de lectura, 74 % de estrés y 30 % de sueño. La evidencia corresponde al puente TCP en emuladores. [Captura del reloj y el teléfono](lagun_mobile/evidencias/practica6/telemetria_reloj_movil.png)

**Por qué MobileConnect queda fuera del alcance.** El chat, la selección manual del emisor, los contadores por dispositivo y el borrado del historial son funciones de mensajería entre personas. LAGUN es una plataforma de noticias y reseñas. Su caso de uso entre dispositivos es la transmisión de telemetría del reloj al teléfono.

### Práctica 7. Asignación de roles e interacción en reportes de soporte

**Aplicación en LAGUN.** El módulo **Reportes** de LAGUN Mobile permite registrar fallas de la app, problemas de contenido, problemas de cuenta o incidencias con el reloj. Cada usuario autenticado puede consultar sus propios reportes y ver el estado y la prioridad. Los tickets se guardan en la tabla `support_tickets` de Supabase.

**Roles en el caso de soporte.** La práctica plantea dos usuarios que generan reportes, un administrador que prioriza y asigna los casos y un agente que revisa los reportes asignados. La evidencia del repositorio cubre el flujo de usuario. Queda pendiente demostrar el flujo de administrador y agente con sesiones independientes y comprobar sus permisos, asignación de casos, cambios de prioridad y actualizaciones en tiempo real. Una URL puede abrir un reporte, mientras que el acceso depende de la sesión y de los permisos del servidor.

| Caso | Adaptación a LAGUN | Resultado y evidencia |
| --- | --- | --- |
| TC01 · Alta válida | Crear un reporte con título, descripción y categoría válidos. | Verificado con pruebas automatizadas de inserción y actualización del historial con un repositorio simulado. |
| TC02 · Campos vacíos | Enviar el formulario sin título ni descripción. | Verificado con una prueba de interfaz que rechaza el envío y muestra la validación. |
| TC03 · Identificador repetido | Reintentar el mismo envío con el mismo `request_id`. | El código reutiliza el identificador en el reintento y comprueba que el ticket existente coincida. Queda pendiente verificar la restricción única en Supabase. |
| TC04 · Actualización | Cambiar la prioridad de Media a Alta y volver a consultar el reporte. | Pendiente de evidencia de gestión por personal autorizado. La pantalla móvil muestra la prioridad recibida. |
| TC05 · Eliminación | Retirar un reporte del listado activo y consultar nuevamente. | Pendiente de evidencia. El cierre es la operación equivalente para retirar un caso activo y conservar su historial. |
| TC06 · Reporte inexistente | Consultar un reporte por un identificador que no exista. | Se verificó que la app maneja un historial vacío. La consulta individual por identificador queda pendiente de comprobación. |
| TC07 · Pérdida de conexión | Interrumpir la conexión durante el envío de un reporte. | Verificado con un fallo de escritura simulado. El servicio permite reintentar y conserva el `request_id` de la operación. |
| TC08 · Persistencia | Cerrar y volver a abrir LAGUN Mobile para consultar un ticket guardado en Supabase. | La lectura desde Supabase está implementada. Queda pendiente adjuntar la evidencia de este recorrido tras cerrar la app. |

**Por qué algunas partes quedan fuera.** Firestore no aplica porque LAGUN ya usa Supabase para almacenar y consultar reportes. El chat general, los contadores por dispositivo y el borrado de conversaciones quedan fuera porque el seguimiento se organiza por ticket y requiere conservar la trazabilidad del caso. El intercambio de mensajes y capturas tendría sentido dentro de un ticket de soporte y queda pendiente de evidencia.

Evidencias de código y pruebas automatizadas. [Pantalla de Reportes](lagun_mobile/lib/widgets/incident_report_screen.dart) · [Repositorio de tickets](lagun_mobile/lib/services/supabase_ticket_repository.dart) · [Pruebas de interfaz](lagun_mobile/test/incident_report_screen_test.dart) · [Prueba de recuperación de escritura](lagun_mobile/test/services/ticket_service_recovery_test.dart)

### Práctica 8. Evaluación de calidad mediante pruebas de caja negra

La evaluación se centró en lo que puede observar un usuario de LAGUN Mobile al introducir datos, cambiar de pantalla y volver a consultar un registro. El responsable del proyecto reportó haber realizado la evaluación. La matriz identifica el resultado que puede sustentarse con las capturas, las pruebas automatizadas o las respuestas del servidor disponibles. Los detalles de una ejecución manual quedan pendientes cuando todavía no hay evidencia adjunta del caso.

| ID | Requisito | Entrada, condición y criterio de aceptación | Resultado y evidencia |
| --- | --- | --- | --- |
| CN-01 | Operación · Iniciar sesión | Enviar un correo y una contraseña válidos. Debe abrirse la pantalla principal después de recibir una sesión válida. | La navegación se comprobó con autenticación simulada en la [prueba de inicio de sesión](lagun_mobile/test/login_screen_test.dart). |
| CN-02 | Operación · Publicar una noticia con foto | Con una cuenta de escritor o administrador, completar título, contenido, categoría y portada. Elegir **Publicado**. Debe aparecer «Noticia publicada» y mostrarse la noticia con su portada. | Verificado en el emulador. La noticia «Nueva» y el mensaje aparecen en la [captura](lagun_mobile/evidencias/practica6/telemetria_reloj_movil.png). |
| CN-03 | Operación · Buscar en el archivo | Escribir «Nueva» en **Noticias → Archivo** y pulsar **CONSULTAR**. Deben aparecer coincidencias por título y un resultado debe abrir su contenido. | Supabase devolvió dos coincidencias con contenido. La visualización y apertura de un resultado pasaron la [prueba de interfaz](lagun_mobile/test/consulta_web_test.dart). |
| CN-04 | Operación · Registrar un reporte | Enviar un título, una descripción y una categoría válidos. El formulario debe confirmar el envío y el ticket debe aparecer una vez en el historial. | Alta y actualización del historial verificadas con un repositorio simulado en las [pruebas de Reportes](lagun_mobile/test/incident_report_screen_test.dart). |
| CN-05 | Validación · Formato del correo | Enviar `correo-incompleto` desde el inicio de sesión. Debe aparecer un mensaje de validación y la pantalla debe permanecer en el formulario. | Verificado en la [prueba de inicio de sesión](lagun_mobile/test/login_screen_test.dart). |
| CN-06 | Validación · Longitud de la contraseña nueva | Intentar registrar una cuenta con un correo válido y una contraseña de siete caracteres. Debe aparecer el mensaje de longitud y el registro debe permanecer en el formulario. | Verificado en la [prueba de registro](lagun_mobile/test/register_screen_test.dart). |
| CN-07 | Validación · Reporte vacío | Intentar enviar un reporte sin título ni descripción. El formulario debe mostrar las validaciones y el historial debe conservar su tamaño. | Rechazo del envío verificado en las [pruebas de Reportes](lagun_mobile/test/incident_report_screen_test.dart). |
| CN-08 | Persistencia · Noticia publicada | Guardar una noticia y volver a abrir la app. La misma noticia debe conservar título, portada y categoría. | La publicación y la portada están documentadas en CN-02. Falta adjuntar evidencia de la categoría y la portada después de reabrir la app. |
| CN-09 | Consistencia · Fuentes de noticias | Modificar la profesión de una fuente, cerrar y reabrir la app con la misma cuenta. Debe conservarse el cambio. Si se elimina la fuente y se vuelve a consultar, debe desaparecer del listado. | Actualización y eliminación verificadas en la [prueba de interfaz](lagun_mobile/test/directorio_screen_test.dart) con almacenamiento simulado. Se comprobó la persistencia en un archivo SQLite local. Queda pendiente la evidencia del recorrido al reabrir la app en el emulador. |
| CN-10 | Permisos · Herramientas editoriales | Abrir **Perfil** como lector y luego como escritor. El lector no debe ver **Nueva noticia** ni **Fuentes de noticias**. El escritor debe ver ambas opciones en Android. | La disponibilidad de **Fuentes de noticias** se comprobó para lector, escritor y administrador en la [prueba de roles](lagun_mobile/test/directorio_screen_test.dart). Falta adjuntar evidencia equivalente de **Nueva noticia**. |
| CN-11 | Permisos · Reportes por cuenta | Registrar un reporte con la cuenta A y abrir **Reportes** con la cuenta B. A debe ver su reporte y B solo debe ver los de su propia cuenta. | El filtro por usuario se verificó con un cliente simulado en la [prueba del repositorio](lagun_mobile/test/supabase_ticket_repository_test.dart). Falta evidencia de la comprobación con dos sesiones reales y las políticas de Supabase. |
| CN-12 | Manejo de errores · Consulta sin Internet | Abrir **Noticias → Archivo**, desactivar la conexión y pulsar **CONSULTAR**. Debe desaparecer el indicador, aparecer «No fue posible obtener la información» y quedar disponible el botón para reintentar. | El mensaje y el fin de la carga se verificaron con una [pérdida de conexión simulada](lagun_mobile/test/consulta_web_test.dart). Falta evidencia del reintento tras recuperar la conexión en el emulador. |

**Criterio de aceptación.** Las pruebas aportan evidencia de publicación, validaciones, navegación y manejo de fallos simulados. Para justificar la aceptación de la entrega completa, los casos de persistencia tras reabrir y de acceso con dos cuentas requieren evidencia propia. Si una cuenta puede consultar el reporte de otra o pierde datos al reabrir la app, el defecto bloquea la aceptación hasta que se corrija y se repita el caso.
