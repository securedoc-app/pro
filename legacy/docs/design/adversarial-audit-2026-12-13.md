# Auditoría adversarial · SecureDoc

Fecha: 2026-12-13
Árbitro: subagente independiente
Veredicto: **RECHAZADO**

## Por qué

El piloto funciona, pero la Opción A todavía no es multi-tenant segura. Hay
contradicciones entre lo declarado y lo implementado.

## Hallazgos críticos

1. `TENANT_FIREBASE_SERVICE_ACCOUNT` es un secreto global, no por tenant.
2. Los usuarios sin `tenant/main` caen al workspace y Firebase centrales.
3. El registro no crea el tenant ni instala la GitHub App.
4. Archivos usa el PAT del usuario, no la instalación de la GitHub App.
5. Los servicios se autoautorizan: host y escritura sin confirmación real.
6. La CSP permite `connect-src https:`; el catálogo no controla la red.
7. Las librerías no están conectadas al runner.
8. Los releases no son idempotentes ni reversibles.
9. Los conteos se cortan en 500/300 y ocultan errores.
10. La documentación dice que la shell es de solo lectura, pero ya escribe y publica.

## Lo que sí está bien

- Una sola GitHub App.
- Workspace y Firebase del piloto separados.
- Tags privados en el usuario y públicos en el catálogo.
- 22 punteros remapeados.
- App importada migrada y operativa.
- 361 tests verdes.
- Sin private keys ni PAT reales en el repositorio.

## Correcciones ya aplicadas en esta iteración

- Cerrado el `<script>` mal formado de `run.html`.
- Título y botón del runner ya no están hardcodeados a Tetris.
- `aria-live` en el estado.
- Botón de release deshabilitado hasta abrir una app.

## Puerta para la próxima revisión

No se vuelve a pedir aprobación Awwwards hasta que exista:

1. `tenantFor` fail-closed: sin tenant, no hay operación.
2. Registro/provisioning que cree `tenant/main`.
3. Segundo tenant real con GitHub y Firebase propios.
4. Secreto Firebase resuelto por tenant, no global.
5. Archivos con installation token.
6. Servicios con host/escritura/expiración verificados.
7. CSP por app.
8. Pruebas E2E de aislamiento y runner.
9. Documentación actualizada.

## Criterios de experiencia

- Sistema de componentes, sin estilos inline.
- Skeletons, estados vacíos y de error diseñados.
- Diálogo accesible en lugar de `window.confirm`.
- Responsive 360/390/768/1024/1440.
- WCAG 2.2 AA.
- Cero errores de consola.
- Conteos exactos o etiquetados como parciales.

## Conclusión

Hay una demo funcional, no un producto terminado. La prioridad no es embellecer:
es cerrar el aislamiento multi-tenant y sustituir las autopistas de compatibilidad.

## Ronda 3

- `tenantFor` fail-closed.
- Endpoint de provisioning por instalación.
- Registro intenta crear `tenant/main`.
- Service account resuelta por `projectId`, con mapa por tenant y fallo cerrado si no coincide.
- Pendiente: desplegar broker, crear segundo tenant y ejecutar prueba negativa.

## Ronda 5 · Broker desplegado

Verificado en producción:

```text
GET  /v1/apps      200 · 23 apps
GET  /v1/structure 200 · 23 apps
GET  /v1/tenant    200 · installation 192148950
UID sin tenant      500 TENANT_NOT_PROVISIONED
Provision workspace no seleccionado 500 WORKSPACE_NOT_SELECTED
```

Fail-closed activo. El provisioning rechaza instalaciones que no tengan el
workspace seleccionado.

Hallazgo: en el piloto, `profile.ghUser` es `securedoc-app` (dueño histórico
del PAT), mientras la instalación es de `suarezfco65`. Por eso el provisioning
del piloto no valida todavía. Es una inconsistencia de datos legacy, no del
endpoint; un usuario nuevo cuyo token y cuenta GitHub coincidan sí valida.

Pendiente: corregir el perfil legacy del piloto o migrar su PAT, y crear un
segundo tenant real para la prueba A→B.

## Ronda 6 · Segundo tenant de staging y aislamiento A→B

Se registró un tenant B temporal:

```text
uid                 tenant-b-staging
githubOwner         securedoc-app
installation        191826257
workspace           securedoc-app/securedoc-workspace
firebaseProjectId   securedoc-staging-broker
```

Resultado real:

```text
A  suarezfco65   suarezfco65/securedoc-workspace   doc-data-d255f          23 apps  41 colecciones
B  securedoc-app securedoc-app/securedoc-workspace securedoc-staging-broker 22 apps   0 colecciones
```

El resolver devolvió proyectos, workspaces y conteos distintos. No hubo cruce
A→B en `/v1/structure` ni en `/v1/tenant/data`.

El tenant B se eliminó después de la prueba. No se usaron datos de producción
del piloto.

## Ronda 7 · Provisioning real corregido y verificado

Hallazgo: el router resolvía `tenantFor` antes de `/v1/tenant/provision`, por lo
que un usuario nuevo nunca podía provisionarse.

Corregido: provisioning, `/v1/apps` y `/v1/tenant/services` se resuelven antes
del tenant.

Prueba real con UID temporal y staging:

```text
POST /v1/tenant/provision  200
GitHub                     securedoc-app/securedoc-workspace
Firebase                   securedoc-staging-broker
GET /v1/structure          200
```

El usuario temporal y su tenant se eliminaron después. El flujo ya funciona
para un usuario cuyo `profile.ghUser` coincide con la cuenta de la instalación.

Pendiente: corregir la inconsistencia legacy del piloto y registrar un segundo
usuario real desde la interfaz.

## Ronda 8 · Archivos sin PAT en el navegador

Se añadió `GET /v1/files/token`: el broker emite un token efímero de la
instalación del tenant. El runner ya no descifra `users/{uid}.github` para
Archivos.

Prueba real:

```text
GET /v1/files/token  200
owner                suarezfco65
installation         192148950
expiresAt            ~50 min
repos                suarezfco65/securedoc-workspace
```

El token no se imprime en la interfaz y no entra al iframe. Limitación: la
instalación solo tiene el workspace; los repositorios de Archivos deben
seleccionarse en la GitHub App.

## Ronda 9 · Librerías versionadas

El runner pasa `libVersions` a `AppRunner` desde `users/{uid}.libraries`.
`AppRunner` reescribe las URLs `securedoc-libs@main/<slug>/lib.js` con la
versión publicada. Esto conecta el catálogo de librerías sin cargar el módulo
completo de edición.

Pendiente: probar una app que use librerías y verificar el cache-busting real.

## Ronda 10 · Servicios endurecidos

- Los servicios con token exigen `confirmedHost` igual al host de la URL.
- Se rechaza un token con `expiresAt` vencido.
- Las escrituras de servicios quedan bloqueadas por defecto (`confirmWrite` false).
- `danzas` tiene host `ilovebiodanza.top` y vence en 2027; los metadatos existen.

Pendiente: confirmación de host para servicios nuevos y una CSP por app. El
bloqueo de escritura es deliberado hasta tener diálogo de consentimiento.
