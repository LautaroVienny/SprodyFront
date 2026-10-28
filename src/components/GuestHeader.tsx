"use client";

import Link from "next/link";


export default function GuestHeader() {
  return (
    <header className="bo-topbar">
      <div className="bo-topbar-inner wrap">
        <Link href="/invitado/torneos" className="bo-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo-sprody.svg" alt="Sprody" />
          <span>TU PRODE DEPORTIVO</span>
        </Link>

        <nav className="bo-nav" aria-label="Cuenta">
          <Link href="/login" className="bo-nav-link">
            Iniciar sesión
          </Link>
        </nav>
      </div>
    </header>
  );
}