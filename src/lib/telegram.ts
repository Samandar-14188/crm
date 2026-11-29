export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: {
      id: number;
      type: string;
    };
    text?: string;
    contact?: {
      phone_number: string;
      first_name?: string;
      user_id?: number;
    };
  };
}

/**
 * Telefon raqamni +998XXXXXXXXX formatiga keltiradi.
 */
export function normalizeTelegramPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("998")) {
    return `+${digits}`;
  }
  if (raw.trim().startsWith("+")) {
    return `+${digits}`;
  }
  return digits ? `+${digits}` : "";
}

/**
 * Telegram Bot API orqali xabar yuboradi.
 * TELEGRAM_BOT_TOKEN yo'q bo'lsa yoki foydalanuvchi botni bloklagan bo'lsa,
 * xatoni log qiladi va asosiy API jarayonini qulatmaydi.
 */
export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.warn("[Telegram] TELEGRAM_BOT_TOKEN sozlanmagan, xabar yuborilmadi.");
    return false;
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: String(chatId),
          text,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.warn(
        `[Telegram] Xabar yuborilmadi (${res.status}) chatId=${chatId}: ${errBody}`
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error(`[Telegram] Tarmoq xatosi chatId=${chatId}:`, error);
    return false;
  }
}
