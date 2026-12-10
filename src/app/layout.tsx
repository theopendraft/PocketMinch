import type { Metadata } from "next";
import "./globals.css";
import { ApexStoreProvider } from "@/context/ApexStoreContext";

export const metadata: Metadata = {
  title: "Apex Studio OS — Video Production & Task Manager",
  description:
    "Microsoft Teams, Jira, Slack & GitHub inspired video production management with in-app Google Sheets sync and weighted bandwidth.",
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
