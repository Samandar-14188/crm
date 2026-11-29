/**
 * Client va Server uchun umumiy sana va pul formatlash yordamchilari.
 */

export const TASHKENT_TZ = "Asia/Tashkent";

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Platforma egasi",
  OWNER: "Direktor",
  ADMIN: "Administrator",
  TEACHER: "O'qituvchi",
};

export function getRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

export function getHomePathForRole(role?: string | null): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "/super-admin";
    case "OWNER":
      return "/finance";
    case "ADMIN":
      return "/schedule";
    case "TEACHER":
      return "/groups";
    default:
      return "/schedule";
  }
}

export function formatMoney(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const hasDecimals = Math.abs(rounded % 1) > 0.001;
  return `${rounded.toLocaleString("uz-UZ", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })} so'm`;
}

/**
 * Asia/Tashkent vaqt zonasi bo'yicha bugungi sana (YYYY-MM-DD).
 */
export function getTashkentTodayStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TASHKENT_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * YYYY-MM-DD satrini Prisma @db.Date uchun UTC yarim tun Date obyektiga aylantiradi.
 */
export function parseDateOnly(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Asia/Tashkent (UTC+5) bo'yicha bugun va joriy oy uchun UTC vaqt oralig'ini qaytaradi.
 */
export function getTashkentDateRanges() {
  const todayStr = getTashkentTodayStr();
  const [year, month, day] = todayStr.split("-").map(Number);

  // Toshkent UTC+5 -> 00:00 Toshkent = oldingi kun 19:00 UTC
  const offsetMs = 5 * 60 * 60 * 1000;
  const todayStartUtc = new Date(Date.UTC(year, month - 1, day) - offsetMs);
  const tomorrowStartUtc = new Date(todayStartUtc.getTime() + 24 * 60 * 60 * 1000);

  const monthStartUtc = new Date(Date.UTC(year, month - 1, 1) - offsetMs);
  const nextMonthStartUtc = new Date(Date.UTC(year, month, 1) - offsetMs);

  return {
    todayStr,
    todayStartUtc,
    tomorrowStartUtc,
    monthStartUtc,
    nextMonthStartUtc,
  };
}

/**
 * Texnik [att:groupId:date] belgisini UI da toza ko'rsatish uchun olib tashlaydi.
 */
export function formatTransactionDescription(desc: string | null): string {
  if (!desc) return "—";
  return desc.replace(/\s*\[att:[^\]]+\]/g, "").trim() || "—";
}

export function formatDateTimeTashkent(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("uz-UZ", {
    timeZone: TASHKENT_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
