# Cierre de Etapa 3 · Ciclo de cambio

Fecha: 2026-12-12
Estado: **cerrada con deuda de alcance**
Siguiente: **Etapa 4 · Datos y migraciones**

## Gate cumplido

Se probó un ciclo no destructivo completo:

```text
lock → edición → diff → apply → release → rollback
```

Evidencia:

- Tetris editado en `README.md`;
- commit `7a291198b261e1c3017bfcb54a8c0ae1a81a5f87`;
- release `rel_mxkguwcy`;
- rollback a `rel_mxk51ynu`;
- puntero y catálogo restaurados;
- outbox completado.

## Deuda aceptada

- Solo se edita `README.md`; no hay selector de archivos.
- El cambio se aplica directamente a `main` bajo lock, no en una rama.
- El `ChangeRequest` no se persiste.
- No hay UI de rechazo ni aprobación multiusuario.
- No hay generación por IA; el prompt solo describe el cambio.
- El diff se muestra como texto, no lado a lado.
- El lock no tiene renovación; expira y hay que readquirir.
- No hay release público automático desde el ciclo.

## Decisión

La deuda no bloquea la Etapa 4 porque los cambios de datos se diseñarán
con contratos y migraciones separadas. La deuda de Etapa 3 pasa al backlog
de experiencia de cambio.
