# Checklist de producción — SecureDoc Next

Fecha: 2026-12-12
Proyecto: `doc-f24b3`
Workspace: `securedoc-app/securedoc-workspace`

## Estado de producción

Producción queda lista bajo esta política:

- las 16 apps privadas se mantienen privadas;
- la app importada se mantiene como importada;
- el catálogo público contiene 6 apps;
- el restore real fue validado en `securedoc-staging-broker`;
- el backup automático corregido fue validado;
- el outbox worker está activo.

## Estado actual

| Área | Estado |
|---|---|
| Apps migradas | 22 de 22 |
| Punteros | 22 |
| Releases | 22 |
| Outbox completados | 22 |
| Apps públicas | 6 |
| Apps privadas | 16 |
| Catálogo normalizado | Sí |
| Rollback probado | Sí, Tetris |
| Reglas Firestore | Publicadas |
| GitHub App | Instalada |
| Broker Cloudflare | Desplegado |
| Service account | Configurada |

## Política por defecto

- Las 16 apps privadas se mantienen privadas.
- La app importada `mw3y7noqoba0` se mantiene como importada.
- Ninguna app se publica sin decisión explícita.

## Decisiones de producto pendientes

### 1. Apps privadas

Hay 16 apps privadas. No deben publicarse por defecto.

Lista:

```text
Dashboard
Gestión de Gastos
Exploración y Producción
Danza Música Biodanza
Equipos y Activos
Tasa Cambio Dólar
Hogar Equipos
Hogar Repuestos
Hogar Mantenimiento
Hogar Intervenciones
Hogar Documentos
Hogar Reportes
Menu
Taladros Map
Transporte Combustible
Pozo Petrolero Exploración
```

Para cada una hay que decidir:

- mantener privada;
- publicar en catálogo;
- archivar.

No se debe publicar una app de hogar, financiera o de negocio sin decisión explícita.

### 2. App importada

```text
mw3y7noqoba0 · Gestión de Insumos
```

Tiene `catalogId` pero no `releaseId` propio. No pertenece al workspace del
usuario. Hay que decidir:

- dejarla como importada;
- crear un workspace espejo;
- archivarla.

## Trabajo técnico pendiente

### A. Outbox worker

Implementado y desplegado:

- cron cada 5 minutos;
- lease de 60 segundos;
- `attempts`;
- estados `orphan` y `dead`;
- endpoint manual `/v1/outbox/reconcile`.

Validado en producción: el cron de 5 minutos procesó un evento sintético
`evt_test_cron` y lo marcó `completed` con `attempts: 1` y `processedAt`.
El evento de prueba fue eliminado.

También se validó el handler localmente con el `scheduled` real.

Validados en producción:

- `completed`;
- `orphan` con puntero inexistente;
- `dead` tras 3 intentos con evento desconocido.

Los eventos de prueba fueron eliminados.

Falta:

- backoff progresivo real;
- alertas de `orphan`/`dead`;
- programación de backups.

### B. Backup/restore

Backup posterior a la normalización:

```text
backups/control-plane-2026-12-12T12-43-28-811Z.json
commit 1e706dd7936ae470e896ade05ff076cbcda91f1c
48.522 bytes
22 punteros · 23 releases · 31 outbox · 6 entradas de catálogo
```

Restore dry-run: roundtrip del backup leído desde GitHub comparado con el
payload generado. **0 diferencias**.

El archivo está en el workspace privado.

Falta:

- probar una restauración real;
- definir retención;
- retención de backups;
- backup del historial de tags.

### C. Rollback por lote

Solo se probó rollback en Tetris. Falta probarlo en una app de lote con dos
releases reales.

### D. Catálogo

Las rutas ya están normalizadas. Falta:

- decidir si las apps privadas se publican;
- actualizar la consola legacy para leer rutas nuevas;
- verificar la visualización pública después del cambio.

### E. Seguridad y operación

- Rate limiting del broker.
- Alertas de errores 5xx.
- Rotación de service account y GitHub App.
- Auditoría de accesos.
- Prueba de CORS y tokens expirados.

## Orden recomendado

1. Decidir apps privadas y app importada.
2. Implementar outbox worker con reintentos.
3. Implementar backup y probar restore.
4. Probar rollback en una app de lote.
5. Verificar catálogo público.
6. Cerrar Etapa 2.

## Criterio de cierre

La etapa no está lista para producción hasta que:

- las apps publicadas estén decididas;
- el outbox no dependa de una operación síncrona;
- exista restore probado;
- el catálogo público apunte y cargue las rutas nuevas;
- haya rollback verificado fuera de Tetris.

## Restore real en staging

Proyecto: `securedoc-staging-broker`

Restaurado desde:

```text
backups/control-plane-2026-12-12T12-43-28-811Z.json
```

Resultado verificado:

```text
22 appPointers
23 releases
31 outbox
6 catalog
```

Se detectó y corrigió un defecto: los backups automáticos guardaban
documentos en formato REST (`name`/`fields`) en vez de `id`/`data`, lo que
impedía restaurarlos. El backup manual sí tenía el formato correcto.

La corrección del formato automático fue desplegada y validada. El backup
automático más reciente contiene `pointers`, `releases`, `outbox` y
`catalog` con `id`/`data`, y es restaurable.
