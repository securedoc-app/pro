# Visión de producto: dos apps, pro y movil

## Decisión del propietario

Debe haber solo dos aplicaciones publicadas:

```text
pro     SecureDoc Next para escritorio
movil   SecureDoc Next para celulares (PWA)
```

`/pro/next` es una ruta de transición, no un tercer producto. La consola
antigua se conserva temporalmente como acceso legacy/migración y luego se retira.

## Principio

La sustitución debe ser una mejora integral. Lo que ya funciona bien en la
consola anterior se conserva o se supera; no se degrada.

## Prioridad de tareas del usuario

```text
1. Ejecutar apps propias e importadas
2. Guardar y consultar documentos
3. Modificar apps ocasionalmente
4. Desarrollar apps raramente
```

La consola nueva debe ser un home de trabajo, no un índice de módulos.

## Paridad mínima antes del corte

- apps visibles con apertura directa;
- favoritos;
- vista rejilla;
- iconos por app;
- Archivos/Documentos operativo;
- grupos de apps;
- catálogo/importación;
- comunidad y soporte;
- administración/configuración;
- edición con lock/diff/release;
- builder con prompt para IA externa;
- migración legacy perezosa.

## Corte

1. Completar paridad funcional y UX en Next.
2. Hacer que `/pro/` sirva Next para escritorio.
3. Hacer que `/pro/movil/` sirva Next en modo móvil/PWA.
4. Mover la consola antigua a `/pro/legacy/` temporalmente.
5. Migrar a los usuarios legacy y sus `projectHtml`.
6. Retirar la consola antigua y la ruta `/pro/next/`.
7. Auditar el producto completo, no solo la shell, para Awwwards.

## IA

La creación de apps por usuarios usa IA externa:

```text
describir → generar prompt → copiar → IA externa → pegar HTML
→ vista previa → crear app
```

No se integran proveedores LLM ni API keys en SecureDoc.

## Estado

La visión está fijada. La sustitución de pro/movil todavía no se ejecutó: primero
hay que cerrar la paridad funcional.
