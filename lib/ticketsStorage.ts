export interface Ticket {
  id: string;
  branchId?: string;
  device: string;
  serialOrImei?: string;
  technicianCode?: string;
  warrantyDays?: number;
  repairCost?: number;
  status: string;
  note: string;
  updatedAt: string;
}

export const STORAGE_KEY = "bebo_masr_tickets_v1";
export const TICKETS_UPDATED_EVENT = "tickets-updated";

export const INITIAL_TICKETS: Record<string, Ticket> = {
  "REP-1024": {
    id: "REP-1024",
    branchId: "BR-01",
    device: "iPhone 13 Pro",
    serialOrImei: "SN-13P-9024",
    technicianCode: "EMP-003",
    warrantyDays: 30,
    repairCost: 0,
    status: "قيد الإصلاح",
    note: "جاري استبدال الشاشة واختبار حساسية اللمس.",
    updatedAt: "2026-03-20",
  },
  "REP-2050": {
    id: "REP-2050",
    branchId: "BR-01",
    device: "Samsung S23 Ultra",
    serialOrImei: "SN-S23-2050",
    technicianCode: "EMP-003",
    warrantyDays: 30,
    repairCost: 0,
    status: "جاهز للاستلام",
    note: "تمت الصيانة بالكامل والجهاز متاح للاستلام من الفرع.",
    updatedAt: "2026-03-21",
  },
};

function canUseStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

function cloneInitialTickets(): Record<string, Ticket> {
  const copy: Record<string, Ticket> = {};
  for (const [key, value] of Object.entries(INITIAL_TICKETS)) {
    copy[key] = { ...value };
  }
  return copy;
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function clampNonNegativeInt(value: unknown, fallback: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(0, Math.floor(n)));
}

function clampNonNegativeNumber(value: unknown, fallback: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(0, n));
}

function normalizeDateString(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, 40);
}

export function normalizeTicketId(raw: string): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toUpperCase().replace(/^#/, "").slice(0, 40);
}

function normalizeTicket(
  key: string,
  raw: unknown,
  existing?: Ticket
): Ticket | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Partial<Ticket>;
  const cleanId = normalizeTicketId(input.id || key);
  if (!cleanId) return null;

  const fallbackDate = new Date().toISOString().slice(0, 10);

  return {
    id: cleanId,
    branchId: sanitizeText(
      input.branchId ?? existing?.branchId,
      "BR-01",
      32
    ),
    device: sanitizeText(
      input.device ?? existing?.device,
      "جهاز غير محدد",
      120
    ),
    serialOrImei: sanitizeText(
      input.serialOrImei ?? existing?.serialOrImei,
      "",
      80
    ),
    technicianCode: sanitizeText(
      input.technicianCode ?? existing?.technicianCode,
      "",
      40
    ),
    warrantyDays: clampNonNegativeInt(
      input.warrantyDays ?? existing?.warrantyDays,
      0,
      3650
    ),
    repairCost: clampNonNegativeNumber(
      input.repairCost ?? existing?.repairCost,
      0,
      10_000_000
    ),
    status: sanitizeText(
      input.status ?? existing?.status,
      "قيد الفحص",
      80
    ),
    note: sanitizeText(input.note ?? existing?.note, "", 600),
    updatedAt: normalizeDateString(
      input.updatedAt ?? existing?.updatedAt,
      fallbackDate
    ),
  };
}

function writeTicketsMap(map: Record<string, Ticket>): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(TICKETS_UPDATED_EVENT));
  } catch {
    // تجاهل أخطاء امتلاء التخزين أو القيود المحلية
  }
}

export function getAllTickets(): Record<string, Ticket> {
  if (!canUseStorage()) return cloneInitialTickets();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = cloneInitialTickets();
      writeTicketsMap(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return cloneInitialTickets();
    }
    const normalized: Record<string, Ticket> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const ticket = normalizeTicket(k, v);
      if (ticket) {
        normalized[ticket.id] = ticket;
      }
    }
    return normalized;
  } catch {
    return cloneInitialTickets();
  }
}

export function getTicketById(id: string): Ticket | null {
  const cleanId = normalizeTicketId(id);
  if (!cleanId) return null;
  const all = getAllTickets();
  return all[cleanId] ?? null;
}

export function saveTicketToStorage(
  input: Omit<Ticket, "updatedAt"> & { updatedAt?: string }
): Ticket {
  const cleanId = normalizeTicketId(input.id);
  const all = getAllTickets();
  const existing = cleanId ? all[cleanId] : undefined;
  const fallbackDate = new Date().toISOString().slice(0, 10);

  const ticket: Ticket = normalizeTicket(
    cleanId,
    {
      ...existing,
      ...input,
      id: cleanId,
      updatedAt: input.updatedAt ?? fallbackDate,
    },
    existing
  ) ?? {
    id: cleanId || "REP-0000",
    branchId: "BR-01",
    device: "جهاز غير محدد",
    status: "قيد الفحص",
    note: "",
    updatedAt: fallbackDate,
  };

  all[ticket.id] = ticket;
  writeTicketsMap(all);
  return ticket;
}

export function deleteStoredTicket(id: string): void {
  const cleanId = normalizeTicketId(id);
  if (!cleanId) return;
  const all = getAllTickets();
  if (!(cleanId in all)) return;
  delete all[cleanId];
  writeTicketsMap(all);
}
