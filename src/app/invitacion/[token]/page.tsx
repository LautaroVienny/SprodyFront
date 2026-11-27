"use client";

import { use, useEffect, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiResolverInvitacion } from "@/lib/api";

function ContenidoInvitacion({ tokenPromise }: { tokenPromise: Promise<{ token: string }> }) {
  const { token } = use(tokenPromise);
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;

    apiResolverInvitacion(token)
      .then((data) => {
        // Redirige al torneo que indicó el backend
        router.push(`/jugador/torneos/${data.torneoId}`);
      })
      .catch((err) => {
        setError(err.message || "El link de invitación no es válido o ya fue revocado.");
      });
  }, [token, router]);

  return (
    <div className="login-card" style={{ textAlign: "center" }}>
      {error ? (
        <>
          <h2 style={{ color: "var(--error-claro)", marginBottom: ".5rem" }}>Link no válido</h2>
          <p className="bo-muted" role="alert" style={{ marginBottom: "1.25rem" }}>{error}</p>
          <Link href="/jugador" className="btn btn-lime btn-block">
            Ir a Mis Torneos
          </Link>
        </>
      ) : (
        <>
          <h2 style={{ color: "var(--offwhite)", marginBottom: ".5rem" }}>Verificando invitación...</h2>
          <p className="bo-muted">Te estamos redirigiendo al torneo.</p>
        </>
      )}
    </div>
  );
}

export default function ResolverInvitacionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="login-page">
      <Suspense fallback={<div className="login-card"><p className="bo-muted">Cargando...</p></div>}>
        <ContenidoInvitacion tokenPromise={params} />
      </Suspense>
    </div>
  );
}