# Atlas Censal Interactivo — Censo Básico 2024 (INE Venezuela)

Aplicación web de producción (React 19 + TypeScript + Vite + React Router v7 + TanStack Query v5 + `write-excel-file`) montada en la subruta Apache **`/dashboard/`**.

## Estructura (9 páginas independientes)

Cada sección del menú superior es un archivo independiente con carga diferida (`React.lazy`) para editarla o ampliarla sin afectar las demás:

- `src/pages/PanoramaPage.tsx` — Panorama y Mapa coroplético (Estado → Municipio → Parroquia)
- `src/pages/DemografiaPage.tsx` — Pirámide poblacional y estructura demográfica
- `src/pages/EducacionPage.tsx` — Alfabetismo, nivel educativo, títulos y estado conyugal
- `src/pages/ViviendaPage.tsx` — Tipología, ocupación, materiales y hacinamiento
- `src/pages/ServiciosPage.tsx` — Cobertura de servicios básicos, radar y frecuencias
- `src/pages/HogaresPage.tsx` — Estructura del hogar, conectividad, transporte y equipamiento
- `src/pages/AnalisisPage.tsx` — Correlación interactiva y brechas vs promedio nacional
- `src/pages/CompararPage.tsx` — Comparador lado a lado entre dos territorios
- `src/pages/DatosPage.tsx` — Explorador tabular jerárquico con búsqueda y exportación CSV / Excel (`.xlsx`)

## Variables de entorno (`.env`)

Ver `.env.example`. Por defecto apunta a las 7 tablas reales del Censo Básico 2024 en `http://divulgacion.ine.gob.ve/api/v1`:

```env
VITE_BASE_PATH=/dashboard/
VITE_API_BASE_URL=http://divulgacion.ine.gob.ve/api/v1
VITE_REQUIRE_AUTH=false

VITE_TABLE_TERRITORIO=cukF7SKRZ7
VITE_TABLE_DEMOGRAFIA=TbeFUVqgiF
VITE_TABLE_EDUCACION=XpiLpVfz7d
VITE_TABLE_VIVIENDA_FISICA=StiZ1THqSs
VITE_TABLE_VIVIENDA_SERVICIOS=QZVGtcgPoY
VITE_TABLE_HOGARES_ESTRUCTURA=65CWywpqnE
VITE_TABLE_HOGARES_EQUIPAMIENTO=aDbD8vjeoG
```

### Modo pre-lanzamiento (acceso restringido)

1. En `monolith-backend`, marcar las 7 tablas con `metadataCard.requireAuth = true`.
2. Opcionalmente activar `VITE_REQUIRE_AUTH=true` en `.env` (incluso con `false`, si el backend devuelve `401`/`403`, el dashboard abre automáticamente la pantalla de inicio de sesión contra Bóveda y guarda únicamente el `accessToken` en `sessionStorage`).
3. El día del lanzamiento público, cambiar `metadataCard.requireAuth = false` en las 7 tablas y dejar `VITE_REQUIRE_AUTH=false`.

## Desarrollo y compilación

```bash
npm install
npm run dev       # http://localhost:5173/dashboard/
npm run typecheck # Verificación estricta de TypeScript
npm run build     # Genera dist/ listo para Apache
```

## Despliegue en Apache (`/dashboard/`)

Copiar el contenido de `dist/` al servidor (por ejemplo `/var/www/dashboard/web/dist`) y agregar el siguiente bloque dentro del `<VirtualHost *:80>` en `000-default.conf`:

```apache
Alias /dashboard "/var/www/dashboard/web/dist"
<Directory "/var/www/dashboard/web/dist">
    Options -Indexes +FollowSymLinks
    AllowOverride None
    Require all granted

    RewriteEngine On
    RewriteBase /dashboard/
    RewriteRule ^index\.html$ - [L]
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule . /dashboard/index.html [L]
</Directory>
```

Luego recargar Apache (`sudo apache2ctl configtest && sudo systemctl reload apache2`).

## Actualización del diccionario oficial INE

Cuando esté disponible el libro de códigos oficial para las columnas codificadas (`nivel_educativo__2..9`, `mat_paredes__1..13`, etc.), basta con actualizar las etiquetas en:

- `src/core/data/catalogo.json`

Sin modificar las 7 tablas CSV ni la lógica de los gráficos.
