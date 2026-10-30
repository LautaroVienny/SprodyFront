"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Menú superior de la parte del jugador (mismo estilo que el del backoffice).
const navItems = [
  { href: "/jugador/explorar", label: "Explorar torneos" },
  { href: "/jugador", label: "Mis torneos" },
  { href: "/jugador/perfil", label: "Mi perfil" },
];

function esActivo(pathname: string, href: string) {
  if (href === "/jugador") {
    // "Mis torneos" queda activo en /jugador y dentro del detalle de un torneo.
    return pathname === "/jugador" || pathname.startsWith("/jugador/torneos");
  }
  return pathname.startsWith(href);
}

export default function JugadorHeader() {
  const pathname = usePathname();

  function handleCerrarSesion() {
    window.location.href = "/login";
  }

  return (
    <header className="bo-topbar">
      <div className="bo-topbar-inner wrap">
        <Link href="/jugador" className="bo-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo-sprody.svg" alt="Sprody" />
          <span>TU PRODE DEPORTIVO</span>
        </Link>

        <div className="bo-topbar-actions">
          <nav className="bo-nav" aria-label="Secciones del jugador">
            {navItems.map((item) => {
              const active = esActivo(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`bo-nav-link${active ? " active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button type="button" className="bo-nav-link bo-nav-logout" onClick={handleCerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      </div>
    </header>
  );
}