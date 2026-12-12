# ¿Mejorar la app actual o arrancar una nueva?

**Fecha:** 2026-12-11  
**Pregunta:** ¿se puede aplicar la arquitectura GitHub-primario + Firebase como plano de control sobre la app actual, o hay una camisa de fuerza?

## 1. Respuesta corta

**Sí se puede aplicar sobre la app actual, pero no conviene hacerlo como una refactorización incremental completa.**

La camisa de fuerza no es GitHub ni Firebase. Es el acoplamiento del código y del modelo de datos actual:

- `users/{uid}.devProjects[]` como fuente de todo;
- `app.js` como monolito de identidad, archivos, desarrollo, catálogo y soporte;
- `dev.js` como builder, persistencia y publicación;
- UI construida alrededor de ese modelo;
- reglas y campos heredados.

Mover el contenido a GitHub y cambiar el versionado es posible. Hacerlo **sin rehacer la capa de dominio y la shell** obligaría a tocar casi todos los módulos, mantener dos modelos durante mucho tiempo y asumir un riesgo alto de regresión.

**Recomendación:** construir una **nueva aplicación/shell** con arquitectura de repositorios y ciclo de vida, reutilizando los módulos maduros. No un fork desde cero, no un big-bang: una migración en paralelo tipo *strangler*.

## 2. Qué es límite duro y qué es deuda

### Límites duros de plataforma

No se pueden eliminar:

- 1 MiB por documento de Firestore;
- límites de API y rate limit de GitHub;
- latencia/consistencia eventual de GitHub;
- necesidad de migrar datos;
- autenticación y permisos;
- WebAuthn PRF no disponible en todos los dispositivos;
- el coste de mantener consistencia entre dos sistemas.

### Deuda de la implementación actual

Sí se puede cambiar:

- `devProjects[]` dentro del documento raíz;
- HTML y spec en el documento raíz;
- historial de 20 hashes;
- compactación que borra prompts/piezas;
- builder modal como centro del proceso;
- ausencia de versionado real;
- mezcla de UI legacy y `sd-*`;
- falta de migraciones y de concurrencia;
- ausencia de pruebas del camino de modificación.

La mayor parte de la “camisa de fuerza” es **deuda de diseño**, no una imposición de las herramientas.

## 3. ¿Se puede refactorizar la app actual?

Sí, con estas condiciones:

1. Introducir una capa `AppRepository`/`WorkspaceRepository`.
2. Migrar contenido a GitHub y dejar punteros pequeños en Firebase.
3. Mantener lectura dual del modelo antiguo.
4. Cambiar `app.js` para dejar de asumir `devProjects[]`.
5. Cambiar `dev.js` para trabajar con manifiestos y releases.
6. Rehacer el flujo de modificación y publicación.
7. Añadir migraciones, bloqueos y outbox.
8. Rehacer la UI que hoy depende del modelo viejo.

Eso no es “una mejora”: es sustituir el núcleo de la aplicación manteniendo la cáscara. El coste se parece más a una nueva app que a un refactor.

### Cuándo sí tendría sentido refactorizar la actual

- Si el objetivo se limitara a mover specs/código a GitHub.
- Si se conservara exactamente la UI y el ciclo de creación actual.
- Si no se exigiera versionado real, cambio estructurado y migraciones.
- Si hubiera una suite de pruebas mucho más amplia del modelo y de la migración.

No es el caso: el objetivo es un empuje estructural real.

## 4. Comparación

| Criterio | Refactorizar la actual | Nueva app/shell con módulos reutilizados |
|---|---|---|
| Tiempo a primera versión | Medio | Medio-alto |
| Riesgo de regresión | Alto | Medio |
| Limpieza de dominio | Limitada | Alta |
| Modelo GitHub-primario | Forzado sobre el existente | Nativo |
| Versionado real | Difícil | Natural |
| Migración de datos | Obligatoria y delicada | Planificable |
| UI/UX nueva | Se arrastra la legacy | Se diseña desde el dominio |
| Reutilización de seguridad/archivos | Total | Total |
| Mantenimiento futuro | Sigue el monolito | Módulos con límites |
| Doble mantenimiento temporal | Sí | Sí, durante la transición |
| Rollback | Complejo | Fácil: se conserva la app actual |

## 5. Qué reutilizaría de la app actual

No se empieza de cero:

- `crypto.js`, `sealedbox.js`;
- `app-runner.js`;
- `github.js`;
- `user-firebase.js`;
- `files.js` como dominio, con nueva UI;
- `servicescat.js`, `connections.js`;
- `libs.js`;
- `artifacts.js`;
- `context-pack.js`, `spec-merge.js`;
- `paging.js`, `qr.js`, `print-safe.js`;
- `community.js`;
- PWA biométrica y cache;
- tokens `sd-*`, temas y componentes;
- pruebas, build y despliegue.

Lo que no reutilizaría como centro:

- `app.js` monolítico;
- `devProjects[]` como raíz;
- el builder modal como proceso;
- el modelo de historial por hashes.

## 6. Qué construiría nuevo

### 6.1 Núcleo de dominio

- `AppManifest`
- `Workspace`
- `Release`
- `ChangeRequest`
- `SchemaVersion`
- `Migration`
- `Repository` (GitHub)
- `ControlPlane` (Firebase)
- `DataStore` (Firebase del usuario)

### 6.2 Shell nueva

- Navegación por documento/app/proyecto.
- Mesa de app con versiones.
- Ciclo de cambio con baseline, diff, aceptación y release.
- Catálogo como índice, no como copia de código.

### 6.3 Infraestructura

- Adaptador GitHub con Git Data API.
- Punteros y locks en Firebase.
- Outbox y reconciliador.
- Migrador de datos.
- Migración del modelo antiguo.

## 7. Estrategia recomendada: nueva app en paralelo

No un big-bang. Un *strangler*:

### Fase 0 · Contratos

- Manifiesto.
- Layout del workspace.
- Modelo de release/tag.
- Esquema de datos.
- Contrato de migración.

### Fase 1 · Núcleo nuevo

- Auth y seguridad reutilizadas.
- Workspace GitHub.
- Punteros Firebase.
- Archivos.
- Lanzador.

### Fase 2 · Migración controlada

- Leer `devProjects` y `projectHtml`.
- Crear workspace y tags.
- Punteros nuevos.
- Modo lectura dual.
- Usuario piloto.

### Fase 3 · Desarrollo nuevo

- Spec y prompts versionados.
- Change requests.
- Diff y aceptación.
- Releases y catálogo.

### Fase 4 · Datos

- `_meta` y schemaVersion.
- Migraciones.
- Respaldos y rollback.

### Fase 5 · Retirada

- Congelar escritura antigua.
- Conservar rollback.
- Retirar modelo monolítico.

## 8. Lo que hay que evitar

- Big-bang.
- Duplicar la app actual y dejar que diverjan.
- Mantener dos fuentes de verdad.
- Migrar datos sin poder volver.
- Empezar por la UI y no por el dominio.
- Guardar datos operativos en GitHub.
- Convertir el workspace en un repo gigante de binarios.
- Diseñar el ciclo de cambio sin migraciones.
- Suponer que la IA conserva la app por sí sola.

## 9. Decisión

**Arrancar una nueva app/shell, no refactorizar la actual hasta el final.**

Pero no una app desde cero: una nueva aplicación que:

- conserva seguridad, cifrado, Archivos, ejecución aislada, soporte, PWA y pruebas;
- sustituye el núcleo de proyectos y el builder;
- usa GitHub como fuente de verdad de artefactos;
- usa Firebase como plano de control y datos vivos;
- migra los datos existentes de forma reversible.

La app actual queda como **legacy operativo** hasta completar la migración y la validación.

## 10. Prerrequisitos antes de escribir código

1. Aprobar el manifiesto y el layout del workspace.
2. Aprobar el modelo de release/tag.
3. Aprobar la separación GitHub/Firebase.
4. Definir la política de migración y rollback.
5. Definir el alcance inicial: Archivos + launcher, sin Desarrollo completo.
6. Medir el volumen real de proyectos, specs y datos.
7. Decision adoptada: GitHub App + broker; el navegador nunca ve un token de GitHub.
8. Definir qué pasa con apps importadas y catálogo durante la transición.

Sin esos contratos, una nueva app corre el riesgo de repetir el mismo acoplamiento con otra UI.
