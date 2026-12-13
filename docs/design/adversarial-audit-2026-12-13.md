# Auditoría adversarial · SecureDoc

Fecha: 2026-12-13
Árbitro: subagente independiente
Veredicto: **RECHAZADO**

## Por qué

El piloto funciona, pero la Opción A todavía no es multi-tenant segura. Hay
contradicciones entre lo declarado y lo implementado.

## Hallazgos críticos

1. `TENANT_FIREBASE_SERVICE_ACCOUNT` es un secreto global, no por tenant.
2. Los usuarios sin `tenant/main` caen al workspace y Firebase centrales.
3. El registro no crea el tenant ni instala la GitHub App.
4. Archivos usa el PAT del usuario, no la instalación de la GitHub App.
5. Los servicios se autoautorizan: host y escritura sin confirmación real.
6. La CSP permite `connect-src https:`; el catálogo no controla la red.
7. Las librerías no están conectadas al runner.
8. Los releases no son idempotentes ni reversibles.
9. Los conteos se cortan en 500/300 y ocultan errores.
10. La documentación dice que la shell es de solo lectura, pero ya escribe y publica.

## Lo que sí está bien

- Una sola GitHub App.
- Workspace y Firebase del piloto separados.
- Tags privados en el usuario y públicos en el catálogo.
- 22 punteros remapeados.
- App importada migrada y operativa.
- 361 tests verdes.
- Sin private keys ni PAT reales en el repositorio.

## Correcciones ya aplicadas en esta iteración

- Cerrado el `<script>` mal formado de `run.html`.
- Título y botón del runner ya no están hardcodeados a Tetris.
- `aria-live` en el estado.
- Botón de release deshabilitado hasta abrir una app.

## Puerta para la próxima revisión

No se vuelve a pedir aprobación Awwwards hasta que exista:

1. `tenantFor` fail-closed: sin tenant, no hay operación.
2. Registro/provisioning que cree `tenant/main`.
3. Segundo tenant real con GitHub y Firebase propios.
4. Secreto Firebase resuelto por tenant, no global.
5. Archivos con installation token.
6. Servicios con host/escritura/expiración verificados.
7. CSP por app.
8. Pruebas E2E de aislamiento y runner.
9. Documentación actualizada.

## Criterios de experiencia

- Sistema de componentes, sin estilos inline.
- Skeletons, estados vacíos y de error diseñados.
- Diálogo accesible en lugar de `window.confirm`.
- Responsive 360/390/768/1024/1440.
- WCAG 2.2 AA.
- Cero errores de consola.
- Conteos exactos o etiquetados como parciales.

## Conclusión

Hay una demo funcional, no un producto terminado. La prioridad no es embellecer:
es cerrar el aislamiento multi-tenant y sustituir las autopistas de compatibilidad.

## Ronda 3

- `tenantFor` fail-closed.
- Endpoint de provisioning por instalación.
- Registro intenta crear `tenant/main`.
- Service account resuelta por `projectId`, con mapa por tenant y fallo cerrado si no coincide.
- Pendiente: desplegar broker, crear segundo tenant y ejecutar prueba negativa.
