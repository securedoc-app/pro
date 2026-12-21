# Auditoría visual · 25 temas Bootswatch

**Fecha:** 2026-12-08  
**Método:** matriz automatizada sobre `theme-audit.html`, con los componentes compartidos (`sd-page-head`, `sd-item-card`, formularios, botones, estados y diálogo) y captura de cada tema.

## Temas revisados

**Claros:** cerulean, cosmo, flatly, journal, litera, lumen, lux, materia, minty, morph, pulse, sandstone, simplex, sketchy, spacelab, united, yeti, zephyr.

**Oscuros:** cyborg, darkly, quartz, slate, solar, superhero, vapor.

Capturas: `theme-audit/<tema>.png`.

## Hallazgos

1. **El título de página heredaba el color de heading del tema.** En Cerulean y otros, `h5` salía con el acento del tema en vez del texto SecureDoc.
2. **El botón primario heredaba `color: inherit` de la base de `.sd-root`.** El texto quedaba oscuro sobre el fondo violeta.
3. Los temas oscuros sí cambiaban superficie y texto, pero el editor de código mantenía fondo claro.
4. Los estilos de Bootstrap no rompían las fichas compartidas.

## Correcciones

- `sd-page-title h5` usa `--sd-color-ink`.
- La base ya no fuerza `color: inherit` en botones; cada variante define su color.
- El editor de código tiene fondo y gutter oscuros cuando el tema es oscuro.
- Se comprobó el contraste de texto de título, tarjeta y botón primario en los 25 temas.

## Resultado

- **25/25** capturas generadas.
- Sin errores de carga ni componentes invisibles.
- Contraste corregido en títulos y botones.
- Los temas siguen afectando la superficie legacy de Bootstrap; la mesa mantiene sus tokens semánticos.

## Límite

La auditoría revisa los componentes compartidos y el builder incrustado, no cada pantalla legacy de Configuración o modales heredados.
