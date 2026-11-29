const DEFAULT_SUPPORT_TELEGRAM = "@educrm_support";
const DEFAULT_SUPPORT_PHONE = "+998 71 200 00 00";

const rawTelegram =
  process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM?.trim() || DEFAULT_SUPPORT_TELEGRAM;

export const SUPPORT_TELEGRAM_USERNAME = rawTelegram
  .replace(/^https?:\/\/t\.me\//i, "")
  .replace(/^@/, "")
  .split(/[/?#]/)[0];

export const SUPPORT_TELEGRAM_HANDLE = `@${SUPPORT_TELEGRAM_USERNAME}`;

export const SUPPORT_PHONE =
  process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim() || DEFAULT_SUPPORT_PHONE;

export function buildSupportTelegramUrl(message?: string): string {
  const baseUrl = `https://t.me/${SUPPORT_TELEGRAM_USERNAME}`;
  if (!message) return baseUrl;
  return `${baseUrl}?text=${encodeURIComponent(message)}`;
}
