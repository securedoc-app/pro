# Decisión de arquitectura CSS

## Decisión: una fuente por superficie

La nueva mesa de Desarrollo usa **tokens semánticos SecureDoc (`--sd-*`)**. Bootstrap/Bootswatch se conserva para las superficies legacy y para los 25 temas existentes. No se sobrescriben globalmente las variables `--bs-*`.

```text
Nueva mesa de Desarrollo
  --sd-bg, --sd-surface, --sd-text, --sd-muted,
  --sd-brand, --sd-success, --sd-warning, --sd-danger,
  --sd-space-*, --sd-radius-*, --sd-focus
        ↓
  componentes de Desarrollo

Superficies legacy
  Bootswatch --bs-* (25 temas existentes)
        ↓
  componentes Bootstrap legacy

Puente scoped (solo donde conviven)
  .legacy-surface { --sd-bg: var(--bs-body-bg); ... }
```

- **Una fuente por superficie**, no dos fuentes globales.
- La nueva mesa no neutraliza los temas: no define `--bs-body-bg`, `--bs-primary` ni similares en `:root`.
- Cuando un componente legacy se migre, se cambia a `--sd-*` y se elimina el puente de esa zona.
- La PWA mapea los mismos tokens semánticos a su tema oscuro/ámbar.

## Ejemplo de convivencia

```css
/* Mesa nueva */
.dev-surface {
  background: var(--sd-surface);
  color: var(--sd-text);
  border: 1px solid var(--sd-line);
}

/* Componente legacy dentro de la mesa */
.dev-surface .legacy-surface {
  --sd-bg: var(--bs-body-bg);
  --sd-surface: var(--bs-body-bg);
  --sd-text: var(--bs-body-color);
  --sd-line: var(--bs-border-color);
}
```

Así un tema Bootswatch claro u oscuro sigue funcionando en el componente legacy, pero no reescribe la mesa nueva.

## Estructura objetivo

```text
css/
├── tokens.css          # --sd-* semánticos
├── base.css            # reset, tipografía, foco, temas
├── components/
│   ├── header.css
│   ├── actions.css
│   ├── surfaces.css
│   ├── forms.css
│   ├── status.css
│   ├── overlays.css
│   └── feedback.css
└── modules/
    ├── dev.css
    ├── files.css
    └── support.css
```

## Regla de capas

- No se aceptan bloques de “correcciones” al final del archivo.
- Cada override vive en el componente que lo posee.
- El prototipo Fase 0 es desechable: su CSS de exploración **no se copia** a producción.
- Fase 1 implementa los componentes sobre esta estructura, con capturas y pruebas.

## Por qué

La app real tiene 25 temas Bootswatch y persistencia propia. Retirarlos sería un cambio de producto. La mesa nueva necesita una identidad estable aunque cambie el tema; por eso usa sus propios tokens semánticos. Los temas siguen disponibles para el resto de la app y para los componentes aún no migrados.
