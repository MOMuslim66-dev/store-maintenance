import DesignerStudio from "@/components/DesignerStudio";

// لوحة المصمم لها صفحة مباشرة /designer، وبتحقق من الصلاحية داخل DesignerStudio
// (canAccessDesignStudio) بشكل مستقل عن لوحة الإدارة /admin.
export default function DesignerPage() {
  return <DesignerStudio />;
}
