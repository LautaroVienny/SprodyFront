import BackofficeHeader from "@/components/BackofficeHeader";
import TorneoDetalle from "@/components/TorneoDetalle";


export const instant = false;

export default async function TorneoDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="bo-page">
      <BackofficeHeader />
      <TorneoDetalle id={id} />
    </div>
  );
}