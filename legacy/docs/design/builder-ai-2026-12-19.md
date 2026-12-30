# Builder con IA directa (retirado) · 2026-12-19

## Proveedores

El builder puede generar HTML directo en dos proveedores con CORS permitido:

```text
Google Gemini  → generativelanguage.googleapis.com
OpenRouter     → openrouter.ai
```

OpenAI no se usa porque la API devuelve `unsupported_country_region_territory`
en este entorno.

## Seguridad

- La API key se escribe en la pestaña y no se guarda en Firestore ni en GitHub.
- La llamada va del navegador al proveedor; no pasa por el broker.
- La CSP del builder permite solo esos dos hosts de proveedor, además de Firebase
  y el broker.
- El resultado se extrae con el mismo parser de Markdown que el flujo manual.

## Prueba

`tests/e2e/next-new-shell.spec.mjs` incluye una prueba con Gemini interceptado:

```text
describe → prompt → API key → generar → paso HTML
```

Resultado: 4/4 E2E.

## Límite

No se probó con una API key real del propietario; la interfaz y el contrato de
respuesta se probaron con una respuesta Gemini simulada.

## Aprobación de diseño (2026-12-19)

Un crítico independiente revisó el panel en producción a 1440 y 390 y dio
**APROBADO** para Awwwards. Verificó:

- integración visual con el sistema editorial;
- un solo primario negro ("Generar HTML con IA");
- responsive sin overflow;
- campo de clave tipo password con nota de privacidad;
- foco visible y estado accesible.

Observaciones no bloqueantes: `<summary>` de 39 px en móvil y usar un token de
error propio para el mensaje de clave vacía.


## Retirado el 2026-12-20

El propietario definió que la creación de apps debe apoyarse exclusivamente en IA externa. Se retiró el panel directo Gemini/OpenRouter, las API keys en la app y los hosts de proveedores en la CSP. El builder vuelve a: prompt → copiar → IA externa → pegar HTML → vista previa → crear.
