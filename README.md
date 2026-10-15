# Sprody · Landing page (Next.js + TypeScript)

Landing page de Sprody migrada a Next.js (App Router) con TypeScript, a partir de la versión estática original.

## Cómo correrla

```bash
npm install
npm run dev
```

Abrí http://localhost:3000.

Para una build de producción:

```bash
npm run build
npm run start
```

## Estructura

- `src/app/layout.tsx` — layout raíz, metadatos y la tipografía Montserrat (self-hosteada con `@fontsource/montserrat`, no depende de Google Fonts en runtime).
- `src/app/page.tsx` — arma la landing combinando todos los componentes de sección.
- `src/app/login/page.tsx` — pantalla de referencia a la que apuntan los botones "Iniciar sesión" (reemplazar por el login real del backoffice).
- `src/components/` — un componente por sección: `Header`, `Hero`, `MatchDemo`, `SportsStrip`, `HowItWorks`, `RolesTabs`, `ProjectSection`, `CTASection`, `Footer`.
- `src/app/globals.css` — estilos globales, con la paleta de marca como variables CSS (`--carbon`, `--lima`, `--gris`, `--offwhite`).
- `public/img/` — logo, ícono y assets SVG de la marca.

## Cambio pedido: pronóstico a mano

En `src/components/MatchDemo.tsx`, los botones +/- del marcador se reemplazaron por un recuadro en blanco (`<input>` numérico) donde el usuario escribe el resultado a mano, como en la referencia. Mantiene el guardado/edición del pronóstico y el estado deshabilitado una vez guardado.

## Pendiente

- Conectar `/login` con el backoffice real (hoy es una pantalla de referencia).
- Si más adelante esta landing pasa a tener contenido dinámico (torneos reales, etc.), los componentes ya están separados para ir conectándolos a una API sin reescribir el layout.
