import type { Metadata } from "next";
import SupervisorHeader from "@/components/SupervisorHeader";
import SupervisorDashboard from "@/components/SupervisorDashboard";

export const metadata: Metadata = {
  title: "Dashboard · Supervisor Sprody",
  description: "Torneos asignados y partidos pendientes de cargar.",
};

export default function SupervisorDashboardPage() {
  return (
    <div className="bo-page">
      <SupervisorHeader />
      <main className="bo-content wrap">
        <SupervisorDashboard />
      </main>
    </div>
  );
}