# Propuesta estructural · GitHub como fuente de verdad, Firebase como plano de control

**Fecha:** 2026-12-11  
**Alcance:** nueva arquitectura para una app que combine Archivos, Desarrollo, Aplicaciones y Catálogo.  
**Decisión central:** no elegir GitHub *o* Firebase. Separar responsabilidades.

## 1. Decisión rectora

```text
GitHub   = contenido versionable e inmutable
Firebase = identidad, permisos, índices, punteros y datos vivos
Navegador = copia de trabajo y cache
```

En concreto:

- **GitHub guarda** specs, prompts, cambios, código, librerías, artefactos, migraciones, manifiestos y releases.
- **Firebase guarda** usuarios, permisos, punteros pequeños, catálogo indexado, soporte, bloqueos y datos de ejecución de las apps.
- **Los datos de runtime de una app no van a GitHub.** GitHub no es una base de datos operativa.

Esto elimina la mayor parte de las restricciones actuales sin convertir GitHub en un Firestore peor.

## 2. Por qué no guardar todo en GitHub

GitHub es excelente para:

- historial inmutable;
- commits y tags;
- revisión de cambios;
- código y texto;
- releases reproducibles;
- auditoría.

GitHub no es adecuado para:

- consultas en tiempo real;
- escrituras de alta frecuencia;
- datos de usuario con permisos por fila;
- transacciones;
- búsquedas;
- chat;
- datos operativos que cambian cada pocos segundos.

Por eso el reparto debe ser estricto.

## 3. Reparto de responsabilidades

| Dato | Fuente de verdad | Copia/index |
|---|---|---|
| Código de app | GitHub | Cache local / release |
| Spec funcional | GitHub | Firebase solo hash/pointer |
| Prompt original | GitHub | — |
| Solicitudes de cambio | GitHub | Firebase estado/pointer |
| Artefactos | GitHub | Descarga bajo demanda |
| Librerías | GitHub | Firebase índice mínimo |
| Versiones publicadas | GitHub tags/commits | Firebase puntero |
| Catálogo | Firebase índice | GitHub fuente pública |
| Archivos personales | GitHub | Firebase metadatos mínimos |
| Datos de app | Firebase del usuario | — |
| Perfil, tokens, frase | Firebase cifrado | — |
| Soporte | Firebase | — |
| Bloqueos y concurrencia | Firebase | — |

## 4. Topología de repositorios

### Recomendación inicial: workspace privado por usuario

```text
securedoc-workspace/                  (privado, uno por usuario)
  .securedoc/
    workspace.json
  apps/
    <appId>/
      manifest.json
      spec/
        current.json
        schema.json
      changes/
        <changeId>.json
      prompts/
        <timestamp>-<kind>.md
      src/
        index.html
      artifacts/
        ...
      migrations/
        0001_....json
  libs/
    <libraryId>/
      manifest.json
      lib.js
  schemas/
    ...
```

Ventajas:

- un solo token y un solo repo por usuario;
- cambios atómicos entre app, spec y manifiesto;
- búsqueda y auditoría sencillas;
- menos proliferación de repos;
- el usuario puede clonar todo su taller.

Riesgo:

- un repo grande con el tiempo;
- permisos compartidos entre apps;
- clones pesados si se guardan binarios.

Mitigaciones:

- el workspace solo contiene texto y artefactos pequeños;
- los documentos pesados siguen en repositorios de Archivos;
- releases por tag, no copias masivas;
- si una app necesita colaboración o permisos separados, se puede mover a repo propio.

### Repositorios separados

- `securedoc-libs`: librerías públicas reutilizables.
- `securedoc-catalog`: repositorio público **propiedad de la plataforma**, escrito solo por el broker; una ruta por autor.
- repositorios de Archivos: documentos del usuario.
- opcional: repo por app cuando haya colaboración real.

El workspace privado no puede ser la fuente que descarga un importador anónimo. Por eso, al publicar:

1. se crea el tag inmutable en el workspace privado;
2. se exporta solo el release publicado a `securedoc-catalog`, en un commit/tag público;
3. el catálogo de Firebase apunta al commit público de ese repo de plataforma;
4. el workspace conserva spec, prompts, cambios y artefactos privados.

La fuente de verdad del autor es privada; la fuente de importación es pública y contiene exactamente el release.

### Contrato de export público

Archivos exactos:

```text
manifest.public.json
src/index.html
schema.public.json
checksums.json
dependencies/<lib>/<version>/...
LICENSE
NOTICE
```

- `manifest.public.json` se transforma desde el manifiesto privado y elimina prompts, cambios y rutas privadas.
- `checksums.json` contiene hash y tamaño por archivo.
- Las librerías públicas se incluyen pineadas por versión y hash; si una dependencia no es pública, la app no se publica.
- `LICENSE` y `NOTICE` se generan desde la política de la app; no se aceptan archivos inventados.
- Un escaneo de contenido bloquea prompts, secrets, rutas de workspace y datos privados embebidos en el HTML.
- `publicManifestSha256` se calcula sobre el manifiesto público canónico.
- El broker es el único que escribe el repo público y actualiza el catálogo; test de allowlist y de importación desde `publicCommit`.
- La importación valida todos los hashes; una discrepancia bloquea la importación.

No se debe usar GitHub Pages como mecanismo de versionado. Pages sirve para Archivos; las apps se resuelven por commit/tag.

## 5. Modelo de versionado

### Identidad de una versión

Una versión publicada es un **commit inmutable + tag**:

```text
app/<slug>/rel_01J...
app/<slug>/rel_01K...
app/<slug>/rel_01M...
```

El tag apunta a un commit que contiene, como mínimo:

- `manifest.json`;
- `spec/current.json`;
- `src/index.html`;
- `artifacts/`;
- `prompts/`;
- `migrations/` aplicables;
- `schema.json`.

No se guarda una “versión” como número suelto en Firestore. El número es una etiqueta legible; la verdad es el commit.

### Manifiesto de app

```json
{
  "appId": "app_...",
  "slug": "inventario-taller",
  "name": "Inventario de taller",
  "schemaVersion": 3,
  "appVersion": 5,
  "spec": "spec/current.json",
  "code": "src/index.html",
  "releaseId": "rel_01J...",
  "privateTag": "app/inventario-taller/rel_01J...",
  "sha256": "<hash del HTML>",
  "schemaSha256": "<hash del schema>",
  "dependencies": {
    "libraries": ["fechas@2"],
    "services": ["tasa"]
  },
  "createdAt": "...",
  "updatedAt": "..."
}
```

### Registro de release (fuera del manifiesto)

El manifiesto privado **no contiene** referencias públicas. La publicación se registra en el control plane:

```text
users/{uid}/releases/{releaseId}
  appId
  ownerUid
  releaseId
  appVersion
  privateTag
  privateCommit
  publicTag
  publicCommit
  publicManifestSha256
  checksums[]
  status
  createdAt
```

- `publicTag` es determinista: `catalog/<authorId>/<slug>/<releaseId>`.
- `publicCommit` se escribe después del export público; nunca dentro del tag privado.
- `publicManifestSha256` se calcula sobre el manifiesto público canónico; el privado se identifica por `privateCommit`.
- Un reintento tras un tag huérfano crea un `releaseId` nuevo y un tag nuevo; el `appVersion` se asigna en una transacción del control plane y no se reutiliza.
- La secuencia es: candidato privado → tag privado → export público → registro → puntero.
- Si falla después del tag privado, el tag queda huérfano y se archiva; no se mueve.

### Historial

- El historial de versiones es el historial de Git.
- `publishHistory` en Firebase deja de ser necesario.
- Los tags permiten rollback de código y spec.
- Los hashes siguen existiendo para integridad y catálogo.
- Se pueden conservar los últimos N tags visibles en la UI y consultar el resto en GitHub.

### Rollback

- Rollback de código/spec: mover el puntero de producción al tag anterior.
- Rollback de datos: no es automático. Requiere migración inversa o restauración de respaldo.
- El sistema debe distinguir explícitamente **rollback de release** de **rollback de datos**.

## 6. Firebase como plano de control

### Documento puntero por app

En vez de `devProjects[]` en el documento raíz:

```text
users/{uid}/apps/{appId}
  appId
  slug
  repo: { owner, name, ref }
  manifestPath
  draftCommit
  releaseId
  privateTag
  privateCommit
  publicTag
  publicCommit
  schemaVersion
  appVersion
  revision
  lock
  catalogId
  icon
  appIcon
  updatedAt
```

Es un documento de pocos KB. No contiene HTML, spec ni prompts.

### Catálogo

`catalog/{id}` queda como índice liviano:

```json
{
  "name": "...",
  "authorUid": "...",
  "authorAlias": "...",
  "source": { "owner": "securedoc-platform", "repo": "securedoc-catalog", "path": "catalog/<authorId>/<slug>/<releaseId>/manifest.public.json" },
  "releaseId": "rel_...",
  "publicTag": "catalog/<authorId>/<slug>/rel_...",
  "publicCommit": "<sha>",
  "publicManifestSha256": "...",
  "sha256": "...",
  "schemaVersion": 2,
  "version": 3,
  "publishedAt": "..."
}
```

La UI puede listar/buscar sin descargar código. Al importar, se resuelve el commit exacto.

### Datos de app

Siguen en el Firebase del usuario:

```text
app-<slug>/
  _meta/current        { schemaVersion, appVersion, migrationState }
  <datos>
```

`_meta` es la pieza que permite saber si los datos son compatibles antes de publicar.

### Bloqueos y concurrencia

- `revision` monotónica en el puntero de Firebase.
- `lock` con expiración para una edición exclusiva.
- Actualización de refs de GitHub con el SHA padre esperado.
- Si dos pestañas intentan publicar, una falla y recarga; no se pisa silenciosamente.

### Consistencia entre GitHub y Firebase

No existe una transacción entre GitHub y Firebase. La estrategia debe ser:

- el commit/tag de GitHub es la verdad;
- el puntero de Firebase es una caché de lectura;
- si falla la actualización del puntero, queda un **outbox** con el tag pendiente;
- un reconciliador compara tags/commits con punteros y repara;
- nunca se escribe el código solo en Firebase ni el puntero como única evidencia.

### Outbox

```text
outbox/{eventId}
  uid
  type: release.published|pointer.updated|catalog.updated
  aggregateId
  releaseId
  payload
  status: pending|processing|done|orphan|dead
  attempts
  leaseOwner
  leaseUntil
  fencingToken
  nextRetryAt
  lastError
```

- Worker programado, no “cuando el usuario abra la app”.
- Lease/fencing y TTL; dos workers no pueden avanzar el mismo evento.
- Un tag creado sin outbox se detecta por reconciliación de tags; se crea el evento `orphan` y se archiva o publica según política.
- Dead-letter visible y reintento manual.
- Reconciliación programada; alerta si un release queda huérfano más de 5 minutos.

### Último bueno conocido

GitHub no puede ser un single point of failure de lectura.

- Cada app mantiene un snapshot de producción firmado/hasheado en Firebase o IndexedDB, con TTL.
- La shell sirve desde el snapshot si GitHub falla y marca “sin verificar”.
- El catálogo se sirve desde un release público cacheado/CDN, no desde la API en el camino caliente.
- Un release no se marca “publicado” si no hay snapshot de lectura.

### Modo sin conexión

- El borrador local se conserva en el navegador.
- Los commits de checkpoint pueden quedar en cola.
- El release exige conexión y confirmación; no se publica un tag sin verificación.

## 7. Flujo de trabajo propuesto

### 7.1 Crear

1. Crear app y manifiesto en el workspace.
2. Guardar spec y prompt inicial.
3. Crear commit de definición.
4. Generar código.
5. Crear commit de código.
6. Probar.
7. Crear tag de release.
8. Escribir puntero en Firebase.

### 7.2 Guardar borrador

- El borrador vive en el workspace/Borrador local.
- No se crea un commit por cada tecla.
- Se hace commit en:
  - guardado explícito;
  - cambio de fase;
  - antes de generar un prompt;
  - antes de publicar.
- Si se necesita multidispositivo, se puede usar una rama `draft` o commits agrupados con debounce largo.

### 7.3 Modificar

1. Crear `changes/<changeId>.json` con título, alcance, criterios y baseline.
2. Crear una rama `change/<changeId>` desde el release actual.
3. Generar prompt con:
   - manifiesto;
   - spec baseline;
   - código baseline;
   - cambio solicitado;
   - schemaVersion.
4. La IA devuelve una propuesta.
5. Se crea un commit candidato.
6. La UI muestra diff de spec y código.
7. Se ejecutan validaciones y aceptación.
8. Si procede, merge y nuevo tag.
9. Se actualiza el puntero de producción.

El baseline no se sobrescribe: es un commit/tag.

### 7.4 Publicar

1. Validar spec, código, schema y dependencias.
2. Crear tag inmutable.
3. Actualizar Firebase y catálogo en una transacción de control.
4. Si algo falla, el tag **no se mueve ni se reutiliza**. El release queda como `orphan` en el outbox y el reconciliador lo publica o lo archiva; un reintento crea un `releaseId` nuevo, nunca reescribe el tag.

## 8. Migraciones y datos

### Problema

Git versiona código y spec, pero no migra automáticamente los documentos de `app-<slug>`.

### Registro de esquema

```text
schemas/<appId>/v4.json
{
  "schemaVersion": 4,
  "collections": {
    "productos": {
      "fields": {
        "nombre": { "type": "string", "required": true },
        "sucursalId": { "type": "reference", "target": "sucursales", "required": false }
      },
      "indexes": ["nombre"]
    }
  }
}
```

- `schemaVersion` monotónica.
- `_meta/current.schemaVersion`.
- `_meta.migrationState`: `active | read_only | migrating | failed | incompatible`.
- Transiciones: `active → read_only → migrating → active | failed`; `failed → read_only` para reintentar; `incompatible` solo se sale con restore o migración aprobada.
- Un release no puede publicarse si su schemaVersion no coincide con el schema del manifiesto.
- Cambios destructivos exigen migración y aprobación separada.

### Descriptor de migración

```json
{
  "migrationId": "mig_01J...",
  "appId": "app_...",
  "from": 3,
  "to": 4,
  "mode": "expand-contract",
  "lease": { "ttlSeconds": 120 },
  "backup": { "required": true, "kind": "chunked-json", "retentionDays": 30 },
  "steps": [
    {
      "id": "add-sucursal",
      "kind": "create-collection",
      "collection": "sucursales",
      "idempotencyKey": "mig_01J...:add-sucursal",
      "batchSize": 100,
      "validate": "count >= 0",
      "inverse": { "id": "remove-sucursal-if-empty", "kind": "delete-collection", "collection": "sucursales", "idempotencyKey": "mig_01J:remove-sucursal", "ifEmpty": true }
    }
  ],
  "rollback": { "mode": "inverse-or-restore", "maxDataLossMinutes": 5 }
}
```

### Runner

```text
migrations/{migrationId}
  status: queued|running|paused|done|failed|rolled_back
  cursor
  leaseOwner
  leaseUntil
  attempts
  checksums
  checkpointAt
  lastError
```

- **Freeze de escritura** durante la migración: `_meta.migrationState = read_only`; el bridge de app rechaza escrituras.
- **Lease** con vencimiento y fencing; dos runners no pueden avanzar.
- **Checkpoint por lote**; reintento idempotente.
- **Validación por lote**: conteos, checksums y muestra.
- **Backup real**: export paginado a chunks `_backup/{migrationId}` o export de Firebase a un bucket; restauración ensayada.
- **Errores**: pausa, no corrupción; el estado queda visible.

### DSL de operaciones

El descriptor no se limita a crear colecciones. Operaciones mínimas:

```text
add-field        { collection, field, type, default, required }
rename-field     { collection, from, to }
delete-field     { collection, field, unless }
change-type      { collection, field, from, to, transform }
backfill         { collection, where, set, batchSize }
create-index     { collection, fields[], unique }
create-collection{ collection }
delete-collection{ collection, ifEmpty: true }
rekey            { collection, field, keyRef }
```

Cada paso:

```json
{
  "id": "rename-sucursal",
  "kind": "rename-field",
  "collection": "productos",
  "from": "sucursal",
  "to": "sucursalId",
  "batchSize": 100,
  "idempotencyKey": "mig_01J:rename-sucursal",
  "inverse": { "id": "inv-rename-sucursal", "kind": "rename-field", "collection": "productos", "from": "sucursalId", "to": "sucursal", "idempotencyKey": "mig_01J:inv-rename-sucursal" },
  "validate": "every doc has sucursalId"
}
```

- `inverse` es un paso completo dentro de cada paso; no hay inverse global.
- Un paso destructivo sin inverse exige `backup: true` y `maxDataLossMinutes > 0`; el contrato lo acepta solo con backup explícito.
- El runner aplica pasos idempotentes por lote y valida antes de avanzar.

### Freeze enforceable

`_meta.migrationState = read_only` debe aplicarse en **tres capas**:

1. bridge de la app;
2. reglas de Firestore que rechazan writes si `_meta` está en `read_only`;
3. gate server-side para el runner.

Un cliente antiguo o una pestaña cacheada no puede saltarse el freeze. Test con escritura directa a Firestore y con cliente legacy.

### Backup y restore

- El backup se ejecuta con credenciales de servicio del **proyecto del usuario**, no con el cliente.
- Requiere provisión explícita de una service account restringida y un bucket bajo el control del usuario/plataforma.
- Si no hay service account, el runner grande no se habilita; solo migraciones pequeñas con export local verificado.
- Formato: chunks de documentos + manifiesto con conteos, checksums y versión.
- Restore: wipe controlado + replay idempotente, con verificación de conteos.
- `maxDataLossMinutes` se define por política: si hay escrituras posteriores, el rollback exige restore y ventana de freeze; no se declara 0 por defecto.

### Matriz de rollback

| Cambio | Rollback de código | Rollback de datos | Regla |
|---|---|---|---|
| Solo UI | Sí | No aplica | Puntero al tag anterior |
| Campo opcional | Sí | Inverse si existe | Sin pérdida |
| Campo obligatorio | Sí, si schema compatible | Restore o inverse | Bloqueado si no hay migración |
| Renombrar/eliminar | Solo si datos compatibles | Restore | Requiere backup verificado |
| Colección nueva | Sí | Borrar si vacía | Confirmación |
| Migración fallida | Sí | Restore | Runbook y ventana |

El release no se referencia hasta que la migración y la validación terminan. Un rollback de código sobre datos incompatibles se bloquea.

### Dónde corre la migración

- Datos pequeños: cliente con credenciales del usuario Firebase y bridge de escritura bloqueado.
- Datos grandes o críticos: un **runner** con credenciales de servicio de la instancia del usuario, o un script autorizado y auditable.
- GitHub guarda el **plan**, el esquema y el código de migración, no los datos.
- Las apps importadas se migran igual, con su `catalogId` y `releaseId` de procedencia.

### Regla

**Nunca** se cambia el esquema de datos como efecto secundario silencioso de publicar código.

## 9. Seguridad y permisos

### Decisión cerrada: GitHub App + broker

No se usa un PAT en el navegador para el workspace nuevo. El token de GitHub nunca llega al cliente.

```text
Navegador
  └─ Firebase ID token
       └─ Broker (Cloud Function / Cloud Run)
            ├─ GitHub App installation token (corta duración)
            ├─ Git Data API
            └─ Control plane de Firebase
```

El broker:

- valida el ID token de Firebase;
- comprueba que el usuario es dueño de la app;
- resuelve la instalación de la GitHub App;
- obtiene un token de instalación de corta duración;
- hace commits/tags server-side;
- nunca devuelve el token al navegador;
- registra auditoría y errores sin secretos.

Permisos de la App:

- Metadata: read.
- Contents: read/write.
- Actions: ninguno por defecto.

Instalación por usuario sobre el workspace y, si se usa Archivos, sobre los repositorios seleccionados.

### Consecuencias

- Hay un backend pequeño; sin él no hay modelo seguro.
- El broker es un punto de disponibilidad; se le aplica SLO y fallback de lectura.
- La revocación de la instalación se propaga en la siguiente petición.
- Los tags públicos se protegen con rulesets de GitHub; solo el broker puede crearlos.
- El repo público de catálogo es de plataforma; el autor no puede reescribir tags.
- Los tags privados del workspace se consideran **no confiables** si el usuario es propietario: el control plane guarda el `privateCommit` y un job verifica que el tag siga apuntando a ese commit. Una violación se marca y bloquea la importación.
- El iframe sigue sin recibir tokens.
- El contenido privado se lee por API autenticada, nunca por URL pública.
- Test: mover/borrar un tag público debe fallar; mover un tag privado debe detectarse y marcarse.

### Archivos

La shell nueva no usa PAT para Archivos. El `files.js` de dominio se conecta a un `FilesBrokerClient`:

```text
GET  /v1/files/repos
GET  /v1/files/:repo/list
GET  /v1/files/:repo/raw
POST /v1/files/:repo/upload
POST /v1/files/:repo/copy
POST /v1/files/:repo/expire
POST /v1/files/:repo/share
DELETE /v1/files/:repo/item
```

El broker resuelve `installationId`, limita el repo y el path, y rechaza `..`, `.git` y rutas absolutas. El PAT existente queda solo en la app legacy; un test comprueba que el bundle nuevo no contiene `gh.token`.

### Migración desde PAT

- El PAT existente sigue funcionando solo en la app legacy.
- El workspace nuevo exige instalar la GitHub App.
- No se copia el PAT al nuevo plano.
- Se puede revocar el PAT después de la migración.

## 10. Límites que se eliminan y límites que permanecen

### Se eliminan

- metadatos de proyectos en 700 KB;
- HTML en 950 KB dentro de Firestore;
- historial de publicación limitado a 20 hashes;
- spec/prompts compitiendo con el documento raíz;
- compactación que borra prompts o piezas.

### Permanecen

- 1 MiB por documento de Firestore para datos operativos;
- límites de API y tamaño de GitHub;
- rate limit de GitHub;
- latencia y consistencia eventual de GitHub;
- necesidad de migrar datos;
- límites propios de la app (5 watch, etc.).

### Nuevos cuidados

- tamaño del workspace;
- frecuencia de commits;
- historial de Git;
- permisos del token;
- repos privados y CORS;
- consistencia entre puntero y tag.

## 11. Migración desde la plataforma actual

1. Crear un workspace por usuario.
2. Leer `devProjects` y `projectHtml`.
3. Escribir manifiesto, spec, código y artefactos en el workspace.
4. Crear un commit inicial por app.
5. Crear tag `app/<slug>/<releaseId>`.
6. Escribir punteros en Firebase.
7. Dejar el modelo antiguo en modo lectura durante una ventana.
8. Verificar integridad y rollback.
9. Retirar `devProjects` monolítico.

Los datos de `app-<slug>` no se migran a GitHub. Solo se añade `_meta` y, si hace falta, una migración de schema.

El catálogo existente puede seguir apuntando a su fuente actual; las nuevas publicaciones usan el modelo nuevo.

## 12. Ventajas de esta arquitectura

- Versionado real, no hashes sueltos.
- Diff de spec y código.
- Rollback de releases.
- Historial de cambios y prompts.
- Menos presión sobre Firestore.
- Catálogo liviano.
- Auditoría natural.
- Migraciones explícitas.
- Separación entre contenido y datos.
- Menos riesgo de pérdida por compactación.

## 13. Riesgos y decisiones pendientes

- ¿Workspace único o repo por app?
- ~~¿PAT fine-grained o GitHub App con backend?~~ Decidido: GitHub App + broker.
- ¿Commits de borrador automáticos o solo checkpoints?
- ¿Qué se considera “release” y qué “borrador”?
- ¿Se admiten varios usuarios por workspace?
- ¿Cuánto historial se muestra en la UI?

## 14. Recomendación

Adoptar el modelo híbrido:

```text
GitHub = source of truth de artefactos versionables
Firebase = control plane, identidad, índices, datos vivos y soporte
```

Concretamente:

1. **Un workspace privado por usuario**, con una carpeta por app.
2. **Tags inmutables por release** y commits como historial.
3. **Documentos puntero mínimos** en Firebase, no contenido.
4. **Datos de runtime en el Firebase del usuario**, con `schemaVersion` y migraciones explícitas.
5. **Catálogo indexado en Firebase**, fuente y commit público en GitHub.
6. **Cambios como ramas/commits**, no como sobrescritura de la spec.
7. **GitHub App + broker**, nunca PAT en el navegador.
8. **Migración gradual** del modelo actual, sin apagar la plataforma.

Esto elimina las restricciones estructurales actuales sin convertir GitHub en una base de datos que no es.
