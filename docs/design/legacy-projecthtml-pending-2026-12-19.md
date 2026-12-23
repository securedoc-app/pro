# HTML privado central pendiente de los usuarios legacy

## Estado verificado el 2026-12-22

El repositorio central `securedoc-app/securedoc-workspace` ya no existe (404).
Los 7 backups únicos están en `suarezfco65/securedoc-workspace/backups/central-control-plane/`.

Solo quedan dos usuarios con HTML privado en la subcolección central
`projectHtml`:

```text
Ingrid    1 documento · Gestion de  Necesidades
Malusy    2 documentos · Tetris, hours time control
```

Los dos siguen sin tenant y sin punteros. Migrarán cuando accedan a la app y
vinculen su GitHub App/workspace.

Estado de los otros dos:

```text
Fanny     migrada · 2 apps · 2 punteros · 0 projectHtml
Libidosa  sin apps · 0 projectHtml · no necesita migración
```

Fanny tiene workspace `teacherve/securedoc-workspace` y sus dos punteros
(`mx7nmzt3n7da`, `mxdtslixsfdk`) apuntan a commits del workspace.

## Por qué importa

El invariante exige que todo HTML privado viva en GitHub/Firebase del usuario.
Mientras existan los tres documentos pendientes:

- no se puede declarar el invariante completamente cerrado;
- no se pueden migrar sus apps a workspace sin instalar la App y vincular el tenant;
- borrarlos rompería sus apps actuales, que aún dependen de esa copia.

## Opciones

1. Cada usuario instala la App, crea/selecciona su workspace y vincula su tenant;
   después se retira su `projectHtml` central.
2. El propietario decide retirar sus apps legacy y autoriza borrar esos documentos.
3. Se formaliza una excepción temporal explícita para esos usuarios.

No se borró ningún documento.
