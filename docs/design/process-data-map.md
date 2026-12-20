# Mapa de procesos y corrección de arquitectura

Fecha: 2026-12-12
Alcance: desarrollo, ejecución de apps y Archivos.

## Corrección de una suposición

Los repositorios de apps y de Archivos están en la cuenta
**`securedoc-app`**, no en la cuenta GitHub de cada usuario.

Evidencia (`devProjects`):

```text
tetris       dev=securedoc-app/tetris-dev      prod=securedoc-app/tetris
condominio   dev=securedoc-app/condominio-dev  prod=securedoc-app/condominio
...
fileRepos    securedoc-app/mis-documentos, securedoc-app/publico, ...
```

Lo que sí es por usuario es **Firebase**:

```text
uid 2GWG... → doc-data-d255f
```

## Los tres planos

### 1. Plano de control: `doc-f24b3`

Contiene:

- `users/{uid}`: perfil, apps, `projectHtml`, `fileRepos`, `libraries`,
  `github` cifrado, `firebase` cifrado, `serviceTokens`, `dbGrants`;
- `appPointers`, `releases`, `outbox`, `snapshots`;
- `catalog`, `catalogNames`;
- `community*`, `support*`.

### 2. Plano de contenido: GitHub `securedoc-app`

Por app:

```text
<slug>-dev   repositorio privado de desarrollo
<slug>       repositorio público de producción
```

Además:

```text
securedoc-workspace   snapshot/migración nueva
securedoc-catalog     catálogo público
securedoc-libs        librerías compartidas
mis-documentos, ...   repositorios de Archivos
```

### 3. Plano de datos: Firebase de cada usuario

```text
app-<slug>             datos de producción
app-<slug>__preview    datos de desarrollo
```

La cuenta propietaria del proyecto es una cuenta aleatoria de SecureDoc,
cifrada en el documento central. El backend no conoce la contraseña.

## Proceso de desarrollo actual

1. El usuario crea un proyecto en la consola.
2. Se guarda metadato en `users/{uid}.devProjects`.
3. El HTML vive en `users/{uid}/projectHtml/{appId}`:
   - `draftHtml`;
   - `prodHtml`.
4. El spec, brief, artefactos y borradores de código viven en:
   - `devProjects[].builder`;
   - `projectArtifacts`;
   - `projectCodeDraft`.
5. Al publicar, se incrementa `env.prod.version`, se calcula `sha256`,
   se guarda `publishHistory` y se actualiza `env.prod`.
6. GitHub se usa para:
   - repositorio `dev`;
   - repositorio `prod`;
   - GitHub Actions de construcción y publicación;
   - GitHub Pages.
7. Los datos de la app **no se tocan** al publicar HTML.
8. Cada app tiene dos colecciones de datos: producción y preview.
9. `dbGrants` autoriza a una app a leer datos de otra del mismo usuario.

## Proceso de ejecución

1. La consola abre el HTML en un iframe.
2. El HTML se conecta al Firebase del usuario mediante `UserFirebase`.
3. La app usa `app-<slug>` o `app-<slug>__preview`.
4. La cuenta del usuario y sus reglas aíslan los datos.

La nueva shell actual **no hace esto**. Solo lee metadatos de GitHub y
Firestore central. No ejecuta apps con el Firebase del usuario.

## Proceso de Archivos

1. `fileRepos` en el documento central registra nombre, repo, privacidad,
   rama y carpetas.
2. El contenido real vive en repositorios GitHub de `securedoc-app`.
3. La consola usa el PAT del usuario (`github` cifrado) para leer/escribir.
4. Repos públicos usan Pages y un workflow de caducidad.
5. El nuevo `FilesBrokerClient` no está conectado a `fileRepos` ni a la
   selección de repositorios del usuario.

## Qué hizo la migración anterior

Se copió a `securedoc-workspace`:

- HTML de producción;
- manifiesto;
- spec;
- README.

Se crearon:

- `appPointers`;
- `releases`;
- outbox;
- catálogo normalizado;
- backups.

## Qué no migró

- datos de apps;
- previews;
- `fileRepos` y Archivos;
- repositorios `slug-dev` y `slug`;
- GitHub Actions;
- `dbGrants`;
- cuentas owner de Firebase;
- apps importadas y colecciones huérfanas.

## Evaluación de la reestructuración

### Correcto

- GitHub como contenido versionado.
- Firebase central como control.
- Catálogo público separado.
- Punteros, releases, outbox, backups y rollback.
- Migración de HTML a un workspace accesible por la GitHub App.

### Incompleto o incorrecto

1. Se ignoró el Firebase por usuario.
2. Se ignoró que ya existían repos `dev` y `prod` por app.
3. El workspace duplica contenido sin dual-write.
4. La nueva shell no ejecuta apps ni usa `UserFirebase`.
5. Archivos sigue con PAT y no está integrado al broker.
6. No hay modelo multi-tenant de credenciales.
7. No hay conciliación de colecciones huérfanas.
8. El runner de migraciones asumía un único proyecto.

## Decisión necesaria

Hay dos caminos coherentes:

### Opción A · conservar repos por app

- `dev` y `prod` siguen siendo la fuente de contenido.
- El puntero referencia el repo de la app.
- Se amplía la GitHub App a todos los repos necesarios.
- El workspace queda como snapshot/backup.

Ventaja: no rompe el desarrollo actual.
Costo: muchos repos y permisos.

### Opción B · consolidar en workspace

- `securedoc-workspace` pasa a ser la fuente por app.
- La consola debe escribir en workspace, no en `slug-dev/slug`.
- Se retiran gradualmente los repos por app.
- Se reimplementa build/publish.

Ventaja: un solo modelo de contenido.
Costo: migración grande y riesgo de doble escritura.

## Recomendación

Para no romper la potestad de desarrollo de cada usuario:

1. mantener la consola actual y los repos `dev/prod`;
2. usar el workspace como snapshot y catálogo de releases;
3. ampliar la GitHub App a los repos necesarios;
4. construir la nueva shell con `UserFirebase` para datos;
5. integrar Archivos con `fileRepos` y broker;
6. definir la consolidación recién cuando exista dual-write probado.

No declarar producción completa hasta resolver esto.
