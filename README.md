<div align="center">

<img src="docs/img/logo.png" alt="Excellence Chemical" width="320" />

# Sistema de Gestión Excellence Chemical — Frontend

**Aplicación web del sistema de gestión de Excellence Chemical S.A.C.:** etiquetado de insumos, documentación ISO
y KPIs, pedidos, cotizaciones y administración de usuarios, en un solo panel.

[![CI](https://github.com/ExcellenceChemical-Sistemas/Sistema-de-Etiquetado-v2-Frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/ExcellenceChemical-Sistemas/Sistema-de-Etiquetado-v2-Frontend/actions/workflows/ci.yml)
![Nuxt](https://img.shields.io/badge/Nuxt-4-00DC82?logo=nuxtdotjs&logoColor=white)
![Vue](https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Deploy-Cloudflare_Workers-F38020?logo=cloudflare&logoColor=white)

<img src="docs/img/inicio.png" alt="Pantalla de inicio" width="90%" />

</div>

---

## Contenido

- [Funcionalidades](#funcionalidades)
- [Capturas](#capturas)
- [KPIs / Documentación ISO](#kpis--documentación-iso)
- [Arquitectura](#arquitectura)
- [Stack tecnológico](#stack-tecnológico)
- [Puesta en marcha](#puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Scripts](#scripts)
- [Calidad y CI](#calidad-y-ci)
- [Despliegue](#despliegue)
- [Documentación](#documentación)
- [Repositorios relacionados](#repositorios-relacionados)

## Funcionalidades

| Módulo | Qué permite |
|---|---|
| 🏷️ **Etiquetado** | Fabricantes, proveedores, productos con ficha de seguridad (lectura automática de datos GHS), lotes con COA, plantillas, vista previa e impresión de etiquetas con QR, e historial. |
| 📁 **KPIs / Documentación ISO** | Carpetas por año y proceso, subida por arrastre, visores de PDF, Word, Excel y PowerPoint en el navegador, bloqueo de descarga para quien solo puede ver, paso a Obsoleto con motivo, lista maestra con revisión anual, confirmación de lectura y registro de actividad. |
| 🚚 **Pedidos** | Etapas del pedido (recibido → preparación → salida → entrega), enlace público de seguimiento e indicador de tiempo de entrega con exportación a PDF y Excel. |
| 💼 **Cotizaciones** | Seguimiento del proceso comercial con fechas protegidas, alertas de integridad e indicadores. |
| 🔔 **Mensajería** | Bandeja de notificaciones internas y notificaciones push del navegador. |
| 👥 **Usuarios** | Permisos por módulo, accesos de KPIs/ISO, desactivación de cuentas, enlaces de recuperación, auditoría y verificación en dos pasos. |
| ⚖️ **Legal** | Páginas de privacidad, seguridad y cookies (Ley 29733). |

## Capturas

> Las capturas usan datos de ejemplo.

| Inicio de sesión | Lotes |
|:---:|:---:|
| <img src="docs/img/login.png" alt="Inicio de sesión" /> | <img src="docs/img/lotes.png" alt="Lotes" /> |
| **Generar etiqueta (vista previa)** | **Pedidos** |
| <img src="docs/img/generar-etiqueta.png" alt="Generar etiqueta" /> | <img src="docs/img/pedidos.png" alt="Pedidos" /> |
| **Indicador de tiempo de entrega** | **Documentación ISO** |
| <img src="docs/img/pedidos-indicadores.png" alt="Indicador de pedidos" /> | <img src="docs/img/kpis-iso.png" alt="Documentación ISO" /> |
| **Carpeta Obsoleto** | **Documentos por leer** |
| <img src="docs/img/kpis-obsoleto.png" alt="Obsoleto" /> | <img src="docs/img/kpis-por-leer.png" alt="Documentos ISO por leer" /> |
| **Lista maestra (revisión anual y lectura)** | **Quién leyó cada documento** |
| <img src="docs/img/kpis-lista-maestra.png" alt="Lista maestra" /> | <img src="docs/img/kpis-lecturas.png" alt="Lecturas de un documento" /> |

## KPIs / Documentación ISO

| Pantalla | Quién la ve | Qué hace |
|---|---|---|
| `/kpis` | Quien tiene algún acceso | Un bloque por año con Indicadores y Documentación ISO, y el aviso de documentos por leer. El admin crea y elimina años. |
| Carpeta | Según sus accesos | Subir (también arrastrando), ver, descargar, eliminar y pasar a Obsoleto; marca "Por leer" en lo pendiente. |
| Visor | Según sus accesos | PDF, Word, Excel y PowerPoint en el navegador; botón "Confirmar lectura". |
| `/kpis/lista-maestra` | Admin y Admin de KPIs | Vigentes y obsoletos del año, revisión anual (vencida, por vencer, marcar revisado) y "N de M" lecturas. Exporta a Excel. |
| `/kpis/actividad` | Admin y Admin de KPIs | Quién subió, abrió, descargó, eliminó, revisó o leyó cada documento. Exporta a Excel. |

Las reglas de acceso las aplica el backend; el frontend solo oculta lo que no corresponde. El detalle está en
[`contexto-fase3-kpis-iso.md`](contexto-fase3-kpis-iso.md).

## Arquitectura

<p align="center">
  <img src="docs/img/arquitectura.png" alt="Arquitectura del sistema" width="100%" />
</p>

- **SPA** (`ssr: false`) servida por un Cloudflare Worker.
- **Proxy `/api`**: el Worker reenvía `/api/**` al backend en Render. Desde algunas redes de Perú `onrender.com`
  no es accesible.
- **Proxy `/supabase`**: con la misma lógica, Auth y Storage de Supabase pasan por `/supabase`.
- **Sesión** con Supabase Auth: el token viaja en cada petición y el backend aplica los permisos.
- **Estado compartido** en `ref` a nivel de módulo. TanStack Query se usa para los catálogos.

El detalle está en la [referencia técnica](docs/referencia-tecnica.md).

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Framework | Nuxt 4 (Vue 3.5, TypeScript) en modo SPA |
| UI | shadcn-nuxt (Reka UI) + Tailwind CSS 4, íconos Lucide, toasts con vue-sonner |
| Datos | Axios + TanStack Query |
| Formularios | Zod + vee-validate |
| Autenticación | Supabase Auth con segundo factor TOTP |
| Documentos | pdfjs-dist, docx-preview, ExcelJS |
| Reportes | ExcelJS (Excel) y jsPDF + autotable (PDF, carga diferida) |
| Tests | Vitest (lógica pura) y vue-tsc |
| Hosting | Cloudflare Workers (`wrangler.jsonc`) |

## Puesta en marcha

**Requisitos:** Node.js 22 y el [backend](https://github.com/ExcellenceChemical-Sistemas/Sistema-de-Etiquetado-v2-Backend)
corriendo en local.

```bash
npm install          # también ejecuta "nuxt prepare"
npm run dev          # http://localhost:3001
```

Sin el backend solo funciona la pantalla de inicio de sesión.

## Variables de entorno

Se definen en un `.env` en la raíz, que no se versiona:

| Variable | Descripción |
|---|---|
| `NUXT_PUBLIC_API_BASE` | Base de la API, incluido `/api`. En desarrollo `http://localhost:3000/api`; en producción `/api` (proxy). |
| `NUXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase. |
| `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública de Supabase. |

En el Worker de producción se configuran además `NUXT_BACKEND_URL` y el secreto `NUXT_PROXY_TOKEN`, desde el panel de Cloudflare.
**Nunca subas secretos al repositorio.**

## Scripts

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo en el puerto 3001. |
| `npm run build` | Build de producción. |
| `npm run preview` | Sirve el build en el puerto 3001. |
| `npm run typecheck` | Verificación de tipos con vue-tsc (debe dar 0 errores). |
| `npm test` | Tests de utilidades y composables con Vitest. |

## Calidad y CI

GitHub Actions (`.github/workflows/ci.yml`) corre `typecheck`, `test` y `build` en cada push y pull request.
El proyecto no usa linter: la verificación son esos tres pasos.

## Despliegue

Cloudflare Workers Builds despliega `main` automáticamente. La configuración del Worker (rutas que pasan primero
por el servidor y assets) está en [`wrangler.jsonc`](wrangler.jsonc).

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/referencia-tecnica.md`](docs/referencia-tecnica.md) | Estructura del proyecto, permisos, visores, formularios y convenciones de UI. |
| [`contexto-fase3-kpis-iso.md`](contexto-fase3-kpis-iso.md) | Decisiones y reglas del módulo KPIs / Documentación ISO. |
| [`CLAUDE.md`](CLAUDE.md) | Guía para el trabajo asistido en el código. |

## Repositorios relacionados

| Repositorio | Descripción |
|---|---|
| [Sistema-de-Etiquetado-v2-Backend](https://github.com/ExcellenceChemical-Sistemas/Sistema-de-Etiquetado-v2-Backend) | API REST (NestJS + Prisma) que usa esta aplicación. |
| [agente-impresion](https://github.com/ExcellenceChemical-Sistemas/agente-impresion) | Agente de Windows que dibuja e imprime las etiquetas. |

---

<div align="center">
<sub>© Excellence Chemical S.A.C. — Uso interno. Código y dominio en español.</sub>
</div>
