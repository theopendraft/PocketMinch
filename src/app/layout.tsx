import type { Metadata } from "next";
import "./globals.css";
import { ApexStoreProvider } from "@/context/ApexStoreContext";

export const metadata: Metadata = {
  title: "PocketMinch — Video Production & Task Manager",
  description:
    "PocketMinch production workspace with Google Sheets two-way sync, weighted editor bandwidth, drag-and-drop Kanban, and GitHub activity history.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F5F6FA] text-slate-900 antialiased">
        <ApexStoreProvider>{children}</ApexStoreProvider>
      </body>
    </html>
  );
}
