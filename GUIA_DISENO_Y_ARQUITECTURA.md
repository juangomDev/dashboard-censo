# Guía de Diseño, Arquitectura y Contratos — Atlas Censal (`dashboard/`)

> **Propósito:** Documento de referencia obligatoria antes de agregar o modificar cualquier vista, gráfica, control o consulta en el dashboard. Recopila el **canon visual, estructural, funcional y de datos** del proyecto original para mantener 100% de consistencia y evitar errores recurrentes.

---

## 1. Principios del Canon Visual del Atlas

1. **Estética editorial institucional (cero cajas innecesarias):**
   - El lienzo (`--paper-canvas`) sostiene paneles limpios (`--paper-sheet`) con sombra mínima (`--shadow-card`).
   - **Nunca** se usan filas de "tarjetas KPI con borde redondeado" flotando sobre las gráficas.
   - **Nunca** se meten `<select>` en cajas grises dentro de una tarjeta blanca: sobre el lienzo se usan selectores transparentes con línea inferior (`border-bottom: 1.5px solid var(--hairline-strong)`).
2. **Jerarquía fija de métricas (dos únicos lugares):**
   - **KPIs de territorio (cabecera):** viven en `header.context-strip` → `.inline-stats` → `.stat-inline.stat-accent.tone-{blue|teal|emerald|amber}` (barra vertical izquierda de `3.5px`, etiqueta `10–11px` en mayúsculas, cifra `21px` `IBM Plex Mono 800`).
   - **KPIs de un panel/gráfica:** viven al pie del `<ChartPanel>` en `.stat-ledger.no-bottom.cols-{2|3|4|6}` (borde superior fino `1px solid var(--hairline)`, barra izquierda de `3px`, cifra `17px` `IBM Plex Mono 700`).
3. **Cero librerías externas de gráficos:** todas las visualizaciones son **SVG nativo en React** o **barras/tracks HTML+CSS semánticos**, respetando siempre modo claro (`:root`) y modo oscuro (`[data-theme="dark"]`).
4. **Cabecera global intacta:** lo que está sobre la línea divisoria inferior de `.geo-filter-bar` en [AppShell.tsx](file:///c:/Users/Windows%2011/Documents/pro-n/E/dashboard/src/components/layout/AppShell.tsx) (banner institucional, las 9 pestañas, `.context-strip`, `.tricolor-divider` y `.geo-filter-bar`) **no se modifica ni se infla con pestañas nuevas**.

---

## 2. Tokens de Color y Tipografía (`src/styles/tokens.css`)

### Superficies, Tintas, Líneas y Semántica
| Token | Claro (`:root`) | Oscuro (`[data-theme="dark"]`) | Uso |
| :--- | :--- | :--- | :--- |
| `--paper-canvas` | `#F3F5F8` | `#0F1218` | Fondo general de la página |
| `--paper-sheet` | `#FFFFFF` | `#171B24` | Fondo de `ChartPanel`, dropdowns y celdas limpias |
| `--paper-well` | `#E9EDF3` | `#0D1016` | Pistas de `.segmented`, cápsula `.panel-tools-bar`, callouts |
| `--paper-hover` | `#EDF1F7` | `#1F2532` | Hover sutil de filas y botones |
| `--ink-primary` | `#141821` | `#F0F2F6` | Títulos y cifras principales |
| `--ink-secondary` | `#4E5666` | `#A6AEBD` | Descripciones, subtítulos, nombres de categorías |
| `--ink-tertiary` | `#7C8494` | `#767F91` | Etiquetas de ejes SVG, metadatos, notas |
| `--ink-muted` | `#A9B0BE` | `#505766` | Estados deshabilitados y `N/D` |
| `--hairline` | `rgba(20,24,33,0.09)` | `rgba(240,242,246,0.08)` | Divisores finos, rejillas SVG |
| `--hairline-strong` | `rgba(20,24,33,0.16)` | `rgba(240,242,246,0.16)` | Bordes de inputs/selects y ejes principales |
| `--chrome-bg` | `#162A52` | `#111B30` (`#0B1528` nav) | Barra de navegación superior |
| `--accent-ink` | `#1B4F8A` | `#5DA4E8` | Acento institucional, enlaces y selección activa |
| `--male-color` | `#1B4F8A` | `#5DA4E8` | Hombres / Serie A |
| `--female-color` | `#C25943` | `#E0826B` | Mujeres / Serie B / Rezago |
| `--status-ok` | `#1E7A4C` | `#4CC38A` | Avances / Liderazgo / Cobertura alta |
| `--status-warn` | `#B56C18` | `#E5A94C` | Alertas metodológicas / Parroquias sin registro |
| `--status-danger` | `#B93838` | `#E67676` | Retrocesos / Contracción |

### Cartografía (`tokens.css`)
- **Secuencial (1 año):** `--map-0` (`#9BD4DB`) → `--map-4` (`#0D3161`) | Oscuro: `#274B6B` → `#9CE0FF`.
- **Divergente (cambio intercensal):** `--map-div-n2` (`#B93838`), `--map-div-n1` (`#E08A7B`), `--map-div-0` (`#D8E0EA`), `--map-div-p1` (`#5CB89B`), `--map-div-p2` (`#166B48`).
- **Contexto:** `--map-nodata`, `--map-sea`, `--map-land`, `--map-land-stroke`.

### Tipografía y Escala
- **UI:** `'Plus Jakarta Sans'` (`--font-ui`), base `14px`, `line-height: 1.48`.
- **Números:** `'IBM Plex Mono'` (`--font-mono`, clases `.mono` / `.num`), siempre con `font-variant-numeric: tabular-nums`.
- **Escala canónica:**
  - `.territory-title`: `22px` / `800` / `-0.025em`
  - `.stat-inline-val`: `21px` / `800` / mono (`16px` en `<=768px`)
  - `.ledger-val`: `17px` / `700` / mono (`.ledger-val-sm`: `14px`)
  - `.panel-title`: `16px` / `700` / `-0.015em`
  - `.panel-desc`: `12.5px` / `--ink-secondary`
  - Etiquetas KPI / Ledger / `th`: `10px–11px` / `700–800` / `uppercase` / `0.04–0.05em`.

---

## 3. Arquitectura de Página y Clases CSS Existentes

### Estructura superior (`AppShell.tsx` + `shell.css`)
1. `.inst-banner`: fondo `#FFFFFF`, logo institucional izquierdo (`70px`) + logo INE derecho (`62px`).
2. `.theme-nav` (sticky `top: 0`): `.tabs-track` con 9 `NavLink.tab-btn` (activo en `#FFFFFF`, `700`, ícono `#FACC15`, **sin subrayado**) + `.btn-nav-gear` (engranaje con `.more-dropdown`: enlace, imprimir, CSV, Excel, switch **Censos históricos**, modo oscuro, cerrar sesión).
3. **En 8 de las 9 páginas** (oculto en `/comparar` por `isComparar`):
   - `header.context-strip`: izquierda `.breadcrumbs` + `h1.territory-title`; derecha `.inline-stats` (4× `.stat-inline.stat-accent.tone-{blue|teal|emerald|amber}`).
   - `.tricolor-divider` (`2px`, gradiente amarillo/azul/rojo).
   - `.geo-filter-bar`: `.geo-filter-selects` (`CensusYearToggle` + 3 `<select>` subrayados + botón reset) + `.geo-filter-search` (`280px`).

### Rejillas y Contenedores Reutilizables (`shell.css` + `charts.css`)
- `.stack`: columna flex con `gap: 16px` (`10px` dentro de `.grid-asymmetric`).
- `.grid-2`: `repeat(2, minmax(0, 1fr))` (`gap: 16px`).
- `.grid-3`: `repeat(3, minmax(0, 1fr))` (`gap: 16px`).
- `.grid-asymmetric`: `1.45fr 1fr` (`gap: 16px`).
- `.grid-asymmetric.grid-panorama`: `minmax(0, 1fr) minmax(320px, min(40%, 600px))`.
- `.grid-stretch`: `align-items: stretch` para igualar alturas entre paneles vecinos.
- `.col-stretch`: columna flex donde el último `.chart-panel` crece (`flex: 1`) y su `.stat-ledger.no-bottom` se ancla abajo (`margin-top: auto`).
- **Breakpoints canónicos:** `<= 1080px` colapsa todas las rejillas a `1fr`; `<= 768px` reduce paddings, apila controles y vuelve estática la leyenda del mapa.

### Controles Canónicos (usar clases existentes, NO inventar duplicados)
- **Selector segmentado canónico:** `.segmented` > `button` > `button.active` (`charts.css`, pista `--paper-well`, píldora activa `--paper-sheet` con sombra sutil). *(Nota: en la vista intercensal también existe `.seg-control` con fondo activo `--accent-ink`; usar `.segmented` por defecto dentro de paneles).*
- **Selectores sobre el lienzo:** estilo subrayado sin caja (`.geo-filter-selects select` / `.cmp-selects select`).
- **Botones de barra de herramientas del panel:** `.tool-icon-btn[.active]` (`24×20px`, solo ícono) dentro de `extraTools`.
- **Tablas:** `.data-table-wrap` > `table.data-table` (`th.sortable`, `th.num`, `td.num`), `.table-toolbar`, `.table-search`, `.table-pager`.
- **Utilidades (`utilities.css`):** `.u-mt-{4,6,8,10}`, `.u-mb-{2,5,6,8,10,12,14}`, `.u-divider-top`, `.u-num-right`, `.u-pointer`, `.swatch-{male,female,youth}`, `.map-swatch-{0..4}`.

---

## 4. Contratos de `ChartPanel` y `EduPopover`

### `<ChartPanel>` (`src/components/charts/ChartPanel.tsx`)
| Prop | Uso correcto |
| :--- | :--- |
| `title` | Título del panel (`16px`, `700`). |
| `description` | Subtítulo descriptivo breve (`12.5px`). *(**Nunca** pasar `subtitle`, no existe).* |
| `headerRight` | Controles interactivos en línea dentro del encabezado (`.segmented`, `<select>`, leyendas cortas). *(**Nunca** pasar `actions`, no existe).* |
| `extraTools` | **Solo botones de ícono** (`24×20px`) dentro de la cápsula flotante superior derecha, p. ej. `<EduPopover>` o botones de cambio de vista (`Lista`/`Ficha`). Automáticamente amplía el margen derecho del encabezado (`64px → 122px`). |
| `info` | Objeto `PopoverGuide` (`title`, `badge`, `summary`, `visual`, `steps`, `formula`) que alimenta el botón `!` de ayuda rápida ("cómo leer este gráfico"). |
| `allowSvgExport` / `allowPrint` / `onCustomDownload` | Activan la exportación SVG/PDF/Impresión en la cápsula superior derecha. |

### `<EduPopover>` (`src/components/charts/EduPopover.tsx`)
- Props exactas: `{ title: string; ariaLabel?: string; placement?: 'down' | 'up'; children: ReactNode }`.
- **Dónde colocarlo:** siempre dentro de `extraTools` de `<ChartPanel>` (o alineado al extremo derecho como botón de ícono `.tool-icon-btn`), usando internamente `.edu-pop-section`, `.edu-pop-sec-head`, `.edu-pop-formula` y `.edu-pop-list`.

---

## 5. Anatomía de las 9 Páginas Originales

| Página | Estructura de Layout | Gráficas y Componentes Clave |
| :--- | :--- | :--- |
| **Panorama** (`/`) | `.grid-asymmetric.grid-panorama` | Izq: `MetricSelector` + `ChoroplethMap` (3 niveles). Der: `RankingList` o `TerritoryFicha` (`.stat-ledger.cols-3` + 4 tabs + barras `.hbar-item` con `.bar-ref-line`). PDF ficha/ranking. |
| **Demografía** (`/demografia`) | `.grid-asymmetric.dem-grid` (`1.45fr 1fr`) | Izq: `PopulationPyramid` (`%` / `Abs`) + `.stat-ledger.cols-4`. Der: 2 `BulletChart` (Envejecimiento, Dependencia) + `DumbbellChart` (6 etapas vitales H vs M). |
| **Educación** (`/educacion`) | `.grid-2` arriba + `.edu-bottom-grid` (`1.55fr 1fr`) abajo | Arriba: `RadialBarChart` (3 anillos) + 3 `BulletChart`. Abajo: grid 2 col de `.hbar-item` (Nivel Educativo) + `DonutChart` (Situación Conyugal). |
| **Vivienda** (`/vivienda`) | `.viv-top-grid` (2 col) + panel ancho abajo | Arriba: columnas apiladas SVG (6 tipos de vivienda) + `WaffleChart` (10×10 ocupación). Abajo: `TreemapChart` (`Legible | Real` × `Paredes | Techo | Piso`). |
| **Servicios** (`/servicios`) | 3 filas (`.srv-row-top`, `.srv-row-bot`, ancho completo) | Fila 1: `ChoroplethMap` (5 servicios) + `.heatmap-table` sincronizada. Fila 2: `RadarChart` + `BulletChart` + columnas agrupadas (continuidad Agua vs Basura). Fila 3: `TreemapChart` (modalidades). |
| **Hogares y TIC** (`/hogares`) | `.grid-2` + `.hog-mid-grid` (`1fr 1.12fr`) + `.grid-3` | Fila 1: `HistogramChart` (tamaño hogar) + `DonutChart` (tipo hogar) + `.stacked-bar` (cuartos). Fila 2: `DumbbellChart` (15 ítems TIC/artefactos) sincronizado con `ChoroplethMap`. Fila 3: 3 paneles `.hbar-item` (Tenencia, Cocina, Agua beber). |
| **Análisis** (`/analisis`) | `.grid-asymmetric.grid-stretch` | Izq: dispersograma SVG con 4 cuadrantes, regresión MCO y `.scatter-presets` + `.stat-ledger.cols-4`. Der: barras divergentes vs nacional (o amplitud min→max estatal) + `.stat-ledger.cols-2`. |
| **Comparar** (`/comparar`) | `.stack` (sin `context-strip` global) | `.cmp-pickers` (`1fr auto 1fr` + botón swap) + `.grid-asymmetric`: Izq `DumbbellChart` / Pirámide superpuesta / `RadarChart`; Der tabla `.data-table` de 40 indicadores por dimensión + PDF. |
| **Datos** (`/datos`) | 1 `ChartPanel` ancho completo | `.datos-dim-bar` (7 tabs) + `.table-toolbar` (buscador + CSV/Excel) + `.data-table` ordenable con `.spark-cell` + `.table-pager` (25 filas/pág). |

---

## 6. Catálogo de Gráficas y Reglas de Proporción SVG

### Componentes en `SvgCharts.tsx` y `AdvancedCharts.tsx`
- **`DonutChart`**: `viewBox="0 0 150 150"`, composición parte-todo con KPI central.
- **`HistogramChart`**: `viewBox="0 0 520 210"`, distribuciones discretas ordinales (`highlightModal`).
- **`RadarChart`**: `viewBox="0 0 340 296"`, perfil multivariable vs referencia nacional/territorio B.
- **`WaffleChart`**: HTML/CSS 10×10 (100 celdas), proporciones intuitivas "X de cada 100".
- **`ChoroplethMap`**: `viewBox` dinámico por nivel GeoJSON (`admin1`/`admin2`/`admin3`), soporta `customColorFor`, `customLegend`, `missingNotice` y drilldown.
- **`DumbbellChart`** (`memo`): `svgW=580`, altura dinámica por filas (`26–30px/fila`), brechas A vs B con delta `±pp`.
- **`BulletChart`** (`memo`): HTML/CSS con zonas cualitativas + marca de referencia (termómetro de umbrales).
- **`RadialBarChart`** (`memo`): `viewBox="0 0 232 232"`, 3–4 tasas de cobertura concéntricas vs nacional.
- **`TreemapChart`** (`memo`): `viewBox="0 0 1040 205"`, categorías de alta cardinalidad (`readable` usa potencia `0.42` para evitar aplastar minorías).
- **`PopulationPyramid`** (`memo`): `viewBox="0 0 760 467"`, 18 grupos quinquenales, 3 etapas vitales y contorno punteado de referencia.

### Reglas Obligatorias de Tamaño y Legibilidad SVG
1. **Nunca dejar un SVG pequeño al 100% de un panel de ancho completo:** si un `<svg viewBox="0 0 640 220">` ocupa un contenedor de `1400px`, el texto se escala a `24px` gigantesco. Acotar siempre con `max-width` / `max-height` centrados o colocarlo en una rejilla de 2–3 columnas (`.grid-2`, `.grid-3`, `.grid-asymmetric`).
2. **Alineación en bordes:** nunca centrar (`textAnchor="middle"`) etiquetas en `x = padL` o `x = w - padR` porque se recortan; usar `start` en el borde izquierdo y `end` en el derecho.
3. **Colisión de etiquetas en gráficos de líneas/pendientes (Slopegraph):** cuando varias series comparten valores cercanos, aplicar resolución de colisiones verticales (`minGap >= 18px`) + formato compacto (`fmtCompact`) para cifras `>= 10.000`.
4. **Escala en mini-gráficos (`Small Multiples`):** usar escala ajustada a la variación del indicador (con margen mínimo) en vez de `0–100%` fijo para que las pendientes sean visibles, sobre fondo limpio `--paper-sheet` (no cajas grises `--paper-well`).

---

## 7. Contratos de Datos y Denominadores Exactos (`aggregator.ts`)

| Dominio | Indicador | Numerador | Denominador Exacto |
| :--- | :--- | :--- | :--- |
| **Territorio** | Pers. / Hogar | `total_personas` | `total_hogares` |
| **Demografía** | Edad, Sexo, Envejecimiento, Dependencia | `computeDemografia(sums)` | `total_personas` / `mujeres` / `0–14` / `15–64` |
| **Educación** | Alfabetismo 10+ / 15+ | `alfa10_si` / `alfa15_si` | `alfa10_si + alfa10_no` / `alfa15_si + alfa15_no` |
| | Título Universitario | `univ_si` | `univ_si + univ_no` |
| **Vivienda Física** | Ocupación y Tipología | `viv_ocupadas`, `viv_fam_*` | `total_viviendas` |
| **Servicios** | Agua, Elec., Excretas, Basura, Gas | `agua_abastecimiento__1+__2`, `servicio_electrico__1+__2`, `excretas__1+__2`, `basura_eliminacion__1+__2`, `gas_directo_si` | **`viv_servicios_base`** *(NUNCA `*_total` ni `total_viviendas`)* |
| **Hogares** | Tipo de hogar | `tipo_hogar__*` | `total_hogares` (`hogaresEstructura`) |
| | Baño / Cocina exclusivos | `__1` | `__1 + __2` |
| | Equipamiento / TIC / Vehículos | `tec_*__1`, `art_*__1`, `veh_*__1` | `total_hogares` (`hogaresEquipamiento`) |

### Reglas Multi-Censo (2001 · 2011 · 2024)
- **Activación:** toda funcionalidad histórica o intercensal depende de `useShowHistoricalCensuses()` (interruptor **Censos históricos** en el engranaje). Con el switch en `No`, no se muestran controles históricos ni se disparan peticiones a censos anteriores.
- **Manejo estricto de `N/D`:** si un denominador es `<= 0` (ej. `gas_directo_si + gas_directo_no === 0` en 2001, `art_microondas` en 2011, `opcion_estudio` en 2001/2011) o el territorio tiene `total_personas === 0` en ese censo (17 parroquias creadas después de 2001), retornar `null` y mostrar **`N/D`** — **nunca `0%`**.
- **Diccionario oficial:** las etiquetas de categorías provienen de [catalogo.json](file:///c:/Users/Windows%2011/Documents/pro-n/E/dashboard/src/services/data/catalogo.json) sincronizado con [diccionario.csv](file:///c:/Users/Windows%2011/Documents/pro-n/E/diccionario.csv).

---

## 8. Convenciones de React, Rendimiento y Checklist Pre-Entrega

### Reglas Obligatorias de React / TanStack Query
1. **Regla de Hooks:** llamar **todos** los hooks (`useGeoParams`, `useState`, `useCensusTable`, `useMultiCensusTable`, `useMemo`, `useEffect`) **antes** de cualquier `if (isLoading) return <PageLoading />` o `if (error) return <PageError />`.
2. **Carga progresiva no bloqueante:** nunca bloquear toda una página esperando 21 tablas simultáneas. Solicitar únicamente las tablas y años necesarios para la sub-vista activa, usando `useQueries` con `combine` y `retry: 1` para renderizar de inmediato los censos ya cacheados.
3. **Memoización:** envolver componentes SVG/listas pesadas en `React.memo` y agregaciones sobre 1.131 parroquias en `useMemo`.

### Checklist antes de dar por terminada cualquier nueva función
- [ ] ¿Se mantuvo 100% intacta la cabecera y menú de `AppShell`?
- [ ] ¿Se usaron los patrones del canon (`.context-strip` + `.inline-stats`, `.stat-ledger.no-bottom`, selectores subrayados, `.segmented`, `<ChartPanel>` con `description`/`headerRight`/`extraTools`/`info`) sin inventar cajas KPI genéricas?
- [ ] ¿Todos los denominadores coinciden con `aggregator.ts` (especialmente `viv_servicios_base`) y retornan `N/D` cuando son `0`?
- [ ] ¿Los gráficos SVG están acotados en tamaño, sin etiquetas recortadas ni superpuestas, y funcionan en modo claro y oscuro?
- [ ] ¿Las funciones históricas están condicionadas a `useShowHistoricalCensuses()` y cargan sin bloquear la UI?
- [ ] ¿Todos los hooks están antes de los `return` tempranos y `npm run typecheck` pasa con 0 errores?
