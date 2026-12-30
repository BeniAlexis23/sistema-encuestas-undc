# Sistema de encuestas UNDC

Sistema de encuestas de la Universidad Nacional de Cañete. Frontend Next.js/React y API Express/Node.js con TypeScript, Tailwind CSS, componentes shadcn/ui y MySQL.

**Producción con Docker y Dokploy** — Sigue la [guía de despliegue](docs/DOKPLOY.md) para configurar el dominio, HTTPS, las credenciales iniciales y las copias de seguridad. Las instrucciones de Windows que siguen son para desarrollo local.

## Iniciar en este equipo (Windows)

Requisitos: Node.js 24 LTS, pnpm 11.25.0 y MySQL Community 8.4. En este equipo se detectó MySQL en Laragon; se utiliza una **instancia exclusiva del proyecto**, con datos en `.local/mysql` y puerto `3307`. No modifica las bases de Laragon o XAMPP. XAMPP contiene MariaDB y no es la base usada por esta aplicación.

El gestor del proyecto está fijado en `packageManager`. Los paquetes `frontend` y `backend`, los ajustes de instalación y las versiones corregidas de dependencias transitivas se definen en `pnpm-workspace.yaml`. Debe versionarse `pnpm-lock.yaml` para reproducir la instalación; en CI utiliza `pnpm install --frozen-lockfile`.

```powershell
pnpm install
pnpm run local:setup
pnpm run build
pnpm run start
```

Abre [http://localhost:3000](http://localhost:3000). Las credenciales generadas para el administrador y el responsable de Recursos Humanos están en `.local/access.txt`. Son distintas en cada instalación; no se incluyen en el código ni en Git. La plantilla inicial queda como borrador y no contiene respuestas inventadas.

`local:setup` crea la instancia si hace falta, genera contraseñas, configura archivos `.env`, aplica migraciones y carga cuentas iniciales. Repetirlo conserva cuentas, contraseñas y encuestas existentes. Si MySQL está en otra ubicación:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-local.ps1 -MySqlPath "C:\ruta\mysql\bin\mysqld.exe"
```

En sesiones posteriores, ejecuta `pnpm run local:db` antes de `pnpm run start`. Para desarrollar utiliza `pnpm run dev` en lugar de `start`. Cierra frontend y API con Ctrl+C. Para detener limpiamente la instancia MySQL del proyecto ejecuta `node scripts/stop-db.mjs`; el script comprueba su directorio de datos antes de detenerla y no modifica otras instancias.

## Probar desde celulares y otros equipos

Después de preparar y compilar el sistema:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-lan.ps1
# O indica explícitamente la dirección del equipo:
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-lan.ps1 -LanAddress 192.168.1.50
```

El script muestra la dirección disponible en la red y permite tanto ese origen como localhost en la API. Abre el panel mediante la dirección LAN **antes de copiar enlaces**. Si compartes `localhost`, cada participante intentará conectar a su propio equipo.

Los dispositivos deben estar en una red con comunicación entre clientes y el puerto web `3000` permitido en el equipo anfitrión. El sistema no cambia reglas de firewall automáticamente. Express (`4000`) y MySQL (`3307`) escuchan únicamente en `127.0.0.1`. Si una política de OTI impide la conexión, solicita habilitar únicamente el puerto web para la subred de prueba. Los enlaces dejan de servir si cambia la IP del equipo; una reserva de IP ayuda a mantenerlos estables.

La primera prueba usa **datos ficticios**. El despliegue con información real requiere configurar HTTPS y el entorno de producción; esta entrega no publica el sistema en Internet. La comprobación desde un segundo dispositivo físico debe realizarse en la red de la oficina.

## Uso

1. El administrador general crea oficinas y cuentas responsables desde **Oficinas y usuarios**. Cada responsable gestiona sus propias encuestas; el administrador ve todo.
2. Crea una encuesta en blanco o usa la plantilla **F-A02.01-RH-025**. Edita secciones, preguntas, matrices, opciones y obligatoriedad.
3. En **Configuración**, registra título, código aprobado, versión y fecha; define anonimato, datos de identificación y enlace abierto o invitaciones.
4. Guarda y prueba la **Vista previa**. Publicar guarda el borrador y verifica los metadatos. Después de publicar, las preguntas quedan bloqueadas incluso sin respuestas.
5. En **Compartir**, copia el enlace público o genera invitaciones. Los enlaces individuales se muestran solo al generarlos: cópialos o descarga su TXT en ese momento. Cada invitación admite un envío. No se envían correos desde el sistema.
6. En **Resultados**, revisa gráficos, comentarios y respuestas individuales, o descarga Excel con metadatos, respuestas y resumen. Actualiza para ver nuevos envíos.
7. Puedes cerrar y reabrir recepción. Archivar cierra definitivamente esa aplicación y conserva resultados. Duplicar crea un borrador sin respuestas, con nuevo enlace y versión/fecha pendientes.

## Validación

```powershell
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run test:e2e
```

Las pruebas de API utilizan **solo `encuestas_undc_test`**, creada por la preparación local. Crean registros propios y los eliminan al finalizar; no usan ni vacían la base de la aplicación. Las pruebas de navegador requieren el sistema iniciado en `localhost:3000`, las cuentas locales y Microsoft Edge instalado (o configurar `E2E_BROWSER_CHANNEL`). Generan sus propios formularios y los limpian al terminar. Consulta [docs/VALIDACION.md](docs/VALIDACION.md).

## Organización

```text
frontend/src/
  app/                 Rutas de acceso, administración y formulario público
  components/ui/       Componentes shadcn/ui adaptados a la identidad UNDC
  components/          Editor, formulario, estructura del panel y avisos
  lib/                 Contratos TypeScript, API y utilidades
backend/src/
  app.ts               Rutas REST y validación de acceso
  domain/              Plantillas, validación de respuestas y estadísticas
  migrations/          Esquema MySQL versionado
  scripts/             Preparación, migraciones y carga inicial
  db.ts                Pool MySQL y transacciones
  server.ts            Arranque de la API
backend/test/          Pruebas de dominio e integración con MySQL
scripts/               Inicio de base y acceso por LAN en Windows
e2e/                   Pruebas de recorrido completo en navegador
```

La definición de una encuesta (secciones, preguntas y opciones) se guarda como un documento JSON en MySQL. La publicación lo hace inmutable; respuestas e invitaciones son registros separados con integridad referencial. Esta elección permite representar distintos tipos de preguntas sin perder la estructura del formato.

## Configuración manual de base existente

Si prefieres utilizar otra instancia **MySQL**, crea una base y un usuario exclusivos con permisos para migraciones y operaciones sobre esa base. Copia `backend/.env.example` a `backend/.env` y `frontend/.env.example` a `frontend/.env.local`; ajusta host, puerto y credenciales. `DB_SERVER_PUBLIC_KEY` admite la ruta de la clave pública de confianza del servidor para autenticación MySQL 8.4 y se resuelve respecto a `backend/`; no se activa la recuperación automática de claves. En una instancia externa establece la clave correcta o configura TLS en el pool antes de usar información real. Luego ejecuta `pnpm run db:migrate` y `pnpm run db:seed`. La carga inicial exige un correo y una contraseña propia de al menos 6 caracteres y hasta 72 bytes.

No publiques `.env`, `.local/`, claves privadas ni copias de la base. El escudo y el formato de referencia pertenecen a la identidad institucional suministrada por el usuario.
