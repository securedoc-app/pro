# Etapa 3 · Ciclo de cambio

Estado: **iniciada**
Etapa anterior: **Etapa 2 · Workspace y punteros**, cerrada.

## Objetivo

Permitir un cambio no destructivo completo:

```text
prompt → ChangeRequest → diff → aceptación → commit → release → rollback
```

## Primer corte

Contratos puros, sin UI ni escrituras:

- `ChangeRequest`;
- estados y transiciones;
- diff de archivos;
- rechazo de operaciones destructivas;
- pruebas unitarias;
- lock real con lease/fencing;
- endpoint de adquisición/liberación;
- endpoint de propuesta con diff.

## Fuera de alcance del primer corte

- editor visual;
- generación por IA;
- escritura en GitHub;
- migraciones de schema;
- cambios destructivos.

## Flujo

```text
draft
  → proposed
  → accepted
  → applied
  → released
  → rolled_back
```

También:

```text
proposed → rejected
accepted → rejected
```

## Reglas

- Toda propuesta debe tener `appId`, `baseCommit` y prompt.
- Solo se aceptan rutas bajo `apps/<appId>/`.
- No se permite `..`, `.git`, rutas absolutas ni borrar archivos en esta etapa.
- El diff debe ser determinista y ordenado.
- Un cambio aceptado no se aplica sin revisión de diff.

## Siguiente corte

1. Endpoint de ChangeRequest.
2. UI de prompt y diff.
3. Aplicación del cambio en una rama.
4. Release del cambio aceptado.
5. Rollback al release anterior.
