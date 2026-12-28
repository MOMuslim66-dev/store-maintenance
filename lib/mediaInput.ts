// مساعد موحّد لإدخال الصور: إما برابط (URL) أو برفع ملف محلي.
// الرفع المحلي يُحوَّل إلى data URL مضغوط حتى لا يستهلك مساحة localStorage بسرعة.
// ملاحظة: عند الانتقال لقاعدة بيانات حقيقية، استبدل الدالة readImageFile برفع
// الملف إلى التخزين السحابي وإرجاع الرابط فقط.

export const MAX_IMAGE_INPUT_BYTES = 4 * 1024 * 1024; // 4MB قبل الضغط

export function isSafeImageUrl(url: string): boolean {
  const value = (url || "").trim();
  if (!value) return false;
  return /^(https:\/\/|http:\/\/|data:image\/|\/)/i.test(value);
}

export function isSafeMediaUrl(url: string): boolean {
  const value = (url || "").trim();
  if (!value) return false;
  return /^(https:\/\/|http:\/\/|data:(image|video)\/|\/)/i.test(value);
}

export function readImageFile(file: File, maxWidth = 1600, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("الملف المختار ليس صورة."));
      return;
    }
    if (file.size > MAX_IMAGE_INPUT_BYTES) {
      reject(new Error("حجم الصورة أكبر من 4 ميجابايت."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("تعذّر قراءة الملف."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      // SVG لا يحتاج ضغطًا (ولا يمكن رسمه على canvas بأمان)
      if (file.type === "image/svg+xml") {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        try {
          const scale = Math.min(1, maxWidth / Math.max(1, img.width));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
          resolve(canvas.toDataURL(mime, quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
