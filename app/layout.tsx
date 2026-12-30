import type { Metadata } from "next";
import {
  Cairo,
  Tajawal,
  Almarai,
  IBM_Plex_Sans_Arabic,
  Amiri,
  Changa,
  Poppins,
  Inter,
  Geist,
  Geist_Mono,
} from "next/font/google";
import "./globals.css";
import OwnerCreditBar from "@/components/owner/OwnerCreditBar";
import SystemGuards from "@/components/owner/SystemGuards";
import { DesignProvider } from "@/lib/DesignContext";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700", "800", "900"],
});

const tajawal = Tajawal({
  variable: "--font-tajawal",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "800"],
});

const almarai = Almarai({
  variable: "--font-almarai",
  subsets: ["arabic"],
  weight: ["400", "700", "800"],
});

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-ibm",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

const amiri = Amiri({
  variable: "--font-amiri",
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
});

const changa = Changa({
  variable: "--font-changa",
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700", "800"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BEBO MASR | المتجر والصيانة",
  description: "متجر إلكتروني ومركز صيانة وتتبع التذاكر - BEBO MASR",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const fontVariables = [
    cairo.variable,
    tajawal.variable,
    almarai.variable,
    ibmPlexArabic.variable,
    amiri.variable,
    changa.variable,
    poppins.variable,
    inter.variable,
    geistSans.variable,
    geistMono.variable,
  ].join(" ");

  return (
    <html lang="ar" dir="rtl" className={`${fontVariables} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#0b0c10] text-zinc-100">
        <DesignProvider>
          <OwnerCreditBar slot="top" />
          <SystemGuards>{children}</SystemGuards>
          <OwnerCreditBar slot="bottom" />
        </DesignProvider>
      </body>
    </html>
  );
}
