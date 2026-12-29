// دخول لوحة صاحب المشروع (المطوّر) — منفصل تمامًا عن /admin.
//
// كيف تغيّر اسم المستخدم والرقم السري؟
// 1) الطريقة الآمنة (المفضلة): أنشئ ملف `.env.local` في جذر المشروع وضع فيه:
// NEXT_PUBLIC_OWNER_USERNAME=اسم_المستخدم_الجديد
// NEXT_PUBLIC_OWNER_PASSWORD=رقم_سري_قوي_جدا
// ثم أعد تشغيل السيرفر (npm run dev / npm run build).
// 2) أو عدّل القيم الافتراضية هنا مباشرة (OWNER_USERNAME_DEFAULT / OWNER_PASSWORD_DEFAULT).
//
// ملاحظات أمان مهمة:
// - هذه حماية على مستوى الواجهة (client-side) لأن المشروع حاليًا يخزّن كل شيء في المتصفح.
// عند الانتقال لاستضافة كاملة مع قاعدة بيانات، انقل التحقق إلى API route + جلسة HttpOnly cookie.
// - الجلسة تنتهي تلقائيًا بعد OWNER_SESSION_TTL_MS (12 ساعة).
// - بعد 5 محاولات فاشلة يتم قفل الدخول 5 دقائق.

const OWNER_USERNAME_DEFAULT = "mo-tag66";
const OWNER_PASSWORD_DEFAULT = "moha01014235609";

const OWNER_USERNAME =
  process.env.NEXT_PUBLIC_OWNER_USERNAME?.trim() || OWNER_USERNAME_DEFAULT;
const OWNER_PASSWORD =
  process.env.NEXT_PUBLIC_OWNER_PASSWORD || OWNER_PASSWORD_DEFAULT;

const OWNER_SESSION_KEY = "bebo_owner_session_v1";
const OWNER_LOCK_KEY = "bebo_owner_lock_v1";

export const OWNER_SESSION_UPDATED_EVENT = "owner-session-updated";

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

function dispatchSessionEvent(): void {
  if (!canUseStorage()) return;
  try {
    window.dispatchEvent(new Event(OWNER_SESSION_UPDATED_EVENT));
  } catch {
    // تجاهل أخطاء البيئة
  }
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
  const ok = cleanUser === OWNER_USERNAME && cleanPass === OWNER_PASSWORD;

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
