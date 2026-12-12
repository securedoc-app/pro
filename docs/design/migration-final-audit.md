# Auditoría final de migración

Fecha: 2026-12-12
Proyecto: `doc-f24b3`
Workspace: `securedoc-app/securedoc-workspace`

## Resultado

- Apps legacy: **23**
- Apps con workspace y release: **22**
- App importada sin release propio: **1** (`mw3y7noqoba0`, Gestión de Insumos)
- Anomalías de puntero/release/outbox: **0**

Cada una de las 22 apps tiene:

- commit en `securedoc-workspace`;
- documento en `users/{uid}/appPointers/{appId}`;
- documento en `users/{uid}/releases/{releaseId}`;
- evento en `users/{uid}/outbox/evt_{releaseId}` con estado `completed`.

## Apps públicas

| App | Release | Commit |
|---|---|---|
| Tetris | `rel_mxk51ynu` | `dd6561c...` |
| Condominio | `rel_batchmxk9ypul0` | `e984e00...` |
| Cálculo de Págo | `rel_lote1c` | `f69403b...` |
| Gestión de Necesidades | `rel_lote2c` | `8712e8f...` |
| hours-time-control | `rel_lote3a` | `acfe22e...` |
| Traductor | `rel_recovery1` | `34eb90e...` |

## Apps privadas

Dashboard, Gestión de Gastos, Exploración y Producción, Danza Música
Biodanza, Equipos y Activos, Tasa Cambio Dólar, Hogar Equipos, Hogar
Repuestos, Hogar Mantenimiento, Hogar Intervenciones, Hogar Documentos,
Hogar Reportes, Menu, Taladros Map, Transporte Combustible y Pozo
Petrolero Exploración.

## Recuperaciones

### Traductor

- Origen: copia pública verificada del catálogo.
- Catálogo: `S5xB8GLQkmUGnM42nBjb`.
- Commit público: `1ddf009dc9f13f63ea8e2bdb794afb354a595481`.
- SHA256: `a1290cec8bc006d75f15dddca80ee95ba4b2dbd38fac507d87db5bdcc0f345aa`.
- Release: `rel_recovery1`.
- Estado: `recovered`.

### Pozo Petrolero Exploración

- Origen: HTML subido por el usuario.
- SHA256: `b7b1b17cc783c8c1f15a258ccaad038cd222f1d859e02e03d3ba4ff67f550148`.
- Release: `rel_recovery2`.
- Estado: `recovered`.
- Catálogo: privado.

## Normalización del catálogo público

Las seis apps públicas usan ahora rutas por release:

```text
catalog/<uid>/<slug>/<releaseId>/index.html
```

Commit de catálogo:

```text
ddf092865ba746821a2c71e66709376dfeea2935
```

Los tags públicos se movieron a ese commit. Las rutas legacy se conservaron
para compatibilidad, pero las entradas de Firestore ya apuntan a las rutas
nuevas.

## Artefactos de prueba

El release `rel_testmxk8t0ju` corresponde a la prueba de rollback de Tetris.
Su puntero fue restaurado a `rel_mxk51ynu` y el release quedó marcado
`rolled-back`. Los tags se conservan por trazabilidad.

## Limitaciones conocidas

1. La app importada `mw3y7noqoba0` no tiene releaseId. No pertenece al
   flujo de migración propio.
2. El outbox se completa de forma síncrona en el broker; no existe aún un
   worker independiente con reintentos, `orphan` y `dead`.
3. No hay backup/restore probado para el workspace.
4. Las apps privadas siguen dependiendo de la consola legacy para su uso
   actual; el catálogo público no las expone.

## Próximos cortes

1. Decidir qué apps privadas deben publicarse.
2. Resolver la app importada.
3. Implementar worker de outbox con reintentos.
4. Probar backup/restore del workspace.
5. Cerrar la Etapa 2 con pruebas de rollback en apps de lote.
