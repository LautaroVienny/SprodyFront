"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

export default function Header() {
  const [open, setOpen] = useState(false);

  function closeMenu() {
    setOpen(false);
  }

  return (
    <header className="site-header dark">
      <div className="wrap header-inner">
        <Link className="brand" href="#inicio" aria-label="Sprody, ir al inicio">
          <Image src="/img/logo-sprody.svg" alt="Sprody" width={142} height={40} priority />
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="menu"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          onClick={() => setOpen((v) => !v)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <nav id="menu" className={`menu${open ? " open" : ""}`} aria-label="Principal" onClick={closeMenu}>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#roles">Quién hace qué</a>
          <a href="#proyecto">El proyecto</a>
          {/* Cambiá "/login" por la ruta real del login */}
          <Link className="btn btn-lime" href="/login">
            Iniciar sesión
          </Link>
        </nav>
      </div>
    </header>
  );
}
