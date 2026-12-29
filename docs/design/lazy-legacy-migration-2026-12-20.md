# Migración perezosa de usuarios legacy (SUSPENDIDA)

## Disparador

Cuando un usuario entra a la consola antigua:

1. si no tiene tenant, aparece un aviso con enlace a `next/tenant.html`;
2. si ya tiene tenant, la consola llama automáticamente a
   `POST /v1/tenant/migrate-legacy` antes de cargar las apps.

`tenant.html` también ejecuta la migración al vincular un tenant nuevo.

## Qué hace el endpoint

Para el UID autenticado y su tenant:

1. lee `users/{uid}/projectHtml`;
2. escribe `apps/<id>/src/index.html` y `draft/index.html` en el workspace;
3. crea o actualiza el puntero `appPointers/<id>`;
4. solo si todo lo anterior tuvo éxito, borra el documento `projectHtml` central.

Los datos de las apps en el Firebase del usuario no se tocan.

## Requisito

La migración solo puede ejecutarse si el usuario ya instaló la GitHub App y
seleccionó su workspace. Sin tenant no hay destino seguro y el aviso de la
consola antigua lo indica.

## Prueba

En el tenant B de staging se creó un `projectHtml` temporal:

```text
POST /v1/tenant/migrate-legacy
→ 200 {"migrated":1,"failed":[]}
→ appPointer creado
```

En esa fecha no se migraron los cuatro usuarios reales porque seguían sin la
GitHub App instalada. Actualización verificada el 2026-12-22: Fanny migró;
Libidosa no tiene apps; Ingrid y Malusy siguen pendientes de acceso.


## Pausa de seguridad · 2026-12-20

La auditoría adversarial de paridad encontró que la migración automática era
destructiva:

- se ejecutaba en cada inicio de sesión;
- borraba `projectHtml` tras copiar;
- no restauraba borradores ni specs/prompts/artefactos;
- una app solo-draft podía quedar inaccesible.

Por eso:

- la consola legacy ya no llama a `/v1/tenant/migrate-legacy`;
- `tenant.js` ya no ejecuta `autoMigrate`;
- el endpoint de migración ya no borra `projectHtml`;
- los `projectHtml` legacy permanecen intactos;
- la migración definitiva se diseñará con copia verificada, dry-run y
  confirmación explícita.

No se debe reactivar la migración automática hasta completar la paridad.
