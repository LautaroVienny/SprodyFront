import type { Metadata } from "next";
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/montserrat/800.css";
import "./globals.css";
import SesionSync from "@/components/SesionSync";
import { FeedbackProvider } from "@/components/feedback/FeedbackProvider";

export const metadata: Metadata = {
  title: "Sprody · Tu prode deportivo",
  description:
    "Sprody convierte los torneos amateurs en un prode con ranking: analizá, elegí el resultado y ganá puntos con tu comunidad.",
  icons: {
    icon: "/img/sprody-icono.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-AR">
      <body>
        <FeedbackProvider>
          <SesionSync />
          {children}
        </FeedbackProvider>
      </body>
    </html>
  );
}
