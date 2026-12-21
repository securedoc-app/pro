# Auditoría adversarial de paridad · 2026-12-20

Veredicto: **RECHAZADO** para sustituir la consola antigua.

Next es hoy un subconjunto funcional, no un reemplazo en paridad. La consola
antigua sigue siendo la única vía para capacidades relevantes.

## P0

1. **Archivos.** Los 6 repositorios del piloto estaban en `securedoc-app` y la
   instalación del tenant (`192148950`, `suarezfco65`) no los veía. Se
   transfirieron, aceptaron y seleccionaron; `fileRepos` se actualizó. Faltan
   crear/borrar carpetas y repositorios, compartir/QR, expiración, copiar,
   visor, Pages, creación de repositorios desde Next y paridad de límites.
2. **Migración legacy.** Automática en cada login, borraba `projectHtml` y no
   restauraba borradores/specs. Se suspendió y se dejó de borrar. Pendiente:
   migración confirmada, dry-run, prod+draft, spec/prompts/artefactos.
3. **XSS en catálogo/servicios.** Metadatos de terceros se insertaban con
   `innerHTML`. Se cambió a `textContent`. Pendiente: revisión de importación
   con avisos/huella, publicación/despublicación, búsqueda y alias.
4. **Mis apps y builder.** Faltan grupos, vista lista persistida, búsqueda por
   brief, orden por uso, picker de iconos, acciones de gestión, runtime con
   apps vinculadas y builder por fases.
5. **Cuenta/admin/soporte/perfil/frase.** Ausentes en Next; además
   `next/tenant.js` todavía descifra el PAT (`gh.token`) en el navegador.

## Correcciones ya aplicadas

- migración automática desactivada y no destructiva;
- catálogo/servicios sin `innerHTML` para metadatos de terceros;
- home Mis apps con rejilla, favoritos, iconos, búsqueda y apertura directa;
- Documentos con listar/subir/descargar/eliminar, 25 MB y sin sobrescritura;
- seis repositorios transferidos a `suarezfco65` y visibles;
- botón de eliminar carpeta oculto hasta implementar borrado recursivo.

## Regla de proceso

No se desarrolla un módulo nuevo de Next sin auditoría adversarial de paridad
contra la consola anterior. No se avanza con una capacidad legacy sin
equivalente. La consola antigua no se retira hasta cerrar los P0.

## No aprobado

- corte de `/pro/` a Next;
- retiro de la consola antigua;
- Awwwards del producto completo.
