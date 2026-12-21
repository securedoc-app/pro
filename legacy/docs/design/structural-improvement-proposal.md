# Propuesta de mejora estructural · Nueva shell con GitHub-primario y Firebase como plano de control

> **Corrección 2026-12-12:** este documento no incorporó que los datos de las
> apps viven en un proyecto Firebase por usuario. La migración de HTML no es
> una migración de datos. Ver `data-topology-audit.md` antes de continuar.


**Fecha:** 2026-12-11  
**Base:** hallazgos de `modification-architecture-audit.md`, inventario `platform-base-inventory.md` y propuesta `github-firebase-architecture-proposal.md`.  
**Naturaleza:** propuesta ejecutable por etapas; no es un big-bang.

## 0. Resumen ejecutivo

La app actual puede migrar, pero no conviene refactorizarla entera manteniendo su núcleo. La propuesta es una **nueva shell** que:

- conserva los módulos maduros: cifrado, ejecución aislada, Archivos, GitHub, servicios, librerías, artefactos, soporte, PWA y pruebas;
- sustituye el modelo de proyectos por un **workspace versionado en GitHub**;
- deja en Firebase solo **identidad, permisos, punteros, índices, bloqueos, catálogo y datos vivos**;
- introduce un ciclo real de cambio: baseline, solicitud, propuesta, diff, validación, release y rollback;
- migra los datos existentes con lectura dual y ventana de rollback.

La app actual queda como **legacy operativo** hasta que la nueva shell pase los criterios de aceptación.

## 1. Vínculo con los hallazgos de la Fase 1

| Hallazgo | Respuesta estructural |
|---|---|
| Modo modificar oculto y sin ciclo | Nueva entrada “Nuevo cambio” y flujo de cambio como ciudadano de primera clase |
| Brief y prompt original sobrescritos | Manifiesto, prompts y cambios versionados en Git; nunca se pisan |
| Spec anterior borrada | Baseline inmutable por commit/tag |
| Sin migración de datos | `schemaVersion`, `_meta` y migraciones declarativas |
| Sin rollback | Tags inmutables y puntero de producción reversible |
| `devProjects` en un solo documento | Punteros mínimos en subcolección `users/{uid}/apps/{appId}` |
| Límites de 700/950 KB | Contenido en GitHub; Firestore solo metadatos |
| Historial de 20 hashes | Historial y releases en Git |
| Sin concurrencia | `revision`, `lock` y outbox |
| Sin pruebas del camino de modificación | Suite de contrato, migración y e2e del ciclo de cambio |
| UI monolítica | Shell modular por dominio y flujos por tarea |

## 2. Reparto de planos

```text
GitHub = source of truth de artefactos versionables
Firebase = control plane, identidad, permisos, índices, datos vivos
Navegador = copia de trabajo, cache y borrador local
```

### GitHub guarda

- manifiesto de app;
- spec funcional actual;
- prompts de creación y cambio;
- solicitudes de cambio;
- código;
- artefactos;
- migraciones;
- releases y tags.

### Firebase guarda

- usuarios, salt, validación y versión KDF;
- permisos y roles;
- punteros de app;
- índice de catálogo;
- reservas de nombres;
- soporte;
- datos de runtime de apps;
- locks, revisiones y outbox.

### No se guarda en GitHub

- datos operativos de las apps;
- chat de soporte;
- secretos;
- estado efímero de UI;
- datos personales que no sean documentos del usuario.

## 3. (a) Datos y migraciones

### 3.1 Modelo objetivo

```text
users/{uid}/
  apps/{appId}                 # puntero pequeño
  workspace/{workspaceId}      # repo, rama, revisión
  ...subcolecciones existentes de seguridad y catálogo

securedoc-workspace/           # repo privado por usuario
  apps/{appId}/
    manifest.json
    spec/current.json
    changes/{changeId}.json
    prompts/
    src/index.html
    artifacts/
    migrations/
  libs/
  schemas/

app-<slug>/                    # Firebase del usuario
  _meta/current                # schemaVersion, appVersion, migrationState
  datos...
```

`users/{uid}/apps/{appId}`:

```json
{
  "appId": "app_...",
  "slug": "inventario-taller",
  "repo": { "owner": "...", "name": "securedoc-workspace", "ref": "main" },
  "manifestPath": "apps/app_.../manifest.json",
  "draftCommit": "<sha>",
  "releaseId": "rel_01J...",
  "privateTag": "app/inventario-taller/rel_01J...",
  "privateCommit": "<sha>",
  "publicTag": "catalog/<authorId>/inventario-taller/rel_01J...",
  "publicCommit": "<sha>",
  "schemaVersion": 3,
  "appVersion": 5,
  "revision": 18,
  "lock": null,
  "catalogId": null,
  "icon": { "type": "emoji", "value": "🛠️" }
}
```

El `publicTag`/`publicCommit` viven en el registro de release del control plane, nunca dentro del manifiesto privado. Secuencia: candidato privado → tag privado → export público → registro → puntero. Un reintento usa un `releaseId` y un tag nuevos; el tag huérfano se archiva, no se mueve.

### 3.2 Estrategia de migración

1. **Inventario congelado.** Snapshot de `devProjects`, `projectHtml`, `projectArtifacts`, catálogo y conteos de datos.
2. **Migración en seco.** Generar manifiestos y commits propuestos sin tocar producción.
3. **Doble lectura.** La shell nueva lee del workspace; si falta, cae al modelo antiguo.
4. **Doble escritura controlada.** Durante la ventana, escribir puntero nuevo y legacy; nunca dos fuentes de verdad silenciosas.
5. **Cutover por usuario/app.** Activar la shell nueva por feature flag.
6. **Reconciliación.** Comparar hashes, versiones, conteos y manifiestos.
7. **Congelar legacy.** Lectura only; conservar 30–90 días.
8. **Retirar legacy.** Solo cuando la métrica de rollback esté a cero y haya respaldo.

### 3.3 Migración de datos de apps

Contrato mínimo:

- `schemas/<appId>/vN.json` con colecciones, campos, tipos, obligatoriedad e índices.
- `_meta/current { schemaVersion, appVersion, migrationState }` en cada app.
- Migración declarativa con `migrationId`, `from`, `to`, `mode`, `lease`, `backup`, `steps`, `inverse`.
- Runner con estados `queued → running → done | failed | rolled_back`.
- `migrationState = read_only` durante la migración; el bridge de la app rechaza escrituras.
- Checkpoint por lote, idempotencyKey, lease con fencing y verificación post-lote.
- Backup real por chunks o export a bucket; restauración probada.
- Matriz de rollback que bloquea código sobre datos incompatibles.
- Migración de apps importadas con su `catalogId` y `releaseId` de procedencia.

La propuesta detallada está en [github-firebase-architecture-proposal.md](github-firebase-architecture-proposal.md), §8.

### 3.4 Riesgos de datos

| Riesgo | Mitigación |
|---|---|
| Pérdida por sobrescritura | Baseline en commits; legacy intacto |
| Cambio de schema sin migración | Gate de schemaVersion |
| Migración parcial | Checkpoints + idempotencia |
| Datos huérfanos | Validación de referencias y conteos |
| Divergencia legacy/nuevo | Reconciliador y hashes |
| Rollback de código sin datos | Distinguir rollback de release y de datos |
| Cuota de Firestore | Subcolecciones y documentos pequeños |
| Cuota/rate de GitHub | Backoff, caché, Git Data API |

## 4. (b) Backend y lógica

La decisión de seguridad es cerrada: **GitHub App + broker**. No hay PAT de workspace en el navegador.

```text
Navegador
  └─ Firebase ID token
       └─ Broker (Cloud Functions / Cloud Run)
            ├─ resuelve la instalación de la GitHub App
            ├─ mintea installation token de corta duración
            ├─ escribe commits y tags server-side
            └─ actualiza el control plane de Firebase
```

El broker nunca devuelve el token al navegador. Permisos de la App: Metadata read, Contents read/write. Instalación por usuario sobre el workspace y los repositorios de Archivos seleccionados.

### 4.1.1 Contratos del broker

Todas las rutas exigen `Authorization: Bearer <Firebase ID token>` y `Idempotency-Key` en escrituras.

```text
POST /v1/github/installation/resolve
  → { installationId, repositories, expiresAt }
  nunca devuelve un token de GitHub

POST /v1/workspaces/:appId/commits
  body: { expectedHead, files[], message, manifestSha256 }
  → { commitSha, treeSha }

POST /v1/releases
  body: { releaseId, privateCommit, expectedHead }
  → { privateTag, publicTag?, publicCommit?, status }

POST /v1/outbox/retry
  body: { eventId }
  → { status }

POST /v1/migrations/rehearse
  body: { appId, from, to }
  → { plan, sample, estimatedDocs }
```

Errores estables: `FORBIDDEN`, `REVOKED`, `CONFLICT_HEAD`, `RATE_LIMITED`, `SCHEMA_INCOMPATIBLE`, `MIGRATION_REQUIRED`, `OUTBOX_PENDING`.

El broker valida el ownership de `appId`, el `expectedHead`, la allowlist pública y el schema antes de escribir.

### 4.1.2 Archivos también pasan por el broker

La shell nueva no conserva el PAT de Documentos. `files.js` se reutiliza como **dominio**, pero con un adaptador de transporte `FilesBrokerClient`.

```text
GET    /v1/files/repos
GET    /v1/files/:repo/list?folder=
GET    /v1/files/:repo/raw?path=
POST   /v1/files/:repo/upload
POST   /v1/files/:repo/copy
POST   /v1/files/:repo/expire
DELETE /v1/files/:repo/item
POST   /v1/files/:repo/share
```

- El broker resuelve el repo por `installationId`; nunca acepta un token del cliente.
- Allowlist de repos vinculados a la instalación.
- Path confinado al repo y carpeta autorizados; se rechaza `..`, `.git` y paths absolutos.
- El share público se genera server-side y se registra.
- La caducidad se aplica server-side o por workflow; no confía en fechas del cliente.
- El PAT existente queda **solo** en la app legacy. La shell nueva no incluye `gh.token` en su bundle.
- Interfaz inyectable `FilesBrokerClient`: `repos`, `list`, `raw`, `upload`, `copy`, `expire`, `share`, `remove`.
- `files.js` recibe el cliente por contexto; no importa `gh.token` ni `GitHubAPI` en la shell nueva.
- Test: grep del bundle de producción sin `gh.token`; broker falso que falla si se llama a `token`; path traversal debe fallar.

### 4.1.3 Tenant de la GitHub App

```text
github_installations/{installationId}
  accountId
  accountLogin
  authorizedUids[]
  bindings[]
  repositories[]
  permissions
  state
  installedAt
  suspendedAt
  revokedAt
```

- Onboarding con `state` OAuth firmado; callback server-side.
- Resolución por `uid` y verificación de ownership de la app.
- `installationId` se guarda en el puntero del workspace.
- Uninstall/suspend/revoke se reflejan en la próxima petición.
- Secretos de la App en Secret Manager; nunca en Firestore ni en el cliente.
- Si el workspace aún no existe, se crea por onboarding manual o una operación server-side con permiso explícito; no se asume `Administration`.
- Allowlist de paths `apps/<appId>/**` y repos de Archivos vinculados.

### 4.1 Servicios de dominio

```text
GitHubBroker
  authorize(firebaseIdToken, appId, action)
  installationFor(uid)
  commitFiles(appId, files, expectedHead)
  createTag(appId, releaseId, expectedHead)
  deleteNothing()

WorkspaceRepository
  readManifest(appId)
  readRelease(appId, releaseId)
  compareCommits(base, head)

ControlPlane
  getAppPointer(uid, appId)
  updatePointer(uid, appId, patch, revision)
  acquireLock(uid, appId)
  releaseLock(uid, appId)
  enqueueOutbox(event)
  reconcilePointer()

ChangeService
  createChangeRequest(appId, baseline, intent)
  buildChangePrompt(changeId)
  proposeChange(changeId, specDraft, codeDraft)
  validateChange(changeId)
  acceptChange(changeId)
  rejectChange(changeId)

ReleaseService
  preflight(appId, candidate)
  createRelease(appId, candidate)
  updateCatalog(appId, releaseId)
  rollbackTo(appId, releaseId)

MigrationService
  plan(schemaVersion)
  run(migrationId)
  checkpoint(migrationId)
  verify(migrationId)

CatalogService
  publish(release)
  import(releaseRef)
  verifyIntegrity()
```

### 4.2 GitHub

- Todo acceso de escritura pasa por el broker; el navegador no ve tokens.
- Git Data API para commits atómicos y archivos de más de 1 MB.
- Ref updates con SHA padre esperado.
- Tags protegidos por rulesets; no se mueven ni se reutilizan.
- Contents API solo para lecturas pequeñas.
- Cache de manifiestos; no descargar todo el repo.
- Rate limit, backoff y cola.
- Workspace privado y publicación pública separada por `releaseId`.
- El export público usa allowlist: `manifest.public.json`, `src/index.html`, `schema.public.json`, `LICENSE`, `NOTICE`.
- Nunca se publican prompts, change requests, spec privada ni artefactos internos.
- El catálogo apunta a `publicTag`/`publicCommit`; el puntero privado conserva ambos.
- El repo público de catálogo es de plataforma, escrito por el broker, con una ruta por autor.

### 4.2.1 Contrato privado/público

```text
releaseId = rel_...
privateTag = app/<slug>/<releaseId>
privateCommit
publicTag = catalog/<authorId>/<slug>/<releaseId>
publicCommit
publicManifestSha256
```

- La release privada contiene spec, prompts, cambios, artefactos y migraciones.
- La publicación pública contiene solo el código ejecutable y el schema público.
- La identidad de versión es `releaseId`, no el número.
- Un test de allowlist falla si aparece cualquier archivo no permitido.
- La importación usa `publicCommit` y verifica hashes por archivo.

### 4.3 Firebase

- Reglas para `users/{uid}/apps/{appId}` y `workspace`.
- `revision` y `lock` transaccionales.
- `updatedAt` del servidor.
- Índice de catálogo liviano.
- Sin HTML/spec en el documento raíz.
- `_meta` en datos de apps.

### 4.4 Concurrencia

- Un lock por app con vencimiento y fencing.
- `revision` esperada en cada escritura.
- GitHub ref con `expectedHead`.
- Outbox transaccional con `eventId`, estado, lease, intentos y dead-letter.
- Worker programado para reconciliar tag/commit con puntero.
- Si un tag queda huérfano, no se borra ni se reutiliza: se publica o se archiva con un release nuevo.

### 4.5 Disponibilidad

- Snapshot de producción firmado/hasheado en Firebase o IndexedDB, con TTL.
- Fallback de lectura si GitHub falla.
- Catálogo servido desde release público cacheado/CDN.
- SLO y error budget; pruebas de 5xx, 401, 429 y revocación.

### 4.6 IA y ciclo de cambio

Contratos:

```text
creation/brief.md              # brief original, inmutable
prompts/{promptId}.json         # tipo, baseline, modelo, tokens, hash, autor
changes/{changeId}.json         # intent, alcance, baselineReleaseId, estado
changes/{changeId}/proposal/    # spec y código propuestos
changes/{changeId}/diff.json    # diff de spec y código
changes/{changeId}/acceptance.json
```

Estados y eventos:

```text
intent → baseline
  ├─ stale → baseline
  ├─ proposal → validated
  ├─ validated → migration_required → migrating → validated
  ├─ validated → accepted → releasing → released
  │                              └─ release_failed → orphan
  └─ rejected
```

- `stale` detecta que el baseline no es el release actual; no permite avanzar sin rebase.
- `migration_required` y `migrating` bloquean el release.
- `release_failed`/`orphan` conservan el tag y el outbox; no se reutiliza.
- El prompt incluye manifiesto, spec baseline, código baseline y cambio; por piezas, no 950 KB por defecto.
- La propuesta de la IA se pega/importa en un paso explícito; no se aplica sola.
- El diff es semántico: entidades, pantallas, reglas y campos añadidos, modificados y eliminados; no solo texto.
- La aceptación es ejecutable: preservación del baseline, schema, dependencias, seguridad y smoke/e2e; produce `acceptance.json` con test, resultado y evidencia.
- Un cambio destructivo requiere segunda confirmación y migración.
- Los prompts guardan `provider`, `model`, `tokenBudget`, `promptHash`, `consent`, autor y baseline.
- `creation/brief.md`, `spec`, `change`, `proposal`, `diff`, `acceptance` y `prompt` tienen JSON Schema versionado.

### 4.7 Apps importadas

- `ImportService` lee `publicCommit` y verifica `checksums.json`.
- Preflight de `schemaVersion`: si el release exige schema mayor, se planifica migración de los datos del importador.
- El `source` local guarda `catalogId`, `releaseId`, `publicCommit`, `schemaVersion` de procedencia.
- Actualizar código y migrar datos son operaciones separadas; actualizar sin migración solo se permite si el schema es compatible.
- Test: dos actualizaciones con schemas distintos, una con rollback y una con datos locales existentes.

### 4.8 Snapshot de último bueno

- `users/{uid}/snapshots/{releaseId}` con `html` chunked < 1 MiB, `sha256`, `signature`, `keyId`, `createdAt`, `ttl`.
- Firma server-side con clave rotatoria; el cliente verifica.
- Orden: release → snapshot → puntero → catálogo.
- Si GitHub falla, la shell lee el snapshot y marca “sin verificar”.
- Test de HTML manipulado, snapshot expirado y GitHub caído.

## 5. (c) Frontend y flujos de usuario

### 5.1 Arquitectura de información

```text
Estudio
  ├─ Resumen del espacio
  ├─ Apps recientes
  ├─ Cambios en curso
  └─ Actividad

App
  ├─ Resumen
  ├─ Definición
  ├─ Cambios
  ├─ Versiones
  ├─ Datos
  └─ Publicación

Documentos
  ├─ Repositorios
  ├─ Carpetas
  └─ Documentos

Catálogo
Actividad
Configuración
```

### 5.2 Flujo “Nuevo cambio”

1. El usuario elige una app y pulsa **Nuevo cambio**.
2. Describe la intención y el alcance.
3. La shell muestra el baseline: release actual, spec, schema, dependencias.
4. Genera el prompt contextualizado.
5. El usuario vuelve con la propuesta.
6. Se muestra diff de spec y código.
7. Se ejecutan validaciones:
   - schema;
   - dependencias;
   - datos;
   - seguridad;
   - aceptación.
8. El usuario aprueba.
9. Se crea release y se actualiza el catálogo si aplica.

### 5.3 Principios visuales

- Editorial, sobrio, con jerarquía fuerte.
- Fondo cálido, tinta oscura, índigo SecureDoc, ámbar para operaciones de datos.
- Metadatos en mono, títulos con tracking negativo.
- Sin tarjetas genéricas; superficies con hairlines y numeración.
- El estado siempre visible; una acción primaria por etapa.
- Versiones como línea de tiempo, no como tabla de hashes.
- Diff como documento, no como consola.

### 5.4 Estados obligatorios

- sin workspace;
- sin releases;
- cambio en borrador;
- baseline desactualizado;
- migración requerida;
- conflicto de revisión;
- GitHub no disponible;
- release pendiente de catálogo;
- rollback disponible;
- datos incompatibles.

## 6. Plan de implementación por etapas

### Etapa 0 · Contratos y verdad

- Manifiesto.
- Layout del workspace.
- Modelo de pointer.
- Modelo de release.
- Schema de datos.
- Contrato de migración.
- Criterios de aceptación.

**Salida:** documentos aprobados; sin UI nueva todavía.

### Etapa 1 · Núcleo de solo lectura

- Nueva shell.
- Auth/seguridad reutilizadas.
- Lectura de apps legacy.
- Lanzador.
- Documentos.
- Sin escritura en GitHub.

**Salida:** paridad visual y funcional mínima; usuario piloto.

### Etapa 2 · Workspace y punteros

- Repo privado.
- Migración en seco.
- Punteros Firebase.
- Locks.
- Outbox.
- Reconciliador.

**Salida:** apps migradas en modo lectura dual.

### Etapa 3 · Ciclo de cambio

- ChangeRequest.
- Prompt contextual.
- Diff.
- Aceptación.
- Releases/tags.
- Rollback de release.

**Salida:** un cambio no destructivo completo, con release y rollback; los cambios con migración y destructivos pertenecen a las etapas 4 y 5.

### Etapa 4 · Datos y migraciones

- `_meta`.
- Schema registry.
- Migraciones.
- Backups.
- Verificación.

**Salida:** cambios de schema controlados.

### Etapa 5 · Catálogo y PWA

- Catálogo indexado.
- Releases públicos.
- Importación por commit.
- PWA con nuevos contratos.

**Salida:** ciclo completo en web y móvil.

### Etapa 6 · Retirada legacy

- Congelar escritura.
- Reconciliación final.
- Rollback.
- Retirar `devProjects` monolítico.

## 7. Estrategia de pruebas con datos existentes

### 7.1 Antes de migrar

- Inventario de usuarios, apps, specs, HTML, artefactos y datos.
- Tamaños, versiones, campos faltantes, apps sin spec.
- Snapshot lógico y checksums.
- Muestras representativas por tamaño y tipo.

### 7.2 Pruebas

- **Contrato:** adaptadores GitHub/Firebase con dobles.
- **Golden manifests:** migración de datos reales anonimizados.
- **Migración en seco:** 100% de proyectos; comparación campo a campo.
- **Fixtures deterministas:** un generador produce 1.284 documentos con semilla fija, tres colecciones, referencias, campos opcionales y un 5% de datos sucios.
- **Corte de migración:** pausa al 50%, reinicio, reanudación y comparación de checksums.
- **Escritura concurrente:** un writer intenta escribir durante `read_only`; debe recibir conflicto.
- **Doble lectura:** legacy y workspace devuelven el mismo manifiesto.
- **Reconciliación:** hashes, versiones, conteos de datos.
- **E2E:** crear, cambiar, aprobar, release, rollback.
- **Datos:** migración resumible, idempotente, con checkpoint.
- **Concurrencia:** dos pestañas, lock, revisión.
- **Interrupción:** red, API, tag creado sin puntero.
- **Temas/accesibilidad:** 25 temas legacy y papel/noche de shell; teclado, foco, lectores.
- **Carga:** workspace con volumen alto.
- **Rollback:** restaurar app y datos.

El fixture no se versiona completo: se genera con una semilla y un manifiesto de recuento para que el corpus sea reproducible sin inflar el repo.

### 7.3 Criterio de canary

- Un usuario interno.
- Una app pequeña.
- Un cambio de bajo riesgo.
- Un cambio con migración.
- Un rollback completo.
- Sin pérdida de datos ni diferencias de hash.

## 8. Plan de rollback

### Rollback de release

- Puntero de producción vuelve al tag anterior.
- Catálogo vuelve al release anterior.
- El tag nuevo queda archivado, no borrado.

### Rollback de migración

- Migración inversa si existe.
- Restauración de respaldo si no.
- `_meta` vuelve a la versión anterior.
- Se registra incidente y checksum.

### Rollback de shell

- Feature flag a legacy.
- Legacy en lectura/escritura durante la ventana.
- No borrar `devProjects` hasta estabilización.
- Tiempo objetivo de rollback: menos de 15 minutos para una app.

### Rollback de catálogo

- El catálogo apunta a un release inmutable; volver es cambiar el puntero.
- Importadores existentes conservan su copia.
- Nunca se reescribe un tag publicado.

## 9. Riesgos y trade-offs

| Riesgo / trade-off | Impacto | Decisión |
|---|---|---|
| Doble sistema durante transición | Coste y confusión | Ventana corta, feature flags, legacy read-only |
| GitHub no es base de datos | Latencia/rate | Solo artefactos; datos en Firebase |
| Monorepo crece | Performance | Texto, límites, split por app, retención y LFS |
| GitHub es single point | Disponibilidad | Snapshot de último bueno conocido + fallback |
| Broker caído | Operación | SLO, reintentos y lectura desde snapshot |
| PAT en navegador | Seguridad | GitHub App + broker; el navegador nunca ve token |
| Migración de datos | Pérdida | Snapshot, dry-run, canary, rollback |
| Cambios de schema | Corrupción | Gate y migraciones |
| IA externa | Calidad/privacidad | Prompt contextual, diff y aceptación |
| Nueva UI | Adopción | Prototipo, piloto, métricas |
| Dos implementaciones PWA | Divergencia | Contratos compartidos |

## 10. Métricas de validación

### Producto

- Tiempo desde “nuevo cambio” hasta release.
- Porcentaje de cambios completados sin soporte.
- Porcentaje de rollbacks.
- Uso de la vista de versiones y diff.
- Satisfacción del piloto.

### Calidad

- Regresiones por release.
- Cambios que requieren migración.
- Migraciones exitosas a la primera.
- Diferencias de reconciliación.
- Cobertura del camino de cambio.

### Datos

- Cero pérdidas en migración.
- Cero documentos huérfanos.
- Deriva legacy/nuevo.
- Tiempo de migración por app.
- Tamaño de punteros vs límites.

### Operación

- Latencia GitHub/Firebase.
- Errores de rate limit.
- Tiempo de rollback.
- Outbox pendiente.
- Conflictos de revisión.

### Criterios de aceptación por etapa

| Etapa | Gate verificable | Muestra mínima |
|---|---|---|
| 0 | ADR de seguridad y contratos aprobados; allowlist probada | 2 revisiones independientes |
| 1 | Shell lee legacy sin escritura; papel/noche + 25 temas legacy auditados; móvil sin regresiones críticas | 1 app, 1 usuario |
| 2 | Snapshot de migración dry-run; 0 diferencias campo a campo | 10% de apps + todas las de un usuario piloto |
| 3 | Un cambio no destructivo completo con diff y release | 1 cambio |
| 4 | Un cambio con migración, corte al 50%, reinicio y restore | Corpus sintético de 1.284 docs |
| 5 | Un cambio destructivo, rollback y catálogo | 1 app importada actualizada 2 veces |
| 6 | 7 días sin divergencia legacy/nuevo y rollback < 15 min | Ventana de estabilización |

### Métricas de resultado, no de vanidad

- **Lead time** de cambio: p50 y p95.
- **Change failure rate**: releases que requieren rollback o hotfix.
- **MTTR** de release/migración.
- **Defectos escapados** por release.
- **Tasa de migración fallida / reintentada**.
- **Punteros sin reconciliar** durante más de 5 minutos.
- **p95 de latencia** del broker y de GitHub; tasa de 429/5xx.
- **Coste por app/mes** (broker, Firebase, GitHub).
- **Soporte** por release.
- **Tiempo de restore** de backup probado.

Métricas de integridad como “0 hashes distintos” son gates, no KPIs de éxito.

## 11. Qué se construye primero

No se empieza por el builder ni por la IA.

1. Manifiesto y repositorio.
2. Shell de lectura.
3. Migración en seco.
4. Punteros y locks.
5. ChangeRequest + diff.
6. Releases.
7. Migraciones de datos.
8. Catálogo/PWA.
9. Retirada legacy.

## 12. Conclusión

La mejora profunda no es “mover archivos a GitHub”. Es cambiar la **unidad de verdad**:

- de un documento Firestore mutante;
- a un workspace versionado con releases inmutables;
- con Firebase como plano de control;
- y con un ciclo de cambio explícito.

La nueva shell es el vehículo; los módulos de seguridad, Archivos, ejecución y soporte son el activo que se conserva.

## 13. Alcance del prototipo y de los temas

El prototipo valida:

- arquitectura de información;
- flujo de cambio;
- temas base **papel** y **noche** sobre `--sd-*`;
- estados de GitHub, baseline, migración, conflicto y workspace ausente;
- búsqueda y accesibilidad de tabs.

La matriz de **25 temas Bootswatch** pertenece al sistema legacy y se conserva en [theme-audit.md](theme-audit.md). La shell nueva se validará contra los tokens semánticos y una matriz equivalente cuando el adaptador de temas esté integrado; no se simulan 25 temas con CSS falso en el prototipo.

## 14. Cierre de contratos P1

### Catálogo legacy

- `catalog/{id}.sourceKind`: `legacy-html | legacy-github | release-v2`.
- `catalogSchemaVersion`: 1 para legacy, 2 para el modelo nuevo.
- La shell nueva lee ambos; la importación legacy se marca “sin releaseId” y no se actualiza automáticamente.
- Un job de verificación compara tags/commits públicos con el catálogo.
- Migración gradual: no se borra ninguna entrada legacy hasta que tenga release público verificado.

### Export público

- `manifest.public.json` se genera con una transformación determinista.
- `checksums.json` incluye `path`, `sha256`, `size`.
- Dependencias públicas y sus versiones se incluyen con hash; una dependencia privada bloquea la publicación.
- `LICENSE` y `NOTICE` se generan y se incluyen en el commit público.
- Escaneo de contenido: secretos, prompts, rutas privadas y datos personales conocidos bloquean el export.
- El broker es el único escritor del repo público y del catálogo.

### Índices y schema

- `schema.json` declara índices; el preflight compara con el estado real.
- Crear índices requiere permisos de administración sobre el Firebase del usuario o una tarea asistida; si no se pueden crear, el release se bloquea o se marca “índice pendiente” con aceptación explícita.
- `schemaSha256` se guarda en el manifiesto y en el registro.
- `_meta.migrationState` tiene estados cerrados y transiciones; no hay valores libres.

### Apps importadas

- `ImportService` hace preflight de `schemaVersion`.
- Actualización de código y migración de datos son pasos separados.
- `source.catalogId`, `source.releaseId`, `source.publicCommit` y `source.schemaVersion` son obligatorios en el modelo nuevo.
- Test de dos actualizaciones con schemas distintos y rollback.

### Snapshot

- `users/{uid}/snapshots/{releaseId}` con chunks < 1 MiB, `sha256`, `signature`, `keyId`, `createdAt`, `ttl`.
- Firma server-side y rotación de clave.
- Orden release → snapshot → puntero; si falla el snapshot, no se publica.
- La lectura offline usa IndexedDB; la lectura entre dispositivos usa Firebase.
- Test de manipulación y expiración.

### Tags

- Repo público de catálogo propiedad de la plataforma; solo el broker escribe.
- Rulesets y bypass actor documentados.
- Job de verificación detecta tags movidos o borrados.
- En workspace privado, el `privateCommit` del control plane es la referencia; un tag movido se marca inconsistente.
- No se reutiliza ningún tag; un reintento usa un `releaseId` nuevo.

### Máquina de estados y schemas

- JSON Schemas versionados: `spec`, `brief`, `prompt`, `change`, `proposal`, `diff`, `acceptance`.
- `prompt` incluye `provider`, `model`, `tokenBudget`, `promptHash`, `consent`, `baselineReleaseId`.
- `acceptance` incluye checks ejecutables, resultado y evidencia.
- Estados incluyen `stale`, `migration_required`, `migrating`, `release_failed`, `orphan`.

### Gates

- Etapa 1: 2 temas de shell + matriz legacy de 25 documentada; no se exige que el prototipo implemente 25.
- Etapa 3: 1 cambio real no destructivo. Etapa 4: 1 cambio con migración. Etapa 5: 1 cambio destructivo y rollback.
- Etapa 4: fixture determinista etiquetado como sintético; corpus real cuando esté disponible.
- Los gates numéricos de lead time, change failure y MTTR se fijan tras el baseline de la Etapa 0.

## 15. Arnés de contratos ejecutable

Antes de implementar adaptadores reales, los invariantes están codificados y probados en:

- `docs/design/structural-prototype/contracts.js`;
- `tests/unit/structural-contract-harness.test.mjs`.

Cubre:

- naming de releases y separación privado/público;
- allowlist del export y bloqueo de prompts/paths privados;
- confinamiento de escrituras al `appId`;
- operaciones de migración e inverse obligatorio;
- decisión de rollback por compatibilidad de schema;
- outbox con fencing y estado `orphan`.

No sustituye a la integración real; sí convierte los contratos en algo verificable antes de escribir la shell.

Los JSON Schemas canónicos están en `docs/design/structural-prototype/schemas/` y el validador de transiciones en `contracts.js` (`assertChangeTransition`).
