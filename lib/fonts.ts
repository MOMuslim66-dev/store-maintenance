// خريطة الخطوط الموحّدة لكل واجهات الموقع (المتجر، المصمم، لوحة الإدارة...).
// خطوط next/font تُحمَّل في app/layout.tsx بمتغيرات CSS بنفس الأسماء هنا.

export type SiteFontKey =
  | "cairo"
  | "tajawal"
  | "almarai"
  | "ibm"
  | "amiri"
  | "changa"
  | "poppins"
  | "inter";

export const SITE_FONT_CSS: Record<SiteFontKey, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  ibm: "var(--font-ibm), 'IBM Plex Sans Arabic', sans-serif",
  amiri: "var(--font-amiri), 'Amiri', serif",
  changa: "var(--font-changa), 'Changa', sans-serif",
  poppins: "var(--font-poppins), 'Poppins', sans-serif",
  inter: "var(--font-inter), 'Inter', sans-serif",
};

export const SITE_FONT_OPTIONS: { key: SiteFontKey; label: string }[] = [
  { key: "cairo", label: "Cairo — القاهرة" },
  { key: "tajawal", label: "Tajawal — تجوال" },
  { key: "almarai", label: "Almarai — المراعي" },
  { key: "ibm", label: "IBM Plex Sans Arabic" },
  { key: "amiri", label: "Amiri — أميري" },
  { key: "changa", label: "Changa — شنجا" },
  { key: "poppins", label: "Poppins" },
  { key: "inter", label: "Inter" },
];
