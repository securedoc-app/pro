# Etapa 4 · Datos y migraciones

Estado: **iniciada**
Etapa anterior: **Etapa 3**, cerrada con deuda de alcance.

## Objetivo

Controlar cambios de schema sin romper datos existentes:

```text
schema registry
→ descriptor de migración
→ expand
→ backfill
→ verificación
→ contract
→ rollback
```

## Gate de salida

Una migración de schema ejecutada en staging, verificada y reversible.

## Primer corte

Contratos puros, sin escrituras:

- schema descriptor;
- comparación de versiones;
- plan de migración;
- pasos con inverso;
- detección de cambios destructivos;
- pruebas unitarias.

## Fuera de alcance

- runner real sobre Firestore;
- migraciones de datos de usuario;
- cambios destructivos;
- despliegue en producción.

## Reglas

- Toda versión debe ser mayor que la anterior.
- Todo paso debe declarar su inverso.
- Quitar un campo es destructivo: requiere expand/contract.
- El plan debe ser determinista.
- No se ejecuta sin backup y verificación.

## Siguiente corte

1. Persistir el plan de migración.
2. Runner en staging.
3. Backfill de una app piloto.
4. Verificación de conteos y hashes.
5. Rollback del schema.

## Corte ejecutado en staging

Plan: `migrations/stage4_trial`

Proyecto: `securedoc-staging-broker`

Schema: `1.0` → `1.1`

Cambios:

- agregar `combo` con valor `0`;
- backfill de `level` nulo a `1`.

Documentos de prueba: `migrationTrials/trial1..trial3`.

Resultado forward:

```text
trial1 score=10 level=2 combo=0
trial2 score=20 level=1 combo=0
trial3 score=30 level=3 combo=0
```

Resultado inverso:

```text
trial1 score=10 level=2
trial2 score=20 level=null
trial3 score=30 level=3
```

Estado del plan:

```text
rolled_back
```

No se tocó producción ni datos de usuario.

## Runner y migración de punteros en staging

Plan: `migrations/stage4_pointers`

Runner puro:

```text
next/domain/migration-runner.js
```

Operaciones:

- addField;
- setDefault;
- removeField;
- restoreField.

Migración aplicada a 22 appPointers de staging:

```text
forward  22/22 con schemaRevision=1
inverse  0/22 con schemaRevision
```

Estado final: `rolled_back`.

Hallazgo: Firestore guarda `null` como valor; para eliminar un campo hay
que usar `updateMask` sin el campo, no `nullValue`. El runner y el script
quedaron corregidos.

Pruebas: 4/4 migration runner.

## App data expand/contract en staging

Plan: `migrations/stage4_appdata`

Colección: `appData/mvjvnuh5/scores`

Backup previo: 3 documentos guardados dentro del plan.

Expand:

- `levelValue = level`;
- `combo = 0`.

Contract:

- eliminar `level` después de verificar `levelValue`.

Resultado inverse:

```text
100/2, 200/3, 300/1
```

Sin `levelValue` ni `combo` residuales.

Estado final: `rolled_back`.

Hallazgo: para borrar un campo hay que usar `updateMask` sin el campo;
enviar `nullValue` deja el campo con valor `null`.

## Verificación automática

Módulo: `next/domain/migration-verifier.js`

Comprueba:

- conteo antes/después;
- campos requeridos;
- documentos faltantes o extraños;
- hash SHA-256 determinista;
- serialización estable.

Pruebas: 4/4.

## Dry-run productivo de solo lectura

Fecha: 2026-12-12

Se consultaron las 22 colecciones declaradas por `devProjects[].collection`.

Resultado:

```text
app-tetris: 0 documentos
las 22 colecciones declaradas: 0 documentos
```

No se encontraron datos productivos en las rutas declaradas por las apps.
No se escribió ni se modificó nada.

Conclusión: no es posible ejecutar una migración real de app data hasta
identificar la colección o el almacenamiento donde viven esos datos.

Posibilidades:

- los datos están en localStorage del navegador;
- los datos están en otra colección no declarada;
- las apps no han guardado datos;
- los datos están en un proyecto distinto.

## Arquitectura verificada: Firebase por usuario

El documento central `users/{uid}` contiene el campo `firebase` cifrado con
`iv`/`data`. La consola usa `UserFirebase` para conectarse al proyecto
Firebase del usuario; los datos de las apps viven allí, no en `doc-f24b3`.

Por eso el dry-run en el proyecto central encontró:

- 11 colecciones centrales;
- ninguna colección `app-*`;
- ninguna colección de datos de app.

El backend con service account del proyecto central no puede leer el
proyecto Firebase personal del usuario. La frase de desbloqueo no se solicita
ni se almacena en el backend.

Conclusión: para migrar datos reales hace falta uno de estos accesos:

1. service account del proyecto Firebase del usuario;
2. export JSON de los datos de la app;
3. una copia restaurada del proyecto del usuario.
