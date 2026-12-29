# Validación de la entrega local

## Resultado verificado el 29 de diciembre de 2026

- Compilación de producción de frontend y backend: correcta.
- TypeScript de ambos proyectos: correcto.
- Pruebas de API y dominio contra MySQL: 13 aprobadas.
- Pruebas de navegador Microsoft Edge: 3 aprobadas. Incluyen creación, edición, vista previa sin guardar respuestas, publicación, envío móvil, rechazo de repetición por navegador, resultados, descarga Excel, cierre, duplicación y recorrido completo de los 21 enunciados del formato institucional.
- Acceso y autenticación mediante `http://192.168.1.254:3000` desde un navegador del propio equipo con tamaño móvil: correctos. Esto no sustituye la prueba desde un segundo dispositivo físico.
- Reinicio limpio de MySQL con el script del proyecto, reinicio de API/frontend y consulta de una respuesta guardada previamente: correcto. Se eliminaron los registros ficticios de esa comprobación.
- Repetición de `pnpm run local:setup`: conservó las cuentas y encuestas existentes.
- Resolución de dependencias: instalación final sin vulnerabilidades reportadas por el gestor de paquetes. Las versiones resueltas están registradas en `pnpm-lock.yaml`; las dependencias de Excel usan las versiones corregidas indicadas en `pnpm-workspace.yaml`.

Las capturas de revisión están en `.local/screenshots/`. Los formularios y respuestas generados por las pruebas se limpiaron; la aplicación conserva la plantilla inicial como borrador sin respuestas.

## Migración a pnpm

El proyecto utiliza pnpm 11.25.0, fijado en `package.json`, y los paquetes se organizan mediante `pnpm-workspace.yaml`. El lockfile compartido es `pnpm-lock.yaml`.

La migración se verificó con una instalación limpia mediante `pnpm install --frozen-lockfile`, las comprobaciones TypeScript, la compilación de producción, las 13 pruebas de API y dominio y las 3 pruebas de navegador. El comando `pnpm run local:setup` también se ejecutó correctamente sin modificar cuentas ni encuestas existentes.

## Comprobaciones automatizadas

`pnpm run test` valida contra una base MySQL de pruebas independiente: sesiones, acceso por oficina/creador, protección de origen, metadatos, preguntas inmutables, validación de respuestas, anonimato, identificación configurable, idempotencia, repeticiones por navegador, concurrencia de invitaciones, duplicación, estados y apertura del Excel exportado. También comprueba promedios, porcentajes y opciones del PDF.

`pnpm run typecheck` comprueba TypeScript en frontend y backend. `pnpm run build` compila ambos proyectos y genera la aplicación Next para ejecución local.

`pnpm run test:e2e` recorre la interfaz con navegador real, en escritorio y vista móvil. Requiere MySQL, API y frontend iniciados, Microsoft Edge disponible y las credenciales generadas en `backend/.env`. Los datos creados son ficticios y se eliminan al terminar.

Para incluir la prueba de la dirección de red del anfitrión:

```powershell
$env:E2E_LAN_URL='http://192.168.1.254:3000'
pnpm run test:e2e
```

Ajusta esa IP si cambia la dirección de la computadora. El arranque por LAN debe permitir ese origen en la API.

## Prueba física en oficina

Esta lista requiere un segundo dispositivo real y no se considera completada con una simulación de tamaño móvil:

1. Iniciar con `scripts/start-lan.ps1` y abrir el panel usando la dirección LAN mostrada.
2. Publicar una encuesta de prueba y copiar el enlace desde ese panel.
3. Abrir el enlace desde un celular conectado a la misma red, completar y enviar.
4. Confirmar recepción en el panel y coherencia en Excel.
5. Probar una invitación y comprobar que no permite otro envío con un formulario nuevo.
6. Reiniciar API y frontend y verificar que las respuestas permanecen.

Si el segundo dispositivo no conecta, comprobar IP, aislamiento Wi-Fi y permisos del puerto 3000 con OTI. La aplicación no cambia el firewall ni expone MySQL en la LAN.
