# Producción en Dokploy

El despliegue usa Docker Compose en un solo servidor. Traefik recibe HTTPS y dirige todo el dominio a `undc-web:3000`. Next.js reenvía `/api/*` a `undc-api:4000`. Solo la API comparte la red privada de `undc-db:3306` con MySQL 8.4. Ningún servicio publica puertos del host. El ejemplo usa `encuestas.undc.edu.pe`. Confirma el nombre con la universidad antes de configurarlo.

## Primer despliegue

1. Publica los cambios en la rama que usará Dokploy. En un proyecto de producción crea un servicio **Docker Compose** con origen GitHub, repositorio `BeniAlexis23/sistema-encuestas-undc`, rama `main` si allí están los cambios y archivo `./docker-compose.yml` en la raíz. Usa Compose, ya que las imágenes se construyen en el servidor.
2. En **Environment** activa **Create .env file** y completa las cinco variables de [.env.production.example](../.env.production.example). Guarda los secretos en el gestor de contraseñas institucional. Nunca subas el archivo rellenado a Git.
3. Pide al responsable de DNS un registro **A** con nombre `encuestas` en la zona `undc.edu.pe`, dirigido a la IPv4 pública del servidor de Dokploy. Configura AAAA solo si el mismo servicio funciona por IPv6. Para la primera emisión utiliza DNS directo. Permite TCP 80 y 443 hacia Traefik. No abras 3000, 4000 ni 3306 para esta aplicación.
4. En **Domains** añade el host sin protocolo, servicio **undc-web**, ruta **/**, puerto de contenedor **3000**, HTTPS activo y certificado **Let's Encrypt**. No elimines el prefijo de la ruta. Si tu panel requiere desplegar para listar servicios, despliega primero sin dominio y vuelve a desplegar al añadirlo. Conserva la red por defecto entre web y API. Comprueba en la vista previa de Compose que solo la web se conecta a la red de Traefik.
5. Ejecuta **Deploy** y comprueba que los tres servicios estén saludables. Entra en `https://encuestas.undc.edu.pe/api/health` y confirma que devuelve `{"status":"ok","database":"mysql"}`. Verifica el certificado y la redirección desde HTTP. Si falta la redirección, configúrala en Traefik antes de compartir enlaces.
6. Entra en `/login`, verifica el panel y guarda la clave. Retira las dos variables `SEED_ADMIN_*` de Environment y redespliega. El administrador existente se conserva. Crea una encuesta de prueba desde la plantilla, publícala, responde desde otra red y revisa el Excel antes de recoger datos reales.

| Variable | Valor |
| --- | --- |
| APP_ORIGIN | Ejemplo `https://encuestas.undc.edu.pe`. Debe coincidir con el dominio HTTPS, sin ruta ni barra final. |
| MYSQL_ROOT_PASSWORD | Clave exclusiva del administrador de MySQL. |
| DB_PASSWORD | Clave del usuario encuestas_app. Debe ser distinta de la anterior. |
| SEED_ADMIN_EMAIL | Correo institucional del primer administrador del sistema. |
| SEED_ADMIN_PASSWORD | Contraseña inicial independiente, mínimo 6 caracteres y máximo 72 bytes. Para producción se recomienda usar al menos 16 caracteres aleatorios. |

Para las tres contraseñas, ejecuta `openssl rand -hex 24` tres veces y guarda cada resultado por separado. El primer arranque crea las tablas, la oficina de Recursos Humanos y el administrador. No crea usuarios de prueba ni importa la base de Windows. La plantilla se selecciona al crear una encuesta. Cambiar las variables iniciales no restablece contraseñas. Si necesitas rotar claves de MySQL, coordina el cambio dentro de MySQL con las variables de Dokploy y la configuración de respaldos.

## Dominio y enlaces

El mismo dominio sirve el panel en `/admin`, el acceso en `/login`, los formularios en `/s/<identificador>` y la API en `/api`. La API es accesible por la web y controla permisos. No se asigna un dominio por encuesta. Los enlaces se generan con el dominio desde el que se abre el panel. Trata los enlaces de invitación como secretos y evita registrar parámetros de consulta en proxies y analítica.

Si cambia la IP, actualiza DNS y conserva el nombre y los datos. Si cambia el nombre, configura el DNS y el certificado nuevos, cambia APP_ORIGIN y redespliega. Mantén una redirección HTTPS del dominio antiguo al nuevo que conserve la ruta y los parámetros de invitación. Los usuarios deberán iniciar sesión de nuevo y el control por navegador de enlaces abiertos se reinicia al cambiar de origen.

## Operación y recuperación

- El volumen `mysql_data` conserva los registros y `mysql_ca` comparte únicamente el certificado público de la autoridad de MySQL con la API. Mantén el mismo proyecto Compose y servidor. Evita eliminar los volúmenes. Al migrar de servidor restaura los datos antes de habilitar tráfico.
- En **Backups** del Compose configura MySQL, servicio `undc-db`, base `encuestas_undc`, contraseña root y destino S3 cifrado fuera del servidor. Programa una copia diaria y otra antes de actualizar. Revisa la retención con la universidad. Realiza una copia manual y verifica una restauración en un entorno aislado. Comprueba las cuentas, el número de encuestas, las respuestas y una exportación. No uses datos reales hasta validar esta recuperación.
- Para actualizar, respalda, despliega la revisión y repite las comprobaciones. El esquema inicial usa CREATE TABLE IF NOT EXISTS. Los cambios futuros a tablas existentes requieren migraciones explícitas. Volver al código anterior no revierte cambios de datos.
- Se presupone una instancia de API, con límites de solicitudes en memoria y una sola pasarela Next.js delante de Express. Traefik debe gestionar las cabeceras reenviadas sin confiar en cabeceras arbitrarias del cliente. Revisa esta configuración si añades CDN o réplicas. El cálculo de resultados y Excel carga las respuestas en memoria. Prueba la carga prevista antes de una campaña masiva.
- Si aparece 502, revisa el servicio, el puerto interno, las redes y los registros de salud. Para 403 comprueba la coincidencia exacta de APP_ORIGIN y el dominio del navegador. Si MySQL no inicia, revisa espacio en disco, volumen y credenciales antes de cualquier reinicialización.

Documentación oficial de Dokploy sobre [Compose y variables](https://docs.dokploy.com/docs/core/docker-compose), [dominios](https://docs.dokploy.com/docs/core/docker-compose/domains) y [respaldos](https://docs.dokploy.com/docs/core/databases/backups).
