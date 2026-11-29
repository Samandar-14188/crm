import { prisma } from "./prisma";
import { formatMoney } from "./format";
import { DAY_SHORT_MAP } from "./schedule-utils";
import {
  normalizeTelegramPhone,
  sendTelegramMessage,
  type TelegramUpdate,
} from "./telegram";

const ATTENDANCE_LABELS: Record<string, string> = {
  PRESENT: "✅ Keldi",
  ABSENT: "❌ Kelmadi",
  EXCUSED: "📝 Sababli",
};

const CONTACT_KEYBOARD = {
  keyboard: [[{ text: "📱 Telefon raqamni yuborish", request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};

const MAIN_MENU_KEYBOARD = {
  keyboard: [
    [{ text: "💰 Balansim" }, { text: "📅 Dars jadvalim" }],
    [{ text: "✅ Oxirgi davomat" }],
  ],
  resize_keyboard: true,
};

/**
 * Webhook hamda lokal polling (scripts/bot-dev.ts) uchun umumiy Telegram update qayta ishlovchisi.
 */
export async function handleTelegramUpdate(update: TelegramUpdate) {
  const message = update.message;
  if (!message) return;

  const chatId = String(message.chat.id);
  const text = message.text?.trim() || "";

  // 1. /start komandasi
  if (text === "/start" || text.startsWith("/start ")) {
    await sendTelegramMessage(
      chatId,
      "Assalomu alaykum! Ma'lumotlaringizni ko'rish va xabarnoma olish uchun telefon raqamingizni yuboring 👇",
      CONTACT_KEYBOARD
    );
    return;
  }

  // 2. Kontakt yuborilganda -> telefon bo'yicha o'quvchilarni topib chatId saqlash
  if (message.contact?.phone_number) {
    const normalized = normalizeTelegramPhone(message.contact.phone_number);
    const last9 = normalized.replace(/\D/g, "").slice(-9);

    const matchedStudents = await prisma.student.findMany({
      where: {
        OR: [
          { phone: normalized },
          { parentPhone: normalized },
          ...(last9.length === 9
            ? [
                { phone: { endsWith: last9 } },
                { parentPhone: { endsWith: last9 } },
              ]
            : []),
        ],
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        parentPhone: true,
        tenant: { select: { name: true } },
      },
    });

    if (matchedStudents.length === 0) {
      await sendTelegramMessage(
        chatId,
        `Kechirasiz, ${normalized} raqami tizimda topilmadi. O'quv markaz ma'muriyatiga murojaat qilib telefon raqamingizni tekshirtiring.`,
        CONTACT_KEYBOARD
      );
      return;
    }

    const matchesPhone = (candidate: string | null) => {
      if (!candidate) return false;
      if (candidate === normalized) return true;
      return last9.length === 9 && candidate.endsWith(last9);
    };

    const studentIdsToUpdate = matchedStudents
      .filter((s) => matchesPhone(s.phone))
      .map((s) => s.id);
    const parentIdsToUpdate = matchedStudents
      .filter((s) => matchesPhone(s.parentPhone))
      .map((s) => s.id);

    await Promise.all([
      studentIdsToUpdate.length > 0
        ? prisma.student.updateMany({
            where: { id: { in: studentIdsToUpdate } },
            data: { telegramChatId: chatId },
          })
        : Promise.resolve(),
      parentIdsToUpdate.length > 0
        ? prisma.student.updateMany({
            where: { id: { in: parentIdsToUpdate } },
            data: { parentTelegramChatId: chatId },
          })
        : Promise.resolve(),
    ]);

    const namesList = matchedStudents
      .map((s) => `• ${s.fullName} (${s.tenant.name})`)
      .join("\n");

    await sendTelegramMessage(
      chatId,
      `✅ Muvaffaqiyatli ulandi!\n\nBiriktirilgan o'quvchilar:\n${namesList}\n\nQuyidagi menyudan kerakli bo'limni tanlang:`,
      MAIN_MENU_KEYBOARD
    );
    return;
  }

  // 3. Menyu tugmalari
  if (text === "💰 Balansim" || text === "Balansim") {
    const students = await prisma.student.findMany({
      where: {
        OR: [{ telegramChatId: chatId }, { parentTelegramChatId: chatId }],
      },
      select: {
        fullName: true,
        balance: true,
        status: true,
        branch: { select: { name: true } },
      },
    });

    if (students.length === 0) {
      await sendTelegramMessage(
        chatId,
        "Sizning Telegram hisobingiz hali o'quvchiga ulanmagan. /start bosib telefon raqamingizni yuboring.",
        CONTACT_KEYBOARD
      );
      return;
    }

    const lines = students.map((s) => {
      const bal = Number(s.balance);
      const statusIcon = bal < 0 ? "🔴 Qarzdor" : "🟢 Musbat";
      return `👤 ${s.fullName} (${s.branch.name})\n   Balans: ${formatMoney(bal)} (${statusIcon})`;
    });

    await sendTelegramMessage(
      chatId,
      `💰 Joriy balans:\n\n${lines.join("\n\n")}`,
      MAIN_MENU_KEYBOARD
    );
    return;
  }

  if (text === "📅 Dars jadvalim" || text === "Dars jadvalim") {
    const students = await prisma.student.findMany({
      where: {
        OR: [{ telegramChatId: chatId }, { parentTelegramChatId: chatId }],
      },
      select: {
        fullName: true,
        enrollments: {
          where: { isActive: true },
          include: {
            group: {
              include: {
                course: { select: { name: true } },
                room: { select: { name: true } },
                teacher: { select: { fullName: true } },
              },
            },
          },
        },
      },
    });

    if (students.length === 0) {
      await sendTelegramMessage(
        chatId,
        "Sizning Telegram hisobingiz hali o'quvchiga ulanmagan. /start bosib telefon raqamingizni yuboring.",
        CONTACT_KEYBOARD
      );
      return;
    }

    const blocks = students.map((s) => {
      if (s.enrollments.length === 0) {
        return `👤 ${s.fullName}: Hozircha faol guruhlarga biriktirilmagan.`;
      }
      const groupLines = s.enrollments.map((e) => {
        const g = e.group;
        const days = g.daysOfWeek
          .map((d) => DAY_SHORT_MAP[d] ?? String(d))
          .join(", ");
        return `  📚 ${g.name} (${g.course.name})\n     Kunlar: ${days}\n     Vaqt: ${g.startTime}–${g.endTime} | Xona: ${g.room.name}\n     O'qituvchi: ${g.teacher.fullName}`;
      });
      return `👤 ${s.fullName}:\n${groupLines.join("\n")}`;
    });

    await sendTelegramMessage(
      chatId,
      `📅 Dars jadvali:\n\n${blocks.join("\n\n")}`,
      MAIN_MENU_KEYBOARD
    );
    return;
  }

  if (text === "✅ Oxirgi davomat" || text === "Oxirgi davomat") {
    const students = await prisma.student.findMany({
      where: {
        OR: [{ telegramChatId: chatId }, { parentTelegramChatId: chatId }],
      },
      select: {
        fullName: true,
        attendances: {
          orderBy: { date: "desc" },
          take: 5,
          include: {
            group: { select: { name: true } },
          },
        },
      },
    });

    if (students.length === 0) {
      await sendTelegramMessage(
        chatId,
        "Sizning Telegram hisobingiz hali o'quvchiga ulanmagan. /start bosib telefon raqamingizni yuboring.",
        CONTACT_KEYBOARD
      );
      return;
    }

    const blocks = students.map((s) => {
      if (s.attendances.length === 0) {
        return `👤 ${s.fullName}: Hozircha davomat qaydlari yo'q.`;
      }
      const attLines = s.attendances.map((a) => {
        const dateStr = a.date.toISOString().slice(0, 10);
        const label = ATTENDANCE_LABELS[a.status] ?? a.status;
        return `  • ${dateStr} | ${a.group.name} — ${label}`;
      });
      return `👤 ${s.fullName}:\n${attLines.join("\n")}`;
    });

    await sendTelegramMessage(
      chatId,
      `✅ Oxirgi 5 ta davomat natijasi:\n\n${blocks.join("\n\n")}`,
      MAIN_MENU_KEYBOARD
    );
    return;
  }

  // Noma'lum xabar
  await sendTelegramMessage(
    chatId,
    "Kerakli bo'limni pastdagi menyudan tanlang 👇",
    MAIN_MENU_KEYBOARD
  );
}
