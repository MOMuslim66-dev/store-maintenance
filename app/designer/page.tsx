import { redirect } from "next/navigation";

// لم يعد للمصمم تسجيل دخول أو رابط مستقل: استوديو التصميم أصبح داخل لوحة الإدارة
// (/admin ← تبويب «استوديو التصميم»). أي دخول قديم لـ /designer يُحوَّل تلقائيًا للوحة الإدارة.
export default function DesignerPage() {
  redirect("/admin");
}
