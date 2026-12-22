# Referencia técnica — Frontend

> Detalle de estructura, arquitectura, permisos y convenciones. Para una visión general, ver el [README](../README.md).

Aplicación web (panel administrativo) construida con **Nuxt 4** para Excellence Chemical S.A.C. (el nombre de carpeta sigue diciendo "Etiquetado" por motivos históricos; el sistema ya cubre más que eso). Cubre estos módulos:

1. **Etiquetado** — fabricantes, productos (con ficha de seguridad y clasificación GHS), lotes (con carga de COA), plantillas, usuarios/permisos, impresión de etiquetas e historial de etiquetas generadas.
2. **KPIs / Documentación ISO** — árbol de carpetas y documentos por año con control de acceso granular, visores propios (PDF, Word, Excel y PowerPoint), paso a Obsoleto, lista maestra con revisión anual, confirmación de lectura y registro de actividad.
3. **Pedidos / tiempo de entrega** — reemplaza el registro manual en Excel del lead time de pedidos: pedidos con sus etapas (recibido → en preparación → preparado → salió → entregado), clientes e indicadores de tiempos (`/pedidos`, `/clientes`, `/pedidos/indicadores`).
4. **Cotizaciones** — seguimiento del proceso de Joel (requerimiento → cotización enviada → aprobación → aviso a almacén), con las mismas protecciones anti-manipulación de fechas que el backend aplica (`/cotizaciones`, `/cotizaciones/indicadores`).
5. **Mensajería / notificaciones** — bandeja interna de notificaciones y opt-in a Web Push (`/mensajeria`).
6. **Ausencias** — registro admin de vacaciones/licencias por usuario, usado por las alertas de integridad de Cotizaciones (`/ausencias`).

Es el cliente de la API NestJS que vive en el repo hermano `../backend`.

El código y el lenguaje del dominio están en español — los identificadores, comentarios, toasts y mensajes de error nuevos se escriben igual.

## Stack

- **Nuxt 4.5** (Vue 3.5, TypeScript 5.9) en modo **SPA** (`ssr: false`)
- **Supabase JS 2.112** para sesión/autenticación (login, recuperación de contraseña) — el backend valida el mismo JWT
- **Axios 1.19** (`useApi`) como cliente HTTP, con interceptor que agrega el token de Supabase a cada request
- **shadcn-nuxt 2.8** (componentes en `app/components/ui/`, sobre **Reka UI 2.10**) + **Tailwind CSS 4.3** (`@tailwindcss/vite`)
- **Zod 3.25** + **vee-validate 4.15** (`@vee-validate/zod`) — configurado para validar recién al enviar, no en cada blur
- **@tanstack/vue-query 5.101** para los módulos CRUD del etiquetado
- **pdfjs-dist 6.3** (visor de PDF propio, también para PowerPoint convertido por el backend), **docx-preview 0.4** (visor de Word) y **ExcelJS** (visor de Excel y exportaciones)
- **ExcelJS 4.4** para las exportaciones (`useCsvExport.ts` / `useXlsxExport`)
- `@lucide/vue` / `lucide-vue-next` para íconos, `vue-sonner` para toasts, `@vueuse/core` como utilidades composable
- Pinia está instalado pero **sin usar**: el estado compartido son `ref` a nivel de módulo (ver "Arquitectura")

## Estructura del proyecto

```
app/
├── app.vue
├── assets/css/tailwind.css
├── components/
│   ├── AppSidebar.vue / NavUser.vue / ModeToggle.vue
│   ├── ComboboxBuscador.vue / Searchcombobox.vue / LoteCombobox.vue
│   ├── admin/           # Crearusuario.vue, Editarpermisos.vue, Permisosgrid.vue,
│   │                    # Accesoskpisiso.vue (grid de accesos KPIs/ISO),
│   │                    # Historialusuarios.vue (auditoría de cambios sobre cuentas)
│   ├── documentos/      # VisorWord.vue (docx-preview), VisorExcel.vue (ExcelJS)
│   ├── kpis/            # diálogos de KPIs/ISO: NuevoAnio, EliminarAnio, PasarObsoleto,
│   │                    # MarcarRevisado, Lecturas
│   ├── fabricantes/     # FabricanteForm.vue, FabricantesFiltroBar.vue
│   ├── lotes/           # LoteForm.vue, Lotesfiltrobar.vue, Vencimientobadge.vue
│   ├── mi-cuenta/       # AvatarUploader.vue, CambiarPassword.vue, DosPasos.vue
│   ├── pdf/             # VisorPdf.vue (pdfjs-dist)
│   ├── productos/       # ProductoForm.vue, ProductosFiltroBar.vue, NfpaBadge.vue
│   └── ui/              # librería shadcn-nuxt (Reka UI) + ProgressBar.vue, Spinner.vue
├── composables/
│   ├── useApi.ts / useAuth.ts / useUsuarioActual.ts / usePermiso.ts / useAvatar.ts
│   ├── useAccesoKpisIso.ts      # resuelve los 5 flags por carpeta (KPIs/ISO)
│   ├── useCarpetas.ts           # useCarpetas() + useArchivos()
│   ├── usePdfViewer.ts / useBloqueoDocumento.ts
│   ├── useFabricantes.ts / useFabricantesListado.ts
│   ├── useLotes.ts / useloteslistado.ts
│   ├── useProductos.ts / useProductosListado.ts
│   └── usePlantillas.ts / useEtiquetas.ts / useCsvExport.ts
├── layouts/
│   ├── default.vue      # shell con sidebar, para páginas autenticadas
│   └── auth.vue         # páginas públicas (login, recuperar contraseña)
├── lib/utils.ts
├── middleware/
│   ├── auth.global.ts       # sesión / rutas públicas
│   └── permisos.global.ts   # aplica utils/rutasPermisos.ts al navegar
├── pages/
│   ├── index.vue / login.vue / mi-cuenta.vue / verificar-mfa.vue
│   ├── generar-etiqueta.vue / historial/index.vue · historial/indicadores.vue   # historial: etiquetas generadas, filtros y enlace al QR; indicadores: insumos más etiquetados por mes/año y uso del QR
│   ├── pedidos/index.vue · pedidos/indicadores.vue · clientes/index.vue
│   ├── cotizaciones/index.vue · cotizaciones/indicadores.vue
│   ├── mensajeria/index.vue                   # bandeja de notificaciones + opt-in a Web Push
│   ├── ausencias/index.vue                    # registro admin de vacaciones/licencias
│   ├── e/[token].vue                          # página pública del QR (sin login)
│   ├── p/[token].vue                          # página pública de seguimiento de un pedido (sin login)
│   ├── fabricantes/index.vue · productos/index.vue · lotes/index.vue
│   ├── kpis/index.vue                       # un bloque por año + aviso de documentos por leer
│   ├── kpis/[id]/index.vue                  # contenido de una carpeta
│   ├── kpis/[id]/documento/[archivoId].vue  # visor de un documento (+ "Confirmar lectura")
│   ├── kpis/actividad.vue                   # registro de actividad (esAdmin / esAdminKpis)
│   ├── kpis/lista-maestra.vue               # lista maestra, revisión anual y lecturas (esAdmin / esAdminKpis)
│   ├── olvide-password.vue / restablecer-password.vue
│   ├── privacidad.vue / seguridad.vue / cookies.vue   # páginas legales públicas
│   └── usuarios/index.vue, usuarios/[id].vue
├── plugins/               # vee-validate.ts, vue-query.ts, refrescar-permisos.client.ts
├── schemas/               # etiqueta, fabricante, lote, producto (Zod)
├── types/                 # fabricante, lote, plantilla, producto
└── utils/                 # supabase.client.ts, permisos.ts, rutasPermisos.ts, fechavencimiento.ts, fechaHora.ts, ...

vitest.config.ts            # tests de lógica pura (*.spec.ts junto al código)
.github/workflows/ci.yml    # typecheck + test + build en cada push
```

## Arquitectura

**SPA, no SSR.** `ssr: false` en `nuxt.config.ts`; los dos middlewares globales abren con `if (import.meta.server) return` y las APIs del navegador se pueden usar directo.

**El estado compartido son `ref` a nivel de módulo.** `useAuth` (`session`) y `useUsuarioActual` (`usuarioActual`, `cargado`, `cargando`) declaran sus refs *fuera* de la función del composable, así que todos los que los llaman comparten una sola instancia. `useApi` y `useSupabaseClient` son singletons perezosos por lo mismo. No hay store de Pinia.

**Dos convenciones de fetching conviven.** Los módulos CRUD del etiquetado usan TanStack Query (un composable por entidad, query keys planas, `invalidateQueries` al mutar; 30s de `staleTime`, `retry: 1`). El módulo KPIs/ISO (`useCarpetas`, `useArchivos`) son funciones que devuelven promesas, disparadas desde `onMounted`/`watch` en la página, sin caché.

**Listados** (`use*Listado.ts`) son estado de vista puramente cliente sobre un array ya traído: búsqueda + filtros + paginación (`PAGE_SIZE = 10`), todo en memoria — no hay paginación de servidor.

**La generación de etiquetas es asíncrona.** `useGenerarEtiqueta` hace `POST /etiquetas/generar`, recibe un `trabajoId` en estado `PENDIENTE` y hace polling de `GET /etiquetas/trabajos/:id` cada 1.5s hasta 30s, hasta que el agente de impresión local reporta `IMPRESO` o `ERROR`.

## Autenticación

- `useAuth` centraliza la sesión de Supabase (login, logout, reset/actualización de contraseña).
- `middleware/auth.global.ts` redirige a `/login` si no hay sesión, salvo en las rutas públicas (`/login`, `/olvide-password`, `/restablecer-password`), y de `/login` a `/` si ya hay sesión.
- Cada request adjunta el `access_token` como `Bearer`.
- `useUsuarioActual.reset()` **está cableado** al ciclo de vida de la sesión: se llama al hacer login, al hacer logout y desde `onAuthStateChange` cuando cambia el `user.id` (cubre expiración de token o `signOut` desde otra pestaña). Usa un contador de época para descartar respuestas de `/usuarios/me` que llegan tarde, después de un reset — sin eso, los permisos del usuario anterior sobrevivían a un cambio de usuario.
- **Cuenta desactivada.** Si un admin desactiva la cuenta, el backend responde 403 con `code: 'CUENTA_DESACTIVADA'` en cualquier endpoint. El interceptor de respuesta de `useApi` lo detecta, avisa, cierra la sesión y manda a `/login` (una sola vez aunque fallen varios requests a la vez). Un 403 común, por falta de permiso, **no** cierra la sesión.
- **Permisos en vivo.** `plugins/refrescar-permisos.client.ts` vuelve a pedir `/usuarios/me` cuando la pestaña recupera el foco (con un mínimo de 30 s entre pedidos) y cada 5 minutos (`useUsuarioActual().refrescar()`). Si algo cambió avisa "Tus permisos fueron actualizados", y si la persona estaba en una pantalla a la que ya no puede entrar la manda a Inicio. Un error de red no desloguea ni vacía la UI.

## Permisos — dos sistemas en paralelo

No hay que confundirlos: son modelos distintos, con endpoints distintos.

### 1. Permisos CRUD (`Permiso`)

`app/utils/permisos.ts` es la fuente de verdad: `RECURSOS` (`LOTES`, `PRODUCTOS`, `FABRICANTES`, `PLANTILLAS`, `USUARIOS`, `ETIQUETAS`, `PEDIDOS`, `COTIZACIONES`, `CLIENTES`) × cuatro booleanos (`puedeVer` / `puedeCrear` / `puedeEditar` / `puedeEliminar`). Este archivo tiene que espejar el enum `Recurso` del backend (`usuarios.dto.ts`). No hay recurso `COA`: subir el COA es `LOTES.puedeEditar`. `PEDIDOS`, `COTIZACIONES` y `CLIENTES` antes compartían todos el recurso `PEDIDOS` pero se separaron: en la práctica cada uno tiene un responsable distinto (despacho, cotización, el combo de clientes de ambos formularios).

`usePermiso('RECURSO')` devuelve un objeto reactivo con el bypass de `esAdmin` ya incorporado.

**Habilitar una ruta nueva toca tres lugares:**

1. la tabla `RUTA_PERMISO` en `utils/rutasPermisos.ts` (prefijo de ruta → recurso + nivel; lo que no está listado es libre). La comparten el middleware y el refresco de permisos en vivo, a través de `rutaPermitida()`,
2. el flag `visible:` del ítem de navegación en `components/AppSidebar.vue`,
3. `usePermiso` dentro de la página, para los botones de acción.

**Permisos que dependen de otros.** Algunas pantallas llenan sus selectores con la lista de otro recurso, así que necesitan además su "Ver": Generar etiqueta necesita `PLANTILLAS` y `LOTES`; el formulario de lote necesita `PRODUCTOS` y `FABRICANTES`. `Permisosgrid.vue` los tilda solos (tabla `DEPENDENCIAS`; se pueden destildar a mano) y cada pantalla muestra un mensaje "No tenés permiso para ver…" ante un 403 en vez de un selector vacío. Una dependencia nueva es una fila más en esa tabla.

**Consultas sin permiso.** `useProductos`, `useLotes` y `useFabricantesQuery` aceptan `{ enabled }`; la portada lo ata al `puedeVer` de cada recurso para no disparar requests que devolverían 403. Las tarjetas de la portada y las filas de `mi-cuenta` también respetan los permisos.

### 2. Accesos de KPIs / ISO

`useAccesoKpisIso()` resuelve, por carpeta, **5 flags independientes** (`puedeVer`, `puedeDescargar`, `puedeAdjuntar`, `puedeEditar`, `puedeEliminar`) a partir de `usuarioActual.accesosIndicador` (uno por `ProcesoIndicador`) y `usuarioActual.accesoIso`. Todo el composable se deriva de `accesosDeCarpeta(carpeta, cadena)`.

Reglas que espejan al backend (`AccesoDocumentosService`):

- **`esAdmin` tiene bypass total** sobre el contenido.
- **Nodos de KPIs sin `proceso`** (raíz, año, `INDICADORES`) se muestran solo como camino: `puedeVer` si el usuario ve *algún* proceso, nada más.
- **Rama `Obsoleto` de ISO** — `gestionaObsoleto` es todo o nada: da acceso total sobre esa rama, o ninguno. La detección mira **toda la cadena de ancestros** (`cadena.some(c => c.tipo === 'OBSOLETO')`), no solo la carpeta actual, porque una subcarpeta anidada dentro de Obsoleto sigue siendo Obsoleto aunque su propio `tipo` sea `null`.
- **Visibilidad por tipo en ISO** — `puedeVer` alcanza para el PDF (documento oficial aprobado); Word/Excel/PowerPoint piden además `puedeEditar` (son borrador de trabajo). La regla **no** se aplica en KPIs, donde los RI son Word y los DS son Excel.
- **Regla dura de PDFs de ISO** — nadie borra un PDF dentro de ISO, ni con `puedeEliminar=true`, salvo `esAdmin`. Es documentación de auditoría.
- **`esPdfIso(archivo, carpeta)`** (`modulo === 'ISO' && tipo === 'PDF'`) gobierna las dos excepciones opuestas del PDF de ISO: le da paso libre a la signed URL — que alimenta el visor propio, no una descarga — y a la vez le prohíbe el borrado. El `modulo` sale de la **carpeta contenedora**, no del archivo (`Archivo` no lo trae), igual que el backend con `archivo.carpeta.modulo`. Ojo: `tipo === 'PDF'` a secas no alcanza; un PDF dentro de una carpeta KPIS no está exento, y usar la condición corta hacía que el frontend ofreciera un botón que terminaba en 403.

La cadena de ancestros que reciben estos helpers es la ruta del breadcrumb tal cual la devuelve `GET /carpetas/:id/ruta` (ya incluye a la propia carpeta).

### Rol `esAdminKpis`

Gestiona los accesos de KPIs/ISO de otros usuarios sin ser admin general. `middleware/permisos.global.ts` lo deja entrar a `/usuarios` aunque no tenga el permiso `USUARIOS` (`RUTAS_ADMIN_KPIS`), y `AppSidebar.vue` le muestra ese ítem. **No implica acceso propio al contenido**: para ver algo dentro de KPIs/ISO necesita que le asignen sus propios accesos, igual que a cualquiera.

### Panel de administración

`pages/usuarios/index.vue` lista usuarios y abre el diálogo `components/admin/Editarpermisos.vue`, que combina `Permisosgrid.vue` (los 4 booleanos × recurso) y `Accesoskpisiso.vue` (los 5 booleanos × proceso + ISO + `gestionaObsoleto`), y hace el `PATCH`. Un admin general puede además **desactivar/reactivar** una cuenta (sin confirmación, es reversible; la persona pierde el acceso pero conserva su historial) o **eliminarla** (con confirmación; el backend responde 409 si tiene etiquetas, pedidos o archivos, y entonces conviene desactivarla). La lista marca las cuentas desactivadas con "Desactivado el … por …", y el botón **Historial** abre `Historialusuarios.vue`: quién desactivó, reactivó, eliminó o cambió los permisos de quién (`GET /usuarios/auditoria`).

El diálogo trae los accesos de KPIs/ISO con `GET /usuarios/:id/accesos-kpis-iso` cuando se abre, y **no habilita el botón de guardar hasta que esa respuesta llegó**: guardar con el estado en blanco borraría los accesos del usuario, porque el backend hace `deleteMany` + `createMany`. Si el fetch falla, se muestra una tarjeta de aviso y el guardado queda bloqueado.

El grid se indexa **por `proceso`, nunca por el `id` de la fila** de Prisma: esos ids cambian en cada guardado.

## Fichas de seguridad y pictogramas GHS

- En el formulario de producto, al elegir la **ficha de seguridad (PDF)** se llama a `POST /productos/analizar-ficha` (`useAnalizarFicha`) y se rellenan pictogramas, palabra de advertencia y frases H/P como **propuesta** (aviso ámbar "revísalos"). Mientras se analiza se muestra una barra de progreso (`ProgressBar.vue`, progreso "a trompicones" que se acerca asintóticamente al 92% y salta a 100% recién cuando responde el backend — no hay forma de saber de antemano cuánto va a tardar, sobre todo si cae al OCR). Si la ficha dice que el producto no es peligroso se avisa. El backend intenta primero leer el texto del PDF y, si es un escaneo sin texto, cae a OCR — en ese caso la respuesta trae `origen: 'ocr'` y se muestra un aviso extra pidiendo revisar la clasificación con más cuidado, porque el OCR es menos confiable que el texto real. Solo si ni el texto ni el OCR encuentran nada legible, los pictogramas se marcan a mano.
- Los 9 pictogramas oficiales de la ONU están en `public/ghs/GHS01.png`–`GHS09.png`; `utils/ghs.ts` tiene sus nombres y descripciones y `components/etiquetas/PictogramaGhs.vue` los dibuja.
- Se ven en la **página pública del QR** (`pages/e/[token].vue`), no en la etiqueta impresa.
- En `/productos`, la columna **GHS** marca "N pictogramas" (verde) o "Incompleto" (ámbar, `utils/ghs.ts` → `estadoGhs()`) cuando el producto tiene frases H o palabra de advertencia pero ningún pictograma marcado; un aviso arriba de la tabla cuenta cuántos productos están así. El mismo aviso aparece dentro del formulario al editar ese producto.

## Historial y lotes

- `/historial` lista las etiquetas generadas (búsqueda, filtro por estado, paginación, abrir/copiar el enlace del QR, una columna **Escaneos** con el contador y la fecha del último, y una columna **COA / FDS** con tres contadores — veces vista y descargada el COA, veces vista la ficha de seguridad — tomados de `coaVistas`/`coaDescargas`/`fdsVistas` del historial). Requiere `ETIQUETAS:puedeVer`.
- En `/lotes` el botón de eliminar borra el lote con su historial, salvo que tenga un QR vigente (menos de 2 años): en ese caso el backend responde 409 y se muestra su mensaje.

## Alertas de impresión y vista previa

- `components/etiquetas/AlertasImpresion.vue`, montado en `layouts/default.vue`, consulta cada 15s `GET /etiquetas/agente/estado` (`useEstadoImpresion`) y muestra un banner + toast cuando el agente de impresión no responde, la impresora tiene un problema (papel, tinta, tapa abierta...) o hay etiquetas esperando demasiado. Solo lo ven quienes tienen `ETIQUETAS:puedeVer` o `puedeCrear`.
- En `/generar-etiqueta`, el botón **Vista previa** (`useVistaPrevia`) pide al agente que dibuje la etiqueta con los datos del formulario, sin imprimirla ni crear ningún trabajo; se muestra en un diálogo con scroll.
- `/historial/indicadores` (requiere `ETIQUETAS:puedeVer`, enlazada desde `/historial`) centraliza el uso de las etiquetas: 4 tarjetas con los totales (escaneos, COA vistos/descargados, FDS vistas), el donut `DonutProductosEscaneados.vue` de productos más escaneados, **dos tablas separadas** — "COA — vistas y descargas por producto" y "Ficha de seguridad (FDS) — vistas por producto" — que muestran explícitamente de qué producto es cada estadística (no solo el total), y al final una tabla de detalle completo con las 4 métricas juntas. `utils/estadisticas.ts` agrega `useHistorialEtiquetas()` en `agruparEstadisticasPorProducto()` (solo productos con actividad) y `totalesEstadisticas()`; el donut reutiliza `utils/escaneos.ts` → `agruparEscaneosPorProducto()`.
  Las tres tablas usan `ScrollArea`/`ScrollBar` de shadcn (no `overflow-y-auto` nativo) con una altura fija (`h-72` / `h-[28rem]`) que solo se aplica cuando hay más filas de las que entran (umbral en `UMBRAL_SCROLL`/`UMBRAL_SCROLL_DETALLE`) — con pocos productos el `ScrollArea` no fuerza altura y se ve compacto, sin scroll ni hueco vacío. `historial/indicadores.vue` tiene un `<style scoped>` con `:deep([data-slot="table-container"])`: el `<Table>` de shadcn envuelve la tabla en su propio div `overflow-auto` (`Table.vue`), que dentro de un `ScrollArea` crea un segundo contenedor con scroll propio y rompe el `sticky` del `thead` (se pega a ese div, no al viewport real) — sin ese override el encabezado de la tabla desaparece al scrollear en vez de quedar fijo arriba. Solo se anula el overflow **vertical** (`overflow-y: visible`); el horizontal se deja en `auto` a propósito, porque la tabla de "Detalle completo" tiene 5 columnas y en celulares (~375px) no entra entera — probado con un iframe de 390px de ancho (Chrome no deja redimensionar la ventana real en este entorno), confirmando que esa tabla scrollea de lado sin desbordar la página.

## Color de fondo

- `SelectorPaleta.vue` (ícono de paleta en el header, junto al `SidebarTrigger`) deja elegir entre 6 paletas de fondo oscuro (Noche, Ciruela, Abismo, Bosque, Carbón —la de hoy, por defecto—, Vino). `composables/useTemaColor.ts` guarda la elegida en `localStorage` y la aplica como `data-paleta` en `<html>`; los colores están en `assets/css/tailwind.css` bajo `.dark[data-paleta="..."]`.
- Ninguna paleta toca `--destructive`: el rojo de peligro/eliminar se ve igual sin importar cuál esté elegida — importante en un sistema con etiquetas de riesgo químico.
- No hay traducción de idioma todavía (el sistema sigue en español); si se agrega, debería vivir al lado de este selector.

## Visores de documentos

- **PDF** — `composables/usePdfViewer.ts` + `components/pdf/VisorPdf.vue`, con `pdfjs-dist` y el worker importado como URL de Vite (`pdfjs-dist/build/pdf.worker.min.mjs?url`). Cancela el `renderTask` en vuelo antes de cada re-render y se traga `RenderingCancelledException`.
  Los PDF de KPIs/ISO llegan como bytes (`GET /archivos/:id/contenido`, `obtenerContenidoPdf`), no como URL firmada: quien solo puede ver nunca recibe un enlace que funcione sin sesión.
- **Word** — `components/documentos/VisorWord.vue` con `docx-preview`.
- **Excel** — `components/documentos/VisorExcel.vue` con ExcelJS (carga diferida); la conversión hoja → tabla está en `utils/hojaExcel.ts`, con tests.
- **PowerPoint** — el backend lo convierte a PDF (`GET /archivos/:id/vista-pdf`) y se muestra con `VisorPdf.vue`.
- Qué visor corresponde lo decide `utils/visorDocumento.ts` (tipo + extensión). Los `.doc`/`.xls` viejos no tienen visor: se descargan.
- **`useBloqueoDocumento`** — bloquea `Ctrl/Cmd+P`, `Ctrl/Cmd+S` y el menú contextual solo a quien puede ver pero no descargar. Es un **disuasivo, no una protección**: una captura de pantalla o DevTools siguen disponibles.

## Manejo de errores de acceso

Las páginas de KPIs distinguen un **403** del resto de los errores: un 403 activa la tarjeta "Sin acceso" (y limpia el estado derivado), mientras que un error de red o un 500 dejan el mensaje genérico. Aplica tanto a `kpis/[id]/index.vue` como al visor `kpis/[id]/documento/[archivoId].vue`.

El chequeo de permisos en el frontend **solo oculta botones**; el backend valida lo mismo. El manejo del 403 se mantiene como red de seguridad aunque el botón ya no se muestre.

## Formularios

`app/schemas/*.schema.ts` (Zod) + vee-validate vía `@vee-validate/zod`. `plugins/vee-validate.ts` desactiva a propósito la validación en blur/change/input/model: los campos validan al hacer `handleSubmit` y recién ahí revalidan al cambiar. No re-activarlo por formulario.

## Variables de entorno

`.env` en la raíz (git-ignored), mapeado por `runtimeConfig.public` en `nuxt.config.ts`:

```env
NUXT_PUBLIC_API_BASE=http://localhost:3000/api   # incluye el prefijo /api del backend
NUXT_PUBLIC_SUPABASE_URL=
NUXT_PUBLIC_SUPABASE_ANON_KEY=
```

`apiBase` ya termina en `/api`, así que las llamadas en los composables se escriben sin él (`api.get('/productos')`). La config se lee solo por `useRuntimeConfig().public`.

## Instalación y ejecución

```bash
# instalar dependencias (postinstall corre "nuxt prepare")
npm install

# desarrollo — puerto 3001 fijo
npm run dev

# verificación de tipos (vue-tsc)
npm run typecheck

# tests (vitest)
npm test

# build de producción
npm run build

# previsualizar el build — también en el puerto 3001
npm run preview
```

El backend tiene que estar corriendo para que funcione cualquier cosa más allá de `/login`.

**No hay linter** (no hay eslint). La verificación es `npm run typecheck` (0 errores), `npm test` y `npm run build`, y **GitHub Actions** (`.github/workflows/ci.yml`) corre las tres en cada push y pull request.

## Tests

`npm test` corre **vitest** sobre `app/**/*.spec.ts`. Solo cubre lógica pura (utils y composables); no arranca Nuxt ni prueba componentes. Lo que un composable toma de los auto-imports de Nuxt (`useRuntimeConfig`, `useAuth`, `navigateTo`...) se reemplaza en el test con `vi.stubGlobal` (ver `composables/useApi.spec.ts`).

- `utils/rutasPermisos.spec.ts` — qué rutas puede ver cada usuario (nivel exacto, subrutas, admin, Admin de KPIs).
- `composables/useUsuarioActual.spec.ts` — `refrescar()`: detecta cambios, ignora errores de red, descarta respuestas que llegan después de un logout.
- `composables/useApi.spec.ts` — el interceptor: una cuenta desactivada cierra la sesión (una sola vez), un 403 común no.

## Convenciones de UI

- shadcn-nuxt (estilo new-york, base neutral, variables CSS) genera dentro de `app/components/ui/`; la config está en `components.json`. Nuxt auto-importa componentes, así que las primitivas de `ui/` se usan sin import explícito, mientras que los componentes de feature y los composables se importan con `~/` o `@/`.
- Los íconos vienen de **los dos** paquetes, `@lucide/vue` y `lucide-vue-next`, según el archivo — mirar los vecinos antes de agregar un import.
- Toasts con `vue-sonner`. `write-sonner.ps1` en la raíz es un script de un solo uso que reescribe `app/components/ui/sonner/Sonner.vue` (fija el set de íconos a `@lucide/vue-next`) — hay que volver a correrlo si una regeneración de shadcn pisa ese archivo.
- Layouts: `default.vue` (shell con sidebar, implícito) y `auth.vue`, elegido con `definePageMeta({ layout: 'auth' })` en las tres páginas públicas.
- `cn()` de `lib/utils.ts` para el merge de clases.
- **Scroll dentro de un contenedor con altura variable** (un diálogo que tiene que "abrazar" contenido corto y recién limitar su alto si crece, como los de `productos/index.vue` y `generar-etiqueta.vue`): usar `overflow-y-auto` nativo + la clase `.scroll-tema` (definida en `tailwind.css`), **no** el `ScrollArea` de shadcn. El viewport interno de `ScrollArea` es `height:100%`, y eso no se resuelve contra un ancestro con `max-height` (ni con `flex-1` ni con `grid`+`1fr` — ninguno le da una altura "definida" de la que partir ese 100%), así que el contenido se desborda sin recortar en vez de scrollear. `.scroll-tema` logra el mismo look (barra fina, color `--border`) sin ese problema, porque el scroll nativo no necesita que el contenedor tenga una altura fija.
  Cuando el contenedor **sí** tiene una altura fija de antemano (como el `h-72`/`h-[28rem]` de las tarjetas y tablas en `historial/indicadores.vue`), `ScrollArea` funciona bien — ahí además hace falta `min-h-0` en el propio `ScrollArea` si es hijo de un `flex`/`grid` (por el mínimo implícito `min-height: auto` que por defecto le impide achicarse más que su contenido).

## Notas

- El frontend corre fijo en el puerto **3001**; el backend habilita CORS para `http://localhost:3000` y `http://localhost:3001`.
- **La forma de las respuestas es inconsistente**: la mayoría de los endpoints devuelven el payload directo (`const { data } = await api.get<Producto[]>(...)`), pero `/usuarios/me` viene envuelto — `useUsuarioActual` lee `data.data`. Conviene verificar en el backend antes de asumir.
- La vista "Mi cuenta" (`pages/mi-cuenta.vue`, composable `useAvatar`) permite subir/cambiar la foto de perfil. La imagen se envía al backend (`POST /usuarios/me/avatar`); **no se sube directo a Supabase Storage** (el bucket no permite escritura desde el navegador).
- Mi cuenta también permite **cambiar la contraseña** (`components/mi-cuenta/CambiarPassword.vue`, `useAuth().cambiarPassword`): pide la contraseña actual y la vuelve a comprobar contra Supabase antes de cambiarla, y al terminar cierra las sesiones de los demás dispositivos (`signOut({ scope: 'others' })`; la actual sigue abierta). La regla de la contraseña nueva vive en `utils/password.ts` (mínimo 10 caracteres, con letras y números, distinta de la actual) y la comparten la pantalla de recuperación (`/restablecer-password`) y el formulario de crear usuario; el backend la repite en `passwordNuevaSchema`. Es una validación de cara al usuario: el mínimo que Supabase realmente exige se configura en su panel.
- **Verificación en dos pasos (TOTP).** Mi cuenta tiene una tarjeta para activarla con una app autenticadora (QR + primer código; `components/mi-cuenta/DosPasos.vue`, composable `useMfa`) y para desactivarla. Con el factor activo, iniciar sesión lleva a `/verificar-mfa` a pedir el código (el middleware `auth.global.ts` lo fuerza, pero quien realmente lo exige es el backend: responde 403 `MFA_REQUERIDO` a una sesión de solo contraseña, y el interceptor de `useApi` lleva a esa pantalla). Si el backend tiene `EXIGIR_MFA_ADMIN=true`, un administrador sin factor recibe `MFA_ENROLAR` y se lo lleva a Mi cuenta. Requiere que el TOTP esté habilitado en Supabase (Authentication → Multi-Factor).
- Los botones de COA en `LoteForm.vue` se gatean con el recurso `LOTES` (no hay recurso `COA`).
- `contexto-fase3-kpis-iso.md` en la raíz es la fuente de verdad del módulo KPIs/ISO: reglas, motivos y lo que queda pendiente. Se mantiene igual en los dos repos.
