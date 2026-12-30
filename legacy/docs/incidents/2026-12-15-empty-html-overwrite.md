# Incidente: HTML vacío sobrescrito en el workspace

## Qué pasó

La consola antigua guardó un HTML vacío de `mmxltkdu2o593` (Condominio-2) en
`main` el 2026-12-14, mediante:

```text
00ee533598c6 SecureDoc: guarda HTML de mmxltkdu2o593
```

El puntero de la app seguía apuntando al commit anterior `9b5895981308`, con
75.151 bytes de HTML. Por eso el broker y la app seguían ejecutando la versión
buena, mientras `main` contenía el archivo vacío.

## Causa

`saveHtmlToWorkspace()` escribía `src/index.html` con `prodHtml || ""` aunque la
app todavía no estuviera hidratada. Eso permitía sobrescribir el HTML real con
vacío.

## Corrección

- `saveHtmlToWorkspace()` ahora no escribe si ambos HTML están vacíos y solo
  incluye archivos con contenido.
- Se restauró `main` de `mmxltkdu2o593/src/index.html` desde el commit del puntero
  (`6a0abc28d688331223a660b8c895e43a108897bd`).
- Se verificó que el broker sigue sirviendo la versión con contenido.

## Verificación

```text
28 HTML en workspace
0 vacíos tras la restauración
projectHtml: 0
```
