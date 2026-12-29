export type RetentionPeriod = "day" | "week" | "month" | "year" | "all";
export type RetentionMode = "calendar" | "rolling";

export interface TimestampedRecord {
  id?: string;
  createdAt?: string;
  timestamp?: string;
  date?: string;
  [key: string]: unknown;
}

export interface PurgeOptions {
  mode?: RetentionMode;
  timeZone?: string;
  keepInvalidDates?: boolean;
}

const DEFAULT_TIME_ZONE = "Africa/Cairo";

function getRecordTimeMs(item: TimestampedRecord): number | null {
  if (!item || typeof item !== "object") return null;
  const raw = item.createdAt ?? item.timestamp ?? item.date;
  if (raw === undefined || raw === null || raw === "") return null;

  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }

  const text = String(raw).trim();
  if (!text) return null;

  const parsed = Date.parse(text);
  if (Number.isFinite(parsed)) return parsed;

  // محاولة قراءة صيغ YYYY-MM-DD HH:mm:ss الشائعة
  const normalized = text.replace(" ", "T");
  const fallbackParsed = Date.parse(normalized);
  return Number.isFinite(fallbackParsed) ? fallbackParsed : null;
}

function getTimeZoneDateParts(
  ms: number,
  timeZone: string
): { year: number; month: number; day: number; weekday: number } {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    });
    const parts = formatter.formatToParts(new Date(ms));
    const map: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== "literal") map[part.type] = part.value;
    }

    const year = Number(map.year);
    const month = Number(map.month);
    const day = Number(map.day);
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const weekday = weekdayMap[map.weekday ?? ""] ?? new Date(ms).getUTCDay();

    if (
      Number.isFinite(year) &&
      Number.isFinite(month) &&
      Number.isFinite(day)
    ) {
      return { year, month, day, weekday };
    }
  } catch {
    // الرجوع إلى UTC عند عدم توفر المنطقة الزمنية
  }

  const d = new Date(ms);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
  };
}

function getCalendarCutoffMs(
  period: Exclude<RetentionPeriod, "all">,
  nowMs: number,
  timeZone: string
): number {
  const { year, month, day, weekday } = getTimeZoneDateParts(nowMs, timeZone);

  if (period === "day") {
    return Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  }
  if (period === "week") {
    // بداية الأسبوع (السبت في مصر/العالم العربي أو 7 أيام تقويمية)
    const diffFromSaturday = (weekday + 1) % 7;
    return Date.UTC(year, month - 1, day - diffFromSaturday, 0, 0, 0, 0);
  }
  if (period === "month") {
    return Date.UTC(year, month - 1, 1, 0, 0, 0, 0);
  }
  return Date.UTC(year, 0, 1, 0, 0, 0, 0);
}

/**
 * يعيد السجلات المتبقية بعد حذف السجلات الواقعة داخل الفترة المحددة:
 * - day: سجلات اليوم الحالي (أو آخر 24 ساعة في وضع rolling)
 * - week: سجلات الأسبوع الحالي (أو آخر 7 أيام في وضع rolling)
 * - month: سجلات الشهر الحالي (أو آخر 30 يوم في وضع rolling)
 * - year: سجلات السنة الحالية (أو آخر 365 يوم في وضع rolling)
 * - all: مسح الكل
 */
export function purgeRecordsByPeriod<T extends TimestampedRecord>(
  records: T[],
  period: RetentionPeriod,
  nowMs = Date.now(),
  options: PurgeOptions = {}
): { remaining: T[]; deletedCount: number } {
  if (!Array.isArray(records) || records.length === 0) {
    return { remaining: [], deletedCount: 0 };
  }

  if (period === "all") {
    return { remaining: [], deletedCount: records.length };
  }

  const mode: RetentionMode = options.mode ?? "calendar";
  const timeZone = options.timeZone || DEFAULT_TIME_ZONE;
  const keepInvalidDates = options.keepInvalidDates ?? true;

  const rollingDurationMap: Record<Exclude<RetentionPeriod, "all">, number> = {
    day: 24 * 60 * 60 * 1000,
    week: 7 * 24 * 60 * 60 * 1000,
    month: 30 * 24 * 60 * 60 * 1000,
    year: 365 * 24 * 60 * 60 * 1000,
  };

  const cutoff =
    mode === "rolling"
      ? nowMs - rollingDurationMap[period]
      : getCalendarCutoffMs(period, nowMs, timeZone);

  const remaining: T[] = [];
  let deletedCount = 0;

  for (const item of records) {
    const t = getRecordTimeMs(item);
    if (t === null) {
      if (keepInvalidDates) {
        remaining.push(item);
      } else {
        deletedCount += 1;
      }
      continue;
    }

    if (t >= cutoff && t <= nowMs + 60_000) {
      deletedCount += 1;
    } else {
      remaining.push(item);
    }
  }

  return { remaining, deletedCount };
}
