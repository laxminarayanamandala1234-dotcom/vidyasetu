import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/ThemeProvider";
import { OfflineStatus } from "@/components/OfflineStatus";
import "./globals.css";

export const metadata: Metadata = {
  title: "VidyaSetu — Multi-User Student Learning Workspace",
  description:
    "Unified preparation workspace for School (Classes 5-10), Intermediate, JEE/EAMCET/NEET, and B.Tech JNTUH R25 with smart planner, diagrams, step-by-step programs, multilingual chat & game arena.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="overflow-x-hidden" suppressHydrationWarning>
      <body className="min-h-dvh w-full max-w-[100vw] overflow-x-hidden bg-slate-50 text-slate-900 antialiased">
        <ThemeProvider>
          {children}
          <OfflineStatus />
        </ThemeProvider>
      </body>
    </html>
  );
}