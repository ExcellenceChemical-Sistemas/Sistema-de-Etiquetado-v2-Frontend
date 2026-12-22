# Contexto — Módulo KPIs + Documentación ISO

> Versión condensada (2026-10-01): el historial sesión por sesión del diseño y la migración se
> borró a propósito — todo lo que describía ya está implementado y validado, así que ese
> relato ya no aporta nada y solo ocupaba contexto. Lo que queda abajo es el estado actual y lo
> genuinamente pendiente. Esta copia y la del frontend deben mantenerse iguales.

## Qué es

Empresa: Excellence Chemical S.A.C. Reemplaza la gestión manual en Google Drive de los
indicadores (KPIs) y la documentación del Sistema de Gestión de Calidad (ISO) por un módulo
propio dentro de este mismo sistema, con permisos reales por carpeta y descarga/impresión
controlada. Vive sobre el mismo backend/schema que el resto (`Carpeta`, `Archivo`,
`AccesoIndicador`, `AccesoISO`), no es un servicio aparte.

Estructura de carpetas por año (`KPIs-SGC/2026/...`): `INDICADORES` con 8 procesos (mensual,
trimestral o semestral según el proceso, cada período con subcarpetas RI = Reporte de Indicador
y DS = Data de Sustento) + `ISO-SGC-2026` (plana, PDF/Word/Excel/PowerPoint juntos, con una
subcarpeta `Obsoleto`). Los años siguientes se clonan con el mismo esquema.

## Modelo de permisos (implementado, backend + frontend)

Reemplazó niveles fijos (`LECTURA`/`ESCRITURA`) por **5 booleanos independientes** por recurso:
`puedeVer`, `puedeDescargar`, `puedeAdjuntar`, `puedeEditar`, `puedeEliminar`. Dos tablas
separadas a propósito (no un `AccesoDocumento` genérico): `AccesoIndicador` (por
`usuarioId` + `proceso`) y `AccesoISO` (por `usuarioId`, con un booleano extra
`gestionaObsoleto`). Se mantienen separadas porque ISO ya necesita columnas propias que
Indicadores no tiene y la spec es un catálogo cerrado — si aparece un tercer ámbito real se
generaliza recién ahí.

Rol `esAdminKpis` (booleano en `Usuario`): gestiona accesos de otros en KPIs/ISO exclusivamente
— **no da acceso propio al contenido**, igual que cualquier usuario necesita que le asignen sus
propios accesos. `esAdmin` general sí tiene bypass total de contenido y además puede gestionar
accesos.

Reglas duras (código, no solo UI — el backend las valida igual, nunca solo el frontend):
- Un PDF dentro de ISO **nunca** se puede eliminar salvo por `esAdmin`, aunque el usuario tenga
  `puedeEliminar=true` — son los documentos oficiales vigentes de calidad, a diferencia de
  Word/Excel que suelen ser borradores.
- Dentro de ISO, `puedeVer=true` alcanza para ver PDF; Word/Excel/PowerPoint exigen además
  `puedeEditar=true`.
- Ninguna acción de eliminar procede si `puedeVerArchivo()` da `false` para ese archivo (se
  chequea visibilidad antes que la regla dura de PDF y antes del flag `puedeEliminar`).
- Solo se suben documentos en carpetas que los guardan: en KPIs, RI y DS; en ISO, la raíz del año
  y Obsoleto (`carpetaAceptaDocumentos`, `estructura-anual.ts`; el frontend la espeja y ni muestra
  "Subir documento" en el año, INDICADORES, los procesos ni los períodos).
- `gestionaObsoleto` sigue siendo un único flag que acopla ver+editar la carpeta Obsoleto — no
  se desglosó en los 5 booleanos porque es de uso poco frecuente.
- **Pasar a Obsoleto** (2026-12-17): un documento de la raíz de `ISO-SGC-<año>` deja de estar vigente
  con `POST /archivos/:id/obsoleto` `{ motivo, detalle? }` (botón con ícono de archivo en la tabla). Se
  **mueve** el mismo `Archivo` a la carpeta Obsoleto de su año (mismo `storagePath`, `subidoPor` y
  `fechaSubida`) y guarda `obsoletoEn`, `motivoObsoleto` (`NUEVA_VERSION`, `ELIMINADO`, `FUSIONADO`,
  `CAMBIO_CODIGO`, `OTRO`; `OTRO` exige `detalle`) y `obsoletoPorId`/`obsoletoPorNombre` (copiado, sin FK).
  Lo puede hacer `esAdmin` o quien tiene `gestionaObsoleto` y ve el archivo — no pide `puedeEliminar`,
  porque no se borra nada. Solo desde la raíz de ISO (ni KPIs ni lo que ya está en Obsoleto); no hay
  vuelta atrás desde el sistema. Obsoleto se lista por `obsoletoEn` descendente, con columnas de
  motivo/quién/cuándo y búsqueda por nombre.
- **Registro de actividad** (2026-12-22): cada subir, abrir (visor del sistema), descargar, eliminar y pasar a
  Obsoleto (y marcar revisado o confirmar la lectura) de un documento queda en `RegistroActividadDocumento` (sin FK, nombre/ruta/usuario copiados; de solo
  agregar). Lo escribe `ArchivosController` recién cuando la acción salió bien (`ActividadDocumentosService`, nunca
  bloquea). `GET /archivos/:id/url?para=ver` es el visor de Word/Excel (= abrió); sin `para` es descarga. Se lee en
  `GET /documentos/actividad` (filtros desde/hasta en hora Perú, usuario, acción, texto; paginado en el servidor,
  hasta 5000 por pedido para el Excel) con `EsAdminKpisGuard`: lo ven `esAdmin` y `esAdminKpis`. Pantalla
  `/kpis/actividad` (botón "Registro de actividad" en `/kpis`). No registra lo que copia "Crear año".
- **Lista maestra** (2026-12-22): `GET /documentos/lista-maestra?anio=` (`ListaMaestraService`, mismo `EsAdminKpisGuard`;
  sin `anio`, el más nuevo) devuelve los años con raíz ISO, los documentos vigentes del año (archivos de la raíz
  `ISO-SGC-<año>`) y los de su Obsoleto con motivo/quién/cuándo. Solo nombre, tipo, fecha y quién subió: nunca
  `storagePath` ni el contenido. Pantalla `/kpis/lista-maestra` (botón "Lista maestra" en `/kpis`); el Excel trae
  la lista completa del año en dos hojas (Vigentes numerados y Obsoletos), sin los filtros de pantalla. No hay
  código ni versión por documento: van dentro del nombre del archivo.
- **Revisión anual** (2026-12-22): cada vigente de ISO se revisa una vez al año (ISO 9001 7.5.2). `Archivo` guarda
  `ultimaRevisionEn`/`ultimaRevisionPorId`/`ultimaRevisionPorNombre` (copiado, sin FK); la próxima revisión es 12 meses
  después de la última, o de `fechaSubida` si nunca se revisó, y queda "por vencer" 30 días antes
  (`revision-documentos.ts`, lógica pura con tests; no se guarda, se calcula). La lista maestra la muestra con su estado y
  `POST /documentos/lista-maestra/:archivoId/revisado` `{ observacion? }` (mismo `EsAdminKpisGuard`: es un dato de control,
  no editar contenido) la marca hoy y queda en el registro de actividad como `REVISADO`. Solo vigentes de la raíz ISO.
  `AvisoRevisionService` (lunes 8:10 hora Perú) manda una sola `Notificacion` `REVISION_DOCUMENTOS` + push con cuántos
  hay vencidos/por vencer del año más nuevo, a `esAdmin` y `esAdminKpis`; nada si no hay pendientes, y no repite en 6
  días. "Crear año" copia la última revisión con el documento.
- **Confirmación de lectura** (2026-12-22): cada vigente de ISO lo tiene que leer quien hoy lo ve por su acceso
  (`AccesoISO.puedeVer`, cuenta activa; Word/Excel/PowerPoint solo quien además tiene `puedeEditar`, igual que
  `puedeVerArchivo`). El admin general no cuenta salvo que tenga un `AccesoISO` propio. `ConfirmacionLectura` (una por
  persona y documento, usuario copiado sin FK, se borra con el archivo) la crea `POST /archivos/:id/leido` (acción `ver`;
  confirmar de nuevo deja la primera fecha) y queda en el registro de actividad como `LEIDO`.
  `GET /documentos/lecturas/pendientes` (solo sesión: los del usuario del token) devuelve lo que le falta leer del año
  más nuevo. En el frontend: aviso en `/kpis`, marca "Por leer" en la carpeta y botón "Confirmar lectura" en el visor
  (los .doc/.xls sin visor se confirman desde la fila). La lista maestra muestra "N de M" por documento (con quién
  falta y quién leyó cuándo) y el Excel suma una hoja "Lecturas". `AvisoLecturaService` (lunes 8:15 hora Perú) manda a
  cada persona con pendientes una `Notificacion` `LECTURA_PENDIENTE` + push; no repite en 6 días. "Crear año" copia
  las confirmaciones con el documento, y un `LEIDO` cuenta como trabajo para "Eliminar año".
- `esAdminKpis` tiene su propia vista reducida de usuarios (`GET /usuarios/lista-basica`: id,
  nombre, avatar) en vez del `GET /usuarios` completo, que expone permisos de otros módulos.

Estado: **implementado y validado end-to-end en ambos repos** (unit tests + prueba manual por
HTTP de las reglas de arriba). El sidebar oculta "KPIs/ISO" si el usuario no tiene `puedeVer` en
ningún proceso ni en ISO; dentro de una carpeta cada botón se muestra/oculta por su flag.

## Datos de producción a tener en cuenta

Hay un PDF fixture de prueba subido a la raíz de ISO-SGC-2026 (`fixture-visor-iso.pdf`) que
sirve para validar el visor de PDF de ISO con un usuario que solo tiene `puedeVer` (sin
`puedeDescargar`) — **no borrarlo** sin antes confirmar que no se necesita más, porque hoy es el
único archivo que cubre esa rama de prueba.

## Pendiente (genuino, no implementado)

1. ~~Visor de Word/Excel/PowerPoint~~ — **hecho** (2026-12-14): decidido que **se tienen que ver
   dentro del sistema**, no solo descargarse. Word: `VisorWord.vue` (`docx-preview`). Excel:
   `VisorExcel.vue` (ExcelJS; valores, formato básico y celdas combinadas, sin gráficos ni
   imágenes). PowerPoint (.pptx y .ppt): el backend lo convierte a PDF con LibreOffice la primera
   vez (`GET /archivos/:id/vista-pdf`, guardado en `vistas-pdf/`) y se muestra con el visor de
   PDF. Ver cualquiera de los tres exige lo mismo que
   descargarlo (`puedeDescargar`; en ISO además `puedeEditar`). `.doc`/`.xls` viejos no tienen
   visor: se descargan.
2. ~~Fase 2 del visor de PDF~~ — **hecha** (2026-12-04, frontend): `VisorPdf.vue` bloquea clic
   derecho, Ctrl/Cmd+P, Ctrl/Cmd+S y la impresión desde el menú del navegador (`print:hidden`)
   solo para quien tiene `puedeVer` sin `puedeDescargar` (quien puede descargar no se bloquea);
   la regla vive en `useBloqueoDocumento`. Desde 2026-12-14 el visor de PDF ya no usa una URL
   firmada: `GET /archivos/:id/contenido` (acción `abrir`, `puedeAbrirEnVisor`) manda los bytes
   con la sesión del usuario, y `GET /archivos/:id/url` exige `puedeDescargar` de verdad (sin la
   vieja excepción del PDF de ISO). Así quien solo tiene `puedeVer` no recibe ningún enlace que
   funcione sin sesión ni se pueda reenviar. Sigue siendo un disuasivo contra guardar: lo que
   llega al navegador se puede capturar (captura de pantalla, DevTools).
3. ~~Endpoint de clonado al crear un año nuevo~~ — **hecho** (2026-12-04):
   `POST /carpetas/anios` `{ anio, anioOrigen? }` (solo `esAdmin`; `anioOrigen` por defecto
   `anio - 1`), botón "Crear año" en `/kpis` para admin. Crea el árbol completo del año
   (definido una sola vez en `src/carpetas/estructura-anual.ts`, que ahora usa también el seed)
   y hace **copia física** en Storage de los archivos de la raíz de `ISO-SGC-<origen>` (los
   documentos vigentes), conservando nombre, tipo, `subidoPorId` y `fechaSubida`. **No** copia
   los RI/DS de KPIs (cada año arranca su medición vacía) ni el contenido de Obsoleto (queda
   como historial de su año). 409 si el año ya existe (aunque sea una sola raíz), 404 si no
   existe la raíz ISO de origen; si una copia falla a la mitad se deshace lo creado.
   Un año creado por error se deshace con `DELETE /carpetas/anios/:anio` (botón "Eliminar año" en `/kpis`, solo
   `esAdmin`): solo el año más nuevo, nunca el único, y solo si nadie trabajó en él (ningún archivo en sus
   indicadores ni en Obsoleto, y ningún `SUBIDO`/`PASADO_A_OBSOLETO`/`REVISADO`/`LEIDO` en el registro de actividad).
   Borra las raíces (cascada) y después, de mejor esfuerzo, las copias en Storage que ninguna otra fila use.
   `/kpis` muestra un bloque por año (el más nuevo arriba) con Indicadores e ISO lado a lado.
4. ~~Naming de las subcarpetas trimestrales/semestrales~~ — **hecho** (2026-12-14): mismo formato
   que los meses, `1.TRIMESTRE (ENE-MAR)` … `4.TRIMESTRE (OCT-DIC)` y `1.SEMESTRE (ENE-JUN)` /
   `2.SEMESTRE (JUL-DIC)` (`estructura-anual.ts`). Las carpetas de 2026 se renombraron con la
   migración `20261214130000_nombres_periodos_kpis`.

**Quién da los accesos:** Alice (rol `esAdminKpis`) asigna ver/subir/editar de los indicadores
de cada proceso y de ISO.

Ninguno de los pendientes bloquea el uso normal del módulo (permisos, subir/ver/descargar/eliminar ya
funcionan) — son mejoras o decisiones de producto todavía abiertas.
