
const OWNER_USERNAME = "mo-tag66";
const OWNER_PASSWORD = "moha01014235609";

const OWNER_SESSION_KEY = "bebo_owner_session_v1";

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loginOwner(username: string, password: string): boolean {
  if (username.trim() !== OWNER_USERNAME || password !== OWNER_PASSWORD) return false;
  if (canUseStorage()) {
    window.localStorage.setItem(OWNER_SESSION_KEY, "1");
    window.dispatchEvent(new Event("owner-session-updated"));
  }
  return true;
}

export function logoutOwner(): void {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(OWNER_SESSION_KEY);
  window.dispatchEvent(new Event("owner-session-updated"));
}

export function isOwnerLoggedIn(): boolean {
  if (!canUseStorage()) return false;
  return window.localStorage.getItem(OWNER_SESSION_KEY) === "1";
}