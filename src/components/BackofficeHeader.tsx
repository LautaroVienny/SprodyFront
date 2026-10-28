"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/backoffice", label: "Dashboard" },
  { href: "/backoffice/torneos", label: "Torneos" },
  { href: "/backoffice/supervisores", label: "Supervisores" },
  { href: "/backoffice/deportes", label: "Deportes" },
];

export default function BackofficeHeader() {
  const pathname = usePathname();

  function handleCerrarSesion() {
    window.location.href = "/login";
  }

  return (
    <header className="bo-topbar">
      <div className="bo-topbar-inner wrap">
        <Link href="/backoffice" className="bo-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo-sprody.svg" alt="Sprody" />
          <span>TU PRODE DEPORTIVO</span>
        </Link>

        <div className="bo-topbar-actions">
          <nav className="bo-nav" aria-label="Secciones del backoffice">
            {navItems.map((item) => {
              const active =
                item.href === "/backoffice" ? pathname === item.href : pathname.startsWith(item.href);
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