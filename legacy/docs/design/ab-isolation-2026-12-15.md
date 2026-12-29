# A/B de aislamiento de tenant · 2026-12-15

## Entorno

```text
A  uid 2GWG2Ui7ysXWsLbCcY4RbNvnIki2
   repo suarezfco65/securedoc-workspace
   Firebase doc-data-d255f
   apps 28

B  uid tenant-b-staging
   repo suarezfco65/tenant-b-workspace
   Firebase securedoc-staging-broker
   apps 1 (app de prueba mmxogvwb38mut)
```

B es un tenant de staging controlado, no una cuenta humana independiente.

## Resultados

```text
A lee archivo de B      500 FIRESTORE_404
B lee archivo de A      500 FIRESTORE_404
B lee archivo de B      200
A lee archivo de A      200
A list apps             28
B list apps             1
A ve app de B           false
B ve app de A           false
B tenant data           project securedoc-staging-broker, 0 colecciones
```

El broker resuelve el workspace por el UID autenticado, no por el appId recibido.
El intento cruzado no entrega contenido.

## Límite

A y B comparten propietario GitHub (`suarezfco65`) y comparten la instalación de
la GitHub App. La separación real de cuenta GitHub todavía requiere una cuenta
independiente. Este resultado valida el resolver y los límites del broker, no una
certificación de dos cuentas humanas.

## Integridad de datos tras el incidente (2026-12-15)

```text
A  project doc-data-d255f              41 colecciones, 3.021 documentos
B  project securedoc-staging-broker     0 colecciones, 0 documentos
```

A conserva los datos de sus apps. B no contiene datos de A.
