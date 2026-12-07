import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OverMed Pharmacy",
  description: "OverMed Pharmacy Management System",
  icons: { icon: "/logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js" defer />
        <script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js" defer />
        <script src="/app.js" defer />
      </head>
      <body>{children}</body>
    </html>
  );
}
