import JugadorHeader from "@/components/JugadorHeader";
import JugadorTorneoDetalle from "@/components/JugadorTorneoDetalle";

export const instant = false;

export default async function JugadorTorneoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="bo-page">
      <JugadorHeader />
      <JugadorTorneoDetalle id={id} />
    </div>
  );
}