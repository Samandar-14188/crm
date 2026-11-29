import fs from "node:fs";
import path from "node:path";
import { type TelegramUpdate } from "../src/lib/telegram";
import { handleTelegramUpdate } from "../src/lib/telegram-handler";

function loadEnvFallback() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFallback();

async function startPolling() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error(
      "❌ TELEGRAM_BOT_TOKEN .env faylida topilmadi. Botni ishga tushirish uchun token kiriting."
    );
    process.exit(1);
  }

  console.log("🤖 Telegram Bot lokal polling rejimida ishga tushdi...");
  let offset = 0;

  while (true) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=25`
      );
      if (!res.ok) {
        console.warn(`⚠️ getUpdates xatosi: ${res.status}`);
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }

      const data = (await res.json()) as {
        ok: boolean;
        result?: TelegramUpdate[];
      };

      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          offset = Math.max(offset, update.update_id + 1);
          await handleTelegramUpdate(update);
        }
      }
    } catch (error) {
      console.error("❌ Polling xatosi:", error);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

startPolling();
