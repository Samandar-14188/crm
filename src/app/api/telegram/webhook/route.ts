import { NextResponse } from "next/server";
import { type TelegramUpdate } from "@/lib/telegram";
import { handleTelegramUpdate } from "@/lib/telegram-handler";

export async function POST(request: Request) {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (secret) {
      const headerSecret = request.headers.get(
        "x-telegram-bot-api-secret-token"
      );
      if (headerSecret !== secret) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const update = (await request.json()) as TelegramUpdate;
    await handleTelegramUpdate(update);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook error:", error);
    // Telegram webhook qayta-qayta urinmasligi uchun 200 qaytaramiz
    return NextResponse.json({ ok: true });
  }
}
