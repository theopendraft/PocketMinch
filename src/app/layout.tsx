import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ApexStoreProvider } from "@/context/ApexStoreContext";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PocketMinch - Video Production & Task Manager",
  description:
    "PocketMinch production workspace with Google Sheets two-way sync, weighted editor bandwidth, drag-and-drop Kanban, and GitHub activity history.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F8FAFC] text-[#111827] antialiased selection:bg-[#5B5FC7]/15 selection:text-[#111827]">
        <ApexStoreProvider>{children}</ApexStoreProvider>
      </body>
    </html>
  );
}
