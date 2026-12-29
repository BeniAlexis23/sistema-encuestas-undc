# Arquitectura y reglas del sistema

## Cliente y servidor

El navegador accede al frontend en el puerto 3000. Next.js sirve la interfaz y reenvía `/api/*` a Express en `127.0.0.1:4000`. Express valida sesiones, permisos y datos antes de acceder a MySQL. Las credenciales de base no se incorporan al navegador. Los componentes UI siguen el patrón de shadcn/ui (código local, Radix Slot, variantes y tokens CSS), con el catálogo configurado en `frontend/components.json`.

## Datos

- `offices` y `users`: organización y cuentas; contraseñas con bcrypt.
- `sessions`: hash del token aleatorio y vencimiento; cookie HttpOnly, SameSite Strict. Desactivar usuario o cambiar su clave revoca sus sesiones.
- `surveys`: propietario, oficina, título, código, versión, fecha y documento JSON de preguntas. El estado de publicación y las mutaciones se serializan con bloqueo de fila.
- `responses`: respuesta, identificación cuando corresponde, clave de envío para idempotencia y fecha UTC. En enlace abierto se guarda un hash del identificador aleatorio del navegador, limitado a la encuesta.
- `invitations`: hash del token de acceso y marca de uso. No guarda destinatarios ni tiene una clave que relacione cada invitación con una respuesta.

Los responsables acceden únicamente a registros creados por su cuenta. La API aplica el mismo control a edición, duplicación, exportación, resultados e invitaciones. La oficina no se acepta del cliente al crear como responsable; se toma de su cuenta.

## Publicación

```mermaid
stateDiagram-v2
  [*] --> Borrador
  Borrador --> Publicada: Guardar, validar metadatos y publicar
  Publicada --> Cerrada: Cerrar recepción
  Cerrada --> Publicada: Reabrir
  Borrador --> Archivada: Archivar
  Publicada --> Archivada: Archivar
  Cerrada --> Archivada: Archivar
```

Solo un borrador sin publicación puede editar preguntas y configuración. Duplicar cualquier encuesta crea un borrador sin respuestas y con nuevo enlace; conserva el código como referencia, pero deja versión y fecha vacías para registrar sus datos aprobados.

## Envíos y anonimato

Una transacción bloquea la encuesta, valida recepción, respuestas y datos requeridos, consume la invitación cuando existe y crea la respuesta. Los envíos simultáneos no pueden consumir dos veces un token. Un reintento con la misma clave de envío confirma la recepción anterior sin duplicarla.

El modo anónimo descarta cualquier identidad recibida y no guarda el vínculo de la invitación. No se registran IP o User-Agent en la tabla de respuestas. Esto no elimina la posibilidad de que los textos libres o un grupo pequeño permitan inferir una identidad; la interfaz pide evitar datos personales. Las invitaciones no guardan fecha de uso, aunque el proyecto no pretende ofrecer anonimato criptográfico frente al administrador de infraestructura.

El control del enlace abierto se basa en un identificador guardado en el navegador. Cambiar de navegador, dispositivo o borrar almacenamiento permite responder de nuevo. Las invitaciones garantizan un envío por enlace, no una persona única si un responsable entrega varios enlaces a la misma persona.

## Estadísticas

Los porcentajes de opciones usan la cantidad de respuestas válidas de esa pregunta. En múltiple selección una persona puede contarse en varias opciones. Los promedios de escalas incluyen el cero y excluyen omisiones. Las matrices calculan medias por fila y dimensión si sus opciones comienzan por un número (como `1 Muy insatisfecho`). Si la escala de una matriz es textual, se muestran distribuciones sin una media numérica. La media de dimensión usa todas las celdas válidas de la matriz. No se aplica un umbral global ni se interpreta la recomendación 0–10 como NPS automáticamente.

Excel incluye metadatos, respuestas y resumen; los comentarios se escriben como texto, incluso si comienzan con `=`. Los resultados y exportaciones aplican los mismos permisos.

## Límites de la primera versión

No hay adjuntos, saltos condicionales, envío de correo, recuperación de clave por correo ni publicación en Internet. Un administrador general puede restablecer claves desde el panel. Los resultados se actualizan al abrir o refrescar su pantalla. Esta versión local carga el conjunto de respuestas para calcular el resumen; una evolución para grandes volúmenes deberá paginar y agregar en el servidor.

El PDF original no define obligatoriedad: la plantilla inicial deja las preguntas opcionales y permite configurarlas antes de publicar. Conserva literalmente los rangos demográficos, incluidos sus intervalos ambiguos, conforme a la decisión del usuario. Código `F-A02.01-RH-025`, versión `02`, fecha `2024-06-06`.
