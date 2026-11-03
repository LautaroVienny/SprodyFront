import SupervisorHeader from "@/components/SupervisorHeader";
import TorneoDetalleSupervisor from "@/components/TorneoDetalleSupervisor";

// Depende del id de la URL en tiempo de ejecución: se sirve siempre del lado del servidor.
export const instant = false;

export default async function TorneoSupervisorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <div className="bo-page">
      <SupervisorHeader />
      <TorneoDetalleSupervisor id={id} />
    </div>
  );
}