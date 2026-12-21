# HTML privado central pendiente de los usuarios legacy

## Estado

El repositorio central `securedoc-app/securedoc-workspace` ya no existe (404).
Los 7 backups únicos están en `suarezfco65/securedoc-workspace/backups/central-control-plane/`.

Sin embargo, la subcolección central `projectHtml` de tres usuarios que aún no
tienen tenant sigue conteniendo HTML privado:

```text
Fanny     2 documentos
Ingrid    1 documento
Libidosa  0 documentos
Malusy    2 documentos
```

Los cuatro siguen sin la GitHub App instalada (404) y sin tenant.

## Por qué importa

El invariante exige que todo HTML privado viva en GitHub/Firebase del usuario.
Mientras existan esos documentos:

- no se puede declarar el invariante completamente cerrado;
- no se pueden migrar sus apps a workspace sin instalar la App y vincular el tenant;
- borrarlos rompería sus apps actuales, que aún dependen de esa copia.

## Opciones

1. Cada usuario instala la App, crea/selecciona su workspace y vincula su tenant;
   después se retira su `projectHtml` central.
2. El propietario decide retirar sus apps legacy y autoriza borrar esos documentos.
3. Se formaliza una excepción temporal explícita para esos usuarios.

No se borró ningún documento.
