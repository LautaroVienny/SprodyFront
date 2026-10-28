import GuestHeader from "@/components/GuestHeader";
import TorneoDetalleInvitado from "@/components/TorneoDetalleInvitado";


export const instant = false;

export default async function TorneoDetalleInvitadoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="bo-page">
      <GuestHeader />
      <TorneoDetalleInvitado id={id} />
    </div>
  );
}