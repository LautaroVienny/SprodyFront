import type { Metadata } from "next";
import SupervisorHeader from "@/components/SupervisorHeader";
import SupervisorTorneos from "@/components/SupervisorTorneos";

export const metadata: Metadata = {
  title: "Torneos · Supervisor Sprody",
  description: "Torneos que tenés asignados como supervisor.",
};

export default function SupervisorTorneosPage() {
  return (
    <div className="bo-page">
      <SupervisorHeader />
      <main className="bo-content wrap">
        <SupervisorTorneos />
      </main>
    </div>
  );
}