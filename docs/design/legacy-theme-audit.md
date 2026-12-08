# Auditoría legacy · Configuración · 25 temas Bootswatch

**Método:** la consola real, con un usuario simulado, abierta en Configuración → Perfil. Para cada tema se aplicó `Theme.apply(tema)` y se capturó la pantalla completa visible.

Capturas: `legacy-theme-audit/config-<tema>.png`.

## Temas revisados

**Claros:** cerulean, cosmo, flatly, journal, litera, lumen, lux, materia, minty, morph, pulse, sandstone, simplex, sketchy, spacelab, united, yeti, zephyr.

**Oscuros:** cyborg, darkly, quartz, slate, solar, superhero, vapor.

## Hallazgos

1. **Configuración sigue usando el lenguaje legacy de Bootstrap.** No comparte `sd-page-head`, `sd-item-card` ni los tokens de la mesa.
2. **La estructura visual es pobre en contenido:** una sola tarjeta de perfil deja un vacío enorme.
3. **Los botones “Cambiar foto/logo” y “Editar” aparecen deshabilitados en la captura** porque el usuario simulado no tiene token de GitHub; no es un fallo de tema.
4. **Los temas oscuros mantienen superficies y texto legibles** en la muestra; no se detectaron textos invisibles en Perfil.
5. **El header “Configuración” no tiene el patrón de página** de Desarrollo/Aplicaciones/Archivos.
6. **Las capturas con títulos dinámicos y avatar roto** reflejan datos del stub, no el diseño.

## Correcciones aplicadas

- No se cambió Configuración en esta iteración; solo se auditó.
- Se corrigieron previamente los tokens `--sd-*` para responder a `data-theme="dark"`.
- El builder y las fichas compartidas ya adaptan tema claro/oscuro.

## Siguiente bloque

- Llevar `sd-page-head` a Configuración.
- Reorganizar Perfil en una ficha con más información útil.
- Auditar Administración y Catálogo con la misma matriz.
- Revisar botones deshabilitados con un usuario con token, no con stub.
