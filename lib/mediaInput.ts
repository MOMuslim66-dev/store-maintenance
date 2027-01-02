// مساعد موحّد لإدخال الصور: إما برابط (URL) أو برفع ملف محلي.
// الرفع المحلي يُحوَّل إلى data URL مضغوط حتى لا يستهلك مساحة localStorage بسرعة.
// ملاحظة: عند الانتقال لقاعدة بيانات حقيقية، استبدل الدالة readImageFile برفع
// الملف إلى التخزين السحابي وإرجاع الرابط فقط.

export const MAX_IMAGE_INPUT_BYTES = 4 * 1024 * 1024; // 4MB قبل الضغط

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const SAFE_IMAGE_DATA_RE =
  /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/i;

const SAFE_MEDIA_DATA_RE =
  /^data:(image\/(png|jpe?g|webp|gif|svg\+xml)|video\/(mp4|webm));base64,[a-zA-Z0-9+/=]+$/i;

function isSafeHttpOrRelativeUrl(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeImageUrl(url: string): boolean {
  const value = String(url || "").trim();
  if (!value) return false;
  if (SAFE_IMAGE_DATA_RE.test(value)) return true;
  return isSafeHttpOrRelativeUrl(value);
}

export function isSafeMediaUrl(url: string): boolean {
  const value = String(url || "").trim();
  if (!value) return false;
  if (SAFE_MEDIA_DATA_RE.test(value)) return true;
  return isSafeHttpOrRelativeUrl(value);
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

/** فيديو قصير محلي: MP4/WebM بحد أقصى افتراضي 3MB (حدود localStorage). */
export function readVideoFile(file: File, maxBytes = 3 * 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || typeof file.type !== "string") {
      reject(new Error("ملف غير صالح."));
      return;
    }
    const mimeType = file.type.toLowerCase();
    if (mimeType !== "video/mp4" && mimeType !== "video/webm") {
      reject(new Error("صيغة الفيديو غير مدعومة. يُسمح بـ MP4 أو WebM، أو استخدم رابطًا مباشرًا."));
      return;
    }
    if (file.size <= 0 || file.size > maxBytes) {
      reject(
        new Error(
          `حجم الفيديو كبير (الحد ${(maxBytes / (1024 * 1024)).toFixed(1)} ميجابايت). استخدم رابط فيديو مباشر بدلًا من الرفع.`
        )
      );
      return;
    }
    if (typeof FileReader === "undefined") {
      reject(new Error("بيئة المتصفح غير متاحة لقراءة الفيديو."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("تعذّر قراءة ملف الفيديو."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const safe = /^data:video\/(mp4|webm);base64,[a-zA-Z0-9+/=]+$/i;
      if (!safe.test(dataUrl)) {
        reject(new Error("صيغة الفيديو غير آمنة."));
        return;
      }
      resolve(dataUrl);
    };
    reader.readAsDataURL(file);
  });
}

export function readImageFile(
  file: File,
  maxWidth = 1600,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || typeof file.type !== "string") {
      reject(new Error("ملف غير صالح."));
      return;
    }

    const mimeType = file.type.toLowerCase();
    if (!mimeType.startsWith("image/") || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      reject(new Error("الملف المختار غير مدعوم. يُسمح بـ JPG وPNG وWEBP وGIF فقط."));
      return;
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_INPUT_BYTES) {
      reject(new Error("حجم الصورة يجب أن يكون أقل من 4 ميجابايت."));
      return;
    }

    if (typeof FileReader === "undefined" || typeof document === "undefined") {
      reject(new Error("بيئة المتصفح غير متاحة لمعالجة الصورة."));
      return;
    }

    const safeMaxWidth = Math.round(clamp(maxWidth, 128, 2560, 1600));
    const safeQuality = clamp(quality, 0.2, 0.95, 0.82);

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("تعذّر قراءة الملف."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (!SAFE_IMAGE_DATA_RE.test(dataUrl)) {
        reject(new Error("صيغة الصورة غير آمنة."));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error("تعذّر تحميل الصورة."));
      img.onload = () => {
        try {
          const width = Math.max(1, img.width || 1);
          const height = Math.max(1, img.height || 1);
          const scale = Math.min(1, safeMaxWidth / width);

          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(dataUrl);
            return;
          }

          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const outputMime = mimeType === "image/png" ? "image/png" : "image/jpeg";
          const compressed =
            outputMime === "image/png"
              ? canvas.toDataURL(outputMime)
              : canvas.toDataURL(outputMime, safeQuality);

          resolve(SAFE_IMAGE_DATA_RE.test(compressed) ? compressed : dataUrl);
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };

    reader.readAsDataURL(file);
  });
}
