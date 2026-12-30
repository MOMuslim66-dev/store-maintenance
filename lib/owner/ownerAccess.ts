// دخول لوحة صاحب المشروع (المدير العام للمشروع) — منفصل تمامًا عن /admin.
//
// بيانات الدخول الافتراضية هنا (OWNER_USERNAME_DEFAULT / OWNER_PASSWORD_DEFAULT)
// ويمكن تغييرها من داخل لوحة /owner نفسها (قسم «بيانات الدخول»)، والبيانات
// المخصصة تُحفظ في المتصفح تحت مفتاح bebo_owner_credentials_v1 وتتقدّم على
// القيم الافتراضية / متغيرات البيئة.
//
// ملاحظات أمان مهمة:
// - هذه حماية على مستوى الواجهة (client-side) لأن المشروع حاليًا يخزّن كل شيء في المتصفح.
// عند الانتقال لاستضافة كاملة مع قاعدة بيانات، انقل التحقق إلى API route + جلسة HttpOnly cookie.
// - الجلسة تنتهي تلقائيًا بعد OWNER_SESSION_TTL_MS (12 ساعة).
// - بعد 5 محاولات فاشلة يتم قفل الدخول 5 دقائق.

export const OWNER_USERNAME_DEFAULT = "mo-tag66";
export const OWNER_PASSWORD_DEFAULT = "moha01014235609";

const ENV_OWNER_USERNAME =
  process.env.NEXT_PUBLIC_OWNER_USERNAME?.trim() || OWNER_USERNAME_DEFAULT;
const ENV_OWNER_PASSWORD =
  process.env.NEXT_PUBLIC_OWNER_PASSWORD || OWNER_PASSWORD_DEFAULT;

const OWNER_SESSION_KEY = "bebo_owner_session_v1";
const OWNER_LOCK_KEY = "bebo_owner_lock_v1";
const OWNER_CREDENTIALS_KEY = "bebo_owner_credentials_v1";

export const OWNER_SESSION_UPDATED_EVENT = "owner-session-updated";
export const OWNER_CREDENTIALS_UPDATED_EVENT = "owner-credentials-updated";

/** مدة الجلسة: 12 ساعة. */
export const OWNER_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
/** عدد المحاولات الفاشلة قبل القفل. */
export const OWNER_MAX_ATTEMPTS = 5;
/** مدة القفل بعد تجاوز المحاولات: 5 دقائق. */
export const OWNER_LOCK_MS = 5 * 60 * 1000;

function canUseStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

interface OwnerSession {
  at: number;
  exp: number;
}

interface OwnerLock {
  attempts: number;
  until: number;
}

interface StoredOwnerCredentials {
  username: string;
  passHash: string;
  updatedAt: number;
}

function dispatchEventSafe(eventName: string): void {
  if (!canUseStorage()) return;
  try {
    window.dispatchEvent(new Event(eventName));
  } catch {
    // تجاهل أخطاء البيئة
  }
}

function dispatchSessionEvent(): void {
  dispatchEventSafe(OWNER_SESSION_UPDATED_EVENT);
}

/** بصمة بسيطة (FNV-1a مزدوجة مع ملح) لتخزين كلمة السر بدون نص صريح في localStorage. */
function hashOwnerSecret(secret: string, salt = "bebo-owner-v1"): string {
  const input = `${salt}::${secret}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 ^ code, 0x85ebca6b) + i) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function readCustomCredentials(): StoredOwnerCredentials | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(OWNER_CREDENTIALS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredOwnerCredentials> | null;
    if (
      !parsed ||
      typeof parsed.username !== "string" ||
      typeof parsed.passHash !== "string" ||
      !parsed.username.trim() ||
      !parsed.passHash.trim()
    ) {
      return null;
    }
    return {
      username: parsed.username.trim(),
      passHash: parsed.passHash.trim(),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function writeCustomCredentials(creds: StoredOwnerCredentials): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(OWNER_CREDENTIALS_KEY, JSON.stringify(creds));
    dispatchEventSafe(OWNER_CREDENTIALS_UPDATED_EVENT);
    return true;
  } catch {
    return false;
  }
}

function getActiveUsername(): string {
  return readCustomCredentials()?.username || ENV_OWNER_USERNAME;
}

function verifyActivePassword(password: string): boolean {
  const custom = readCustomCredentials();
  if (custom) return custom.passHash === hashOwnerSecret(password);
  return password === ENV_OWNER_PASSWORD;
}

/** هل صاحب المشروع غيّر بيانات الدخول من داخل لوحته؟ */
export function hasCustomOwnerCredentials(): boolean {
  return readCustomCredentials() !== null;
}

/** اسم المستخدم الفعّال حاليًا (المخصص إن وُجد، وإلا الافتراضي). */
export function getOwnerUsername(): string {
  return getActiveUsername();
}

export function getOwnerCredentialsInfo(): {
  username: string;
  custom: boolean;
  updatedAt: number | null;
} {
  const custom = readCustomCredentials();
  return {
    username: custom?.username || ENV_OWNER_USERNAME,
    custom: Boolean(custom),
    updatedAt: custom?.updatedAt ?? null,
  };
}

export function changeOwnerCredentials(input: {
  currentPassword: string;
  newUsername?: string;
  newPassword?: string;
  confirmPassword?: string;
}): { ok: boolean; message: string } {
  const currentPassword = String(input.currentPassword ?? "");
  if (!currentPassword) {
    return { ok: false, message: "أدخل كلمة السر الحالية أولاً." };
  }
  if (!verifyActivePassword(currentPassword)) {
    return { ok: false, message: "كلمة السر الحالية غير صحيحة." };
  }

  const currentUsername = getActiveUsername();
  const nextUsername = String(input.newUsername ?? "").trim() || currentUsername;
  if (nextUsername.length < 3 || nextUsername.length > 40) {
    return { ok: false, message: "اسم المستخدم يجب أن يكون من 3 إلى 40 حرفًا." };
  }
  if (!/^[A-Za-z0-9._@-]+$/.test(nextUsername)) {
    return {
      ok: false,
      message: "اسم المستخدم يقبل حروف إنجليزية وأرقام والرموز . _ @ - فقط.",
    };
  }

  const nextPasswordRaw = String(input.newPassword ?? "");
  const hasNewPassword = nextPasswordRaw.length > 0;
  if (hasNewPassword) {
    if (nextPasswordRaw.length < 8) {
      return { ok: false, message: "كلمة السر الجديدة يجب أن تكون 8 أحرف على الأقل." };
    }
    if (input.confirmPassword !== undefined && input.confirmPassword !== nextPasswordRaw) {
      return { ok: false, message: "تأكيد كلمة السر غير مطابق لكلمة السر الجديدة." };
    }
  }

  if (!hasNewPassword && nextUsername === currentUsername) {
    return { ok: false, message: "لم تُجرِ أي تغيير على اسم المستخدم أو كلمة السر." };
  }

  const nextPassword = hasNewPassword ? nextPasswordRaw : currentPassword;
  const stored = writeCustomCredentials({
    username: nextUsername,
    passHash: hashOwnerSecret(nextPassword),
    updatedAt: Date.now(),
  });
  if (!stored) {
    return { ok: false, message: "تعذّر حفظ البيانات الجديدة في المتصفح." };
  }
  return { ok: true, message: "تم تحديث بيانات الدخول. استخدم البيانات الجديدة في المرة القادمة." };
}

/** الرجوع للبيانات الافتراضية (الافتراضي في الكود أو متغيرات البيئة). */
export function resetOwnerCredentials(currentPassword: string): {
  ok: boolean;
  message: string;
} {
  if (!verifyActivePassword(String(currentPassword ?? ""))) {
    return { ok: false, message: "كلمة السر الحالية غير صحيحة." };
  }
  if (!hasCustomOwnerCredentials()) {
    return { ok: true, message: "أنت بالفعل على البيانات الافتراضية." };
  }
  if (canUseStorage()) {
    try {
      window.localStorage.removeItem(OWNER_CREDENTIALS_KEY);
      dispatchEventSafe(OWNER_CREDENTIALS_UPDATED_EVENT);
    } catch {
      return { ok: false, message: "تعذّر تحديث التخزين المحلي." };
    }
  }
  return { ok: true, message: "تمت استعادة بيانات الدخول الافتراضية." };
}

function readSession(): OwnerSession | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(OWNER_SESSION_KEY);
    if (!raw) return null;
    if (raw === "1") {
      // جلسة قديمة (بدون تاريخ انتهاء) — نعتبرها منتهية لأسباب أمنية.
      window.localStorage.removeItem(OWNER_SESSION_KEY);
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<OwnerSession> | null;
    if (
      !parsed ||
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }
    const at =
      typeof parsed.at === "number" && Number.isFinite(parsed.at)
        ? parsed.at
        : parsed.exp - OWNER_SESSION_TTL_MS;
    return { at, exp: parsed.exp };
  } catch {
    return null;
  }
}

function readLock(): OwnerLock {
  if (!canUseStorage()) return { attempts: 0, until: 0 };
  try {
    const raw = window.localStorage.getItem(OWNER_LOCK_KEY);
    if (!raw) return { attempts: 0, until: 0 };
    const parsed = JSON.parse(raw) as Partial<OwnerLock> | null;
    const attempts = Math.max(0, Math.floor(Number(parsed?.attempts) || 0));
    const until = Math.max(0, Number(parsed?.until) || 0);
    if (until > 0 && until <= Date.now()) {
      return { attempts: 0, until: 0 };
    }
    return {
      attempts: Number.isFinite(attempts) ? attempts : 0,
      until: Number.isFinite(until) ? until : 0,
    };
  } catch {
    return { attempts: 0, until: 0 };
  }
}

function writeLock(lock: OwnerLock): void {
  if (!canUseStorage()) return;
  try {
    const safeLock: OwnerLock = {
      attempts: Math.max(0, Math.floor(Number(lock.attempts) || 0)),
      until: Math.max(0, Number(lock.until) || 0),
    };
    window.localStorage.setItem(OWNER_LOCK_KEY, JSON.stringify(safeLock));
  } catch {
    // تجاهل أخطاء امتلاء التخزين أو القيود المحلية
  }
}

/** كم بقي من وقت القفل (مللي ثانية). 0 = غير مقفول. */
export function getOwnerLockRemaining(): number {
  const lock = readLock();
  const remaining = lock.until - Date.now();
  return remaining > 0 ? remaining : 0;
}

/** عدد المحاولات الفاشلة الحالية. */
export function getOwnerFailedAttempts(): number {
  return readLock().attempts;
}

export function loginOwner(username: string, password: string): boolean {
  if (getOwnerLockRemaining() > 0) return false;

  const cleanUser = typeof username === "string" ? username.trim() : "";
  const cleanPass = typeof password === "string" ? password : "";
  const ok = cleanUser === getActiveUsername() && verifyActivePassword(cleanPass);

  if (!ok) {
    const lock = readLock();
    const attempts = lock.attempts + 1;
    const locked = attempts >= OWNER_MAX_ATTEMPTS;
    writeLock({
      attempts: locked ? 0 : attempts,
      until: locked ? Date.now() + OWNER_LOCK_MS : 0,
    });
    return false;
  }

  writeLock({ attempts: 0, until: 0 });
  if (canUseStorage()) {
    try {
      const now = Date.now();
      const session: OwnerSession = { at: now, exp: now + OWNER_SESSION_TTL_MS };
      window.localStorage.setItem(OWNER_SESSION_KEY, JSON.stringify(session));
      dispatchSessionEvent();
    } catch {
      // تجاهل أخطاء امتلاء التخزين أو القيود المحلية
    }
  }
  return true;
}

export function logoutOwner(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(OWNER_SESSION_KEY);
    dispatchSessionEvent();
  } catch {
    // تجاهل أخطاء التخزين
  }
}

export function isOwnerLoggedIn(): boolean {
  const session = readSession();
  if (!session) return false;
  if (session.exp <= Date.now()) {
    if (canUseStorage()) {
      try {
        window.localStorage.removeItem(OWNER_SESSION_KEY);
        dispatchSessionEvent();
      } catch {
        // تجاهل أخطاء التخزين
      }
    }
    return false;
  }
  return true;
}

/** الوقت المتبقي في الجلسة (مللي ثانية). */
export function getOwnerSessionRemaining(): number {
  const session = readSession();
  if (!session) return 0;
  const remaining = session.exp - Date.now();
  return remaining > 0 ? remaining : 0;
}
