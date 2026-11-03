import type { ReactNode } from "react";

function PitchLines() {
  return (
    <svg className="pitch-lines" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect x="40" y="40" width="1120" height="620" rx="4" />
      <line x1="600" y1="40" x2="600" y2="660" />
      <circle cx="600" cy="350" r="70" />
      <circle cx="600" cy="350" r="3" />
      <rect x="40" y="195" width="170" height="310" />
      <rect x="40" y="270" width="60" height="160" />
      <path d="M210 270a140 140 0 010 160" />
      <rect x="990" y="195" width="170" height="310" />
      <rect x="1100" y="270" width="60" height="160" />
      <path d="M990 270a140 140 0 000 160" />
    </svg>
  );
}

// Marco visual de las pantallas de acceso (cancha de fondo + logo + tarjeta).
export default function AuthShell({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="login-page">
      <PitchLines />
      <div className="login-stack">
        <div className="login-logo-plate">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo-sprody.svg" alt="Sprody" />
          <span>TU PRODE DEPORTIVO</span>
        </div>

        <div className="login-card">
          <h1 className="login-card-title">{titulo}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}