# Ruta final de la migración SecureDoc

Fecha: 2026-12-14
Objetivo: cerrar Opción A, producto y experiencia con auditoría adversarial.

## Regla central

```text
Dato privado → GitHub/Firebase del usuario
Centro       → identidad, punteros, releases, outbox, catálogo público
```

Excepción revisable: sobres cifrados de credenciales y tokens de servicio,
ilegibles para el centro. El workspace central está archivado y ya no se usa.

## Etapas

### E1 · Aislamiento y provisioning real — 80 %

Hecho:

- una GitHub App, instalaciones por cuenta;
- `tenant/main`;
- fail-closed;
- provisioning validado con staging;
- A/B de staging;
- Archivos con token de instalación;
- workspace central archivado;
- HTML privado fuera de Firestore.

Falta:

- segundo usuario real desde la interfaz;
- prueba negativa A→B con dos usuarios reales;
- corregir/decidir perfil legacy del piloto;
- confirmar aislamiento de tokens de servicio.

Gate: registrar dos usuarios reales, ejecutar A→B y demostrar que A no lee ni
escribe B.

### E2 · Catálogo y contenido — 85 %

Hecho:

- releases privados en workspace del usuario;
- publicación pública en `securedoc-catalog`;
- fuentes de catálogo reparadas;
- importación en shell nueva;
- subtítulo local;
- importadas no publicables;
- actualizar importada desde catálogo;
- dependencias declaradas al publicar.

Falta:

- reparar manifiesto de entradas antiguas;
- probar publicación/importación/actualización con una app de prueba;
- decidir licencia/derivados.

Gate: app publicada, importada, adaptada, actualizada y no republicable.

### E3 · Librerías y servicios — 60 %

Hecho:

- versiones de librería fijadas;
- servicios por autor en manifiesto;
- tokens de consumidor con UI;
- host/expiración/consentimiento.

Falta:

- librerías privadas por autor;
- catálogo navegable de librerías;
- probar un servicio con token de consumidor;
- CSP por app en vez de `connect-src https:`.

Gate: app importada con librería y servicio reales, sin mezclar con el catálogo
del importador.

### E4 · Desarrollo con IA — 15 %

Sigue en consola antigua:

- definición conversacional;
- prompts;
- piezas;
- código;
- repos dev/prod.

Falta migrar el builder a la shell nueva.

Gate: crear una app desde cero en la shell nueva con prompts, código, preview y
release.

### E5 · Producto y Awwwards — 30 %

Hecho:

- menú compartido;
- estructura semántica;
- diálogos accesibles;
- subtítulos;
- estados de cuota.

Falta:

- QA visual 360/390/768/1024/1440;
- Lighthouse y WCAG;
- estados de carga/error consistentes;
- auditoría de diseño adversarial.

Gate: veredicto APROBADO de UX y del árbitro.

### E6 · Corte y producción — 10 %

Falta:

- retirar consola antigua del flujo primario;
- eliminar o formalizar el workspace archivado;
- pruebas E2E;
- monitoreo de cuota Spark;
- runbook de incidentes.

## Orden inmediato

1. Segundo usuario real y prueba A→B.
2. CSP por app.
3. E2E de publicación → importación → actualización.
4. Migrar builder con IA.
5. QA Awwwards.
6. Corte y retiro legacy.

## Regla de foco

Hasta cerrar E1 y E2 no se agregan funcionalidades periféricas nuevas. Cada
iteración termina con build, prueba y auditoría adversarial.
