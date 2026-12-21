# Backfill del catálogo · modo seco

Herramienta de **diagnóstico**, no de escritura. Busca entradas del catálogo a las que les faltan `sourceCommit`, `sha256` o `sizeBytes`, calcula una propuesta y descarga un JSON.

## Cómo ejecutarla

1. Desbloquea SecureDoc y abre **Aplicaciones → Catálogo**.
2. Abre DevTools → **Console**.
3. Pega el contenido de `docs/reparar-catalogo.js`.
4. Pulsa Enter.
5. Revisa la tabla y el archivo `backfill-catalogo-propuesta-*.json`.

## Qué calcula

- Commit actual de la rama, si falta `sourceCommit`.
- HTML crudo de `source` en ese commit.
- `sha256` con el mismo algoritmo de SecureDoc.
- `sizeBytes`.

## Qué NO hace

- No llama a `update`, `set`, `add` ni `delete`.
- No modifica el catálogo.
- No publica ni importa.
- No incluye tokens, correo ni frase.

## Advertencia

La fuente puede haber cambiado desde que se publicó la entrada. La propuesta sella el contenido **actual**; antes de aplicarla hay que confirmar que ese contenido es el que se quiere publicar.

La aplicación del backfill debe ser otro paso, explícito, con revisión del JSON y confirmación del autor.
