# Auditoría de topología de datos y corrección del diseño

Fecha: 2026-12-12
Motivo: verificar dónde vive cada dato antes de continuar la reestructuración.

## Conclusión principal

SecureDoc es **multi-tenant con un proyecto Firebase por usuario**.

El proyecto central `doc-f24b3` no contiene los datos de las apps. Contiene el
plano de control y el plano público. Los datos operativos de cada usuario
viven en su propio proyecto Firebase.

La reestructuración anterior trató los datos de apps como si fueran
centralizables. Ese supuesto era incorrecto.

## Mapa real

### Proyecto central `doc-f24b3`

| Ruta | Contenido |
|---|---|
| `users/{uid}` | perfil, email, apps, `projectHtml`, `builder`, `appGroups`, `libraries`, `fileRepos`, `github`, `serviceTokens`, `dbGrants` |
| `users/{uid}.firebase` | configuración del Firebase del usuario, **cifrada** (`iv`/`data`) |
| `users/{uid}/projectHtml/{appId}` | HTML de las apps |
| `users/{uid}/appPointers/{appId}` | puntero SecureDoc Next |
| `users/{uid}/releases/{releaseId}` | historial de releases |
| `users/{uid}/outbox/{eventId}` | eventos |
| `users/{uid}/snapshots` | snapshots previstos |
| `catalog/{catalogId}` | metadatos públicos |
| `catalogNames/{nameKey}` | reserva de nombres |
| `community*` | perfiles, mensajes, lectura, silencios |
| `support*` | soporte, presencia, conversaciones |
| `users/{uid}/apps` | apps públicas/legacy en retirada |

Colecciones raíz verificadas: 11. No existe ninguna colección `app-*` en el
proyecto central.

### Proyecto Firebase de cada usuario

Cada usuario tiene su propio proyecto, configurado en `users/{uid}.firebase`
cifrado.

| Ruta | Contenido |
|---|---|
| `app-{slug}` | datos de producción de la app |
| `app-{slug}__preview` | datos de desarrollo de la app |
| Firebase Authentication | cuenta propia de SecureDoc (`owner`) |
| Reglas Firestore | solo la cuenta de SecureDoc puede leer/escribir |

La consola usa `UserFirebase.session(S.fb)` para abrir una segunda app Firebase
y autenticarse con la cuenta aleatoria del usuario. La contraseña se guarda
cifrada junto con la configuración; el backend no la conoce.

### GitHub

| Repo | Contenido |
|---|---|
| `securedoc-workspace` | HTML, manifiestos, specs y backups por app |
| `securedoc-catalog` | HTML público, shares y catálogo |
| repos de Archivos | documentos del usuario, con PAT legacy |

## Lo que el diseño anterior acertó

- GitHub como fuente de contenido y releases.
- Firebase central como plano de control.
- Catálogo público separado del workspace privado.
- Punteros, releases, outbox, rollback y backups.
- Migración de HTML al workspace.

## Lo que el diseño anterior no incorporó

1. **Los datos de apps no están en el proyecto central.**
2. **La migración de HTML no migra datos de apps.**
3. **El broker solo tiene credenciales del proyecto central.**
4. **No existe un resolver multi-tenant `uid → proyecto Firebase`.**
5. **El runner de migraciones no tiene credenciales por usuario.**
6. **La nueva shell no ejecuta apps con el Firebase del usuario.**
7. **Archivos sigue usando PAT y no está ligado al repo del usuario.**
8. **El `dbGrants` de datos entre apps vive en el proyecto del usuario, no en
   el central.**

## Impacto

La migración de contenido es válida, pero no constituye una migración de
datos. La Etapa 4 no puede ejecutarse contra un proyecto central vacío.

La Etapa 3 tampoco está completa para producción: el editor de la nueva shell
no tiene el `UserFirebase` del usuario, por lo que no puede operar datos de
apps.

## Corrección de arquitectura

El plano de control central debe indexar, no almacenar datos de apps.

```text
uid
 ├── projectId del Firebase del usuario
 ├── secreto de service account (Secret Manager / cifrado)
 └── metadatos de apps

Datos de apps
 └── proyecto Firebase del usuario
       ├── app-{slug}
       └── app-{slug}__preview
```

El broker necesita un **tenant resolver**:

- recibe el ID token de Firebase;
- resuelve `uid`;
- obtiene `projectId` y referencia de credenciales;
- opera solo sobre el proyecto de ese usuario;
- nunca expone la private key al navegador.

## Credenciales

No se debe pedir la frase de desbloqueo ni la contraseña del owner.

Opciones válidas:

1. service account por proyecto de usuario, guardada en Secret Manager;
2. export JSON de datos;
3. copia restaurada del proyecto del usuario.

Para el piloto, una sola service account del proyecto del usuario
`2GWG2Ui7ysXWsLbCcY4RbNvnIki2`.

## Decisión

Antes de continuar Etapa 4:

1. congelar migraciones de datos;
2. documentar el tenant resolver;
3. obtener acceso al proyecto del usuario piloto;
4. actualizar el diseño de la shell para usar `UserFirebase`;
5. revisar Archivos y `dbGrants` con el mismo modelo.

La migración de contenido ya hecha no se descarta. La migración de datos se
replantea desde el tenant correcto.

## Verificación real en `doc-data-d255f`

Proyecto del usuario `2GWG2Ui7ysXWsLbCcY4RbNvnIki2`.

- 41 colecciones raíz.
- Colecciones `app-*` de producción y `app-*__preview` de desarrollo.
- Colecciones importadas `app-imp-*`.
- Colecciones sin metadato central evidente: `app-gestion-de-medicina`,
  `app-medication-management`.

### Tetris

```text
app-tetris        11 documentos
app-tetris__preview 2 documentos
```

Esquema observado de los 11 registros:

```text
fechaHora          string
lineasEliminadas   number
puntuacion         number
nivelAlcanzado     number
duracionSegundos   number
nivelInicial       number
```

Hash de los 11 documentos:

```text
8d0d9fc85d963f86eb4a0fd8a8cae4ed40b54ac7200c0c023e80977be56c3ffa
```

### Conteos observados

La consulta usó `pageSize=300`; los valores 300 pueden ser mayores.

```text
app-condominio                 72
app-dashboard                 107
app-danza-musica-biodanza      25
app-equipos-y-activos          43
app-exploraci-n-y-produccion  300+
app-gestion-de-necesidades    123
app-gesti-n-de-gastos         300+
app-hogar-equipos              20
app-hours-time-control          8
app-menu                       22
app-pozo-petrolero            133
app-taladros-map               62
app-tetris                     11
app-traductor                  42
app-transporte-combustible    300+
```

## Corrección definitiva del diseño

La separación correcta es:

```text
Plano de control     doc-f24b3
Plano de contenido   securedoc-workspace + securedoc-catalog
Plano de datos       proyecto Firebase de cada usuario
```

La migración de HTML no migra datos. La nueva shell tampoco puede operar
las apps sin conectarse al Firebase del usuario.

El broker necesita credenciales por tenant. La service account del proyecto
central no es suficiente.

## Qué se invalida

- El dry-run contra `doc-f24b3` como si tuviera app data.
- Un runner de migraciones con una sola service account central.
- Cualquier promesa de que la nueva shell ya opera datos de apps.

## Qué sigue siendo válido

- 22 apps con HTML versionado.
- Punteros, releases, catálogo, outbox, backups y rollback de contenido.
- El catálogo público normalizado.

## Decisión

La Etapa 4 se replantea como **migración por tenant**. El primer piloto es
`doc-data-d255f`, con su service account y un dry-run de solo lectura.

## Corrección adicional: GitHub

Los repositorios `slug-dev`, `slug` y los de Archivos pertenecen a la cuenta
`securedoc-app`, no a la cuenta GitHub de cada usuario. Lo que es por usuario
es el proyecto Firebase. Ver `process-data-map.md`.
