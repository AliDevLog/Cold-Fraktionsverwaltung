import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fraktionsverwaltung — Internes Portal",
  description:
    "Hochsicheres internes Portal für die Fraktionsverwaltung mit Echtzeit-Updates",
  icons: {
    icon: "/img/Cold_Logo.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-100 selection:bg-blue-500/30 selection:text-blue-200">
        {children}
      </body>
    </html>
  );
}
