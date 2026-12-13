# Componentes · especificación mínima

Cada componente se implementa con tokens semánticos `--sd-*`. La mesa nueva de Desarrollo es la fuente de su superficie; Bootstrap/Bootswatch se conserva para las superficies legacy y se conecta con un puente scoped. La PWA mapea los mismos nombres semánticos a su tema.

## 1. StatusPill

Anatomía: icono opcional + texto + color semántico.
Estados: neutral, success, warning, danger, info.
Reglas: ancho intrínseco; nunca sustituye al texto; contraste AA; `aria-label` si el icono es la única señal.

## 2. ActionBar

Anatomía: estado a la izquierda; una acción primaria; secundarias a la derecha.
Reglas: una sola primaria por etapa; en móvil se convierte en dock; no duplica la acción del header.

## 3. PageHeader

Anatomía: kicker, título, subtítulo, meta, acciones.
Reglas: el título es el nombre del proyecto; la etapa va en subtítulo; máximo una primaria; el título no es un eslogan.

## 4. Inspector

Anatomía: cabecera, contenido contextual, acciones.
Reglas:
- Resumen: salud y ficha.
- Planificar: definición viva y criterios.
- Construir: preview, validación y prueba.
- Entregar: preflight y destino.
- En móvil se abre como panel contextual; no queda a dos pantallas.

## 5. CheckList

Anatomía: icono, título, detalle, estado.
Estados: done, pending, blocked, error.
Reglas: estado calculado desde el modelo; no hardcodeado; una sola fuente de verdad.

## 6. FormField

Anatomía: label, control, help, error.
Reglas: label siempre; error asociado con `aria-describedby`; autosave visible; no hay dos acciones de guardado.

## 7. CodeSurface

Anatomía: barra de archivo, acciones, código, validación.
Estados: válido, error, stale, cargando.
Reglas: conserva scroll y posición; el preview se corresponde con la versión mostrada; permite pegar HTML real.

## 8. ConfirmDialog

Anatomía: título, explicación, destino, input de confirmación, acciones.
Reglas: foco atrapado; Escape cierra; el botón destructivo empieza deshabilitado si requiere nombre; no publica ni borra sin confirmación.

## 9. ContextCard

Anatomía: eyebrow, título, contenido, acción.
Reglas: no repite el formulario; no compite con la tarea principal; si no aporta, se elimina.

## 10. MobileDock

Anatomía: hint + acción primaria.
Reglas: 44 px mínimo; safe-area; una sola primaria; oculta la primaria del header.

## 11. Tokens

- `--brand`: acción y enlace.
- `--brand-solid`: fondo de botón/marca (contraste con blanco).
- `--muted`: texto secundario (AA).
- `--surface`, `--surface-soft`, `--paper`, `--line`, `--ink`.
- Espaciado: 4, 8, 12, 16, 24, 32.
- Radios: 8, 12, 16.
- Foco: 2 px visible, offset 3.
- Movimiento: 150–200 ms; respeta `prefers-reduced-motion`.
