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
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function normalizeTicketId(raw: string): string {
  return raw.trim().toUpperCase().replace(/^#/, "");
}

export function getAllTickets(): Record<string, Ticket> {
  if (!canUseStorage()) return INITIAL_TICKETS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_TICKETS));
      return INITIAL_TICKETS;
    }
    const parsed = JSON.parse(raw) as Record<string, Ticket>;
    if (!parsed || typeof parsed !== "object") return INITIAL_TICKETS;
    const normalized: Record<string, Ticket> = {};
    for (const [k, v] of Object.entries(parsed)) {
      normalized[k] = {
        ...v,
        branchId: v.branchId || "BR-01",
      };
    }
    return normalized;
  } catch {
    return INITIAL_TICKETS;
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
  const existing = all[cleanId];
  const ticket: Ticket = {
    ...existing,
    ...input,
    id: cleanId,
    branchId: input.branchId || existing?.branchId || "BR-01",
    updatedAt: input.updatedAt ?? new Date().toISOString().slice(0, 10),
  };
  all[cleanId] = ticket;
  if (canUseStorage()) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event("tickets-updated"));
  }
  return ticket;
}

export function deleteStoredTicket(id: string): void {
  const cleanId = normalizeTicketId(id);
  const all = getAllTickets();
  if (!(cleanId in all)) return;
  delete all[cleanId];
  if (canUseStorage()) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event("tickets-updated"));
  }
}
