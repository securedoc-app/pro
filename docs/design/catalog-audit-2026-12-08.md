# Auditoría real del catálogo · 2026-12-08

**Origen:** ejecución de `docs/auditoria-catalogo.js` en una sesión real desbloqueada.  
**Duración:** 272 ms.  
**Entradas:** 6.  
**Autores distintos:** 1.

## Resumen

- 6 entradas con `source`.
- 0 fechas inválidas.
- 0 campos base ausentes: nombre, versión, fecha, autor.
- 0 nombres normalizados duplicados.
- 4 versiones distintas: v1 (3), v2 (1), v3 (1), v10 (1).
- Rango: 24 sep 2026 → 6 dic 2026.
- Búsquedas de muestra: 5/5 con resultados.

## Hallazgos

### P1 · Tres entradas sin sello de integridad

Entradas:

- `jPr8YAeY7ObTBA8ErLqy`
- `3IbfPRKfxqIlWHkJYXrg`
- `sLDo08vMwc5xueh6Pl9b`

Faltan:

- `sourceCommit`
- `sha256`
- `sizeBytes`

Las tres tienen `source`, pero **no se puede verificar que el HTML importado corresponda a la versión publicada**. La consola actual acepta estas entradas sin comparar huella.

### P2 · Catálogo pequeño y de un solo autor

No es un error funcional, pero conviene saberlo antes de sacar conclusiones de diversidad, autores o volumen.

### Sin hallazgos en

- nombres duplicados;
- fechas inválidas o futuras;
- versiones no enteras;
- campos base;
- búsqueda.

## Recomendación

1. **Backfill de las tres entradas**:
   - resolver el commit real de `source`;
   - descargar el HTML de ese commit;
   - calcular `sha256` y `sizeBytes`;
   - actualizar la entrada solo con confirmación del autor.
2. **Advertencia de legado** en el catálogo:
   - mostrar “Sin verificación” cuando falte `sha256`;
   - explicar el riesgo antes de importar.
3. **Bloqueo para nuevas publicaciones**:
   - no permitir publicar sin `sha256`, `sizeBytes` y `sourceCommit`.
4. Repetir esta auditoría después del backfill.

## Estado

- Se añadió la etiqueta **Sin verificación** y el botón **Importar sin verificación**.
- El importador muestra un aviso explícito para entradas sin `sha256`.
- `docs/reparar-catalogo.js` calcula la propuesta de backfill en seco.
- No se modificó ninguna entrada del catálogo.
- El backfill real sigue siendo una operación explícita, revisada y confirmada por el autor.
