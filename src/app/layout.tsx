import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VidyaSetu — Multi-User Student Learning Workspace",
  description:
    "Unified preparation workspace for School (Classes 5-10), Intermediate, JEE/EAMCET/NEET, and B.Tech JNTUH R25 with smart planner, diagrams, step-by-step programs, multilingual chat & game arena.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
