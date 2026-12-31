# Autodiagnóstico del catálogo

Herramienta de solo lectura para ejecutar en una sesión real desbloqueada. No modifica el catálogo. No recoge correo, UID, token, frase ni contenido de las apps.

## Cómo ejecutarla

1. Entra a SecureDoc y desbloquea la consola.
2. Abre **Aplicaciones → Catálogo** (así se inicializa el contexto del catálogo).
3. Abre las herramientas de desarrollo del navegador: `F12` o `Ctrl+Shift+I`.
4. Pestaña **Console**.
5. Copia todo el contenido de `docs/auditoria-catalogo.js` y pégalo en la consola.
6. Pulsa Enter. La herramienta:
   - consulta hasta 500 entradas;
   - muestra un resumen;
   - descarga un JSON;
   - intenta copiarlo al portapapeles.

Si el navegador bloquea el pegado, escribe `allow pasting` en la consola y reintenta.

## Qué revisa

- Campos requeridos: nombre, versión, fecha, autor, source, commit, sha256 y tamaño.
- Fechas inválidas o futuras.
- Versiones no enteras.
- `sha256` con formato incorrecto.
- `source` incompleto o ausente.
- Duplicados de nombre normalizado.
- Volumen por versión, autores y rango de fechas.
- Pruebas de búsqueda con una muestra de nombres.
- Tiempo de consulta.

## Qué NO hace

- No importa apps.
- No publica, actualiza ni elimina.
- No lee el HTML de las apps.
- No envía datos a ningún servidor.
- No incluye correo, UID, tokens ni frase.

## Salida

Un archivo como:

```text
auditoria-catalogo-2026-12-08-12-30-00.json
```

Puedes compartir ese JSON. Contiene métricas, IDs de entradas con problemas y términos de búsqueda públicos, no contenido privado.

## Interpretación rápida

- `error`: bloquea integridad del catálogo.
- `warn`: conviene revisar, pero no impide usar la app.
- `missingFields`: entradas antiguas o incompletas.
- `sourceMissing`: no hay ni fuente GitHub ni HTML de respaldo.
- `duplicateNormalizedNames`: dos nombres equivalentes.
