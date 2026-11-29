import { prisma } from "@/lib/prisma";
import { withTenant } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { sendTelegramMessage } from "@/lib/telegram";

export interface DebtRemindersResult {
  totalDebtorsWithTelegram: number;
  sentStudentsCount: number;
  sentMessagesCount: number;
}

/**
 * Balansi manfiy (< 0) va Telegrami ulangan o'quvchi/ota-onalarga eslatma yuboradi.
 */
export async function sendDebtReminders(options: {
  tenantId?: string;
  branchId?: string;
}): Promise<DebtRemindersResult> {
  const debtors = await prisma.student.findMany({
    where: {
      ...(options.tenantId
        ? withTenant(options.tenantId)
        : { tenant: { isActive: true } }),
      ...(options.branchId ? { branchId: options.branchId } : {}),
      status: { not: "ARCHIVED" },
      balance: { lt: 0 },
      OR: [
        { telegramChatId: { not: null } },
        { parentTelegramChatId: { not: null } },
      ],
    },
    select: {
      id: true,
      fullName: true,
      balance: true,
      telegramChatId: true,
      parentTelegramChatId: true,
      tenant: { select: { name: true } },
      branch: { select: { name: true } },
    },
  });

  let sentStudentsCount = 0;
  let sentMessagesCount = 0;

  for (const student of debtors) {
    const debtFormatted = formatMoney(Math.abs(Number(student.balance)));
    const text = [
      "💳 To'lov eslatmasi",
      "",
      "Hurmatli ota-ona / o'quvchi!",
      `${student.tenant.name} (${student.branch.name}) o'quv markazida ${student.fullName}ning joriy qarzdorligi: ${debtFormatted}.`,
      "",
      "Iltimos, darslar uzluksiz davom etishi uchun to'lovni amalga oshiring. Rahmat!",
    ].join("\n");

    const chatIds = Array.from(
      new Set(
        [student.telegramChatId, student.parentTelegramChatId].filter(
          (id): id is string => Boolean(id && id.trim())
        )
      )
    );

    let studentNotified = false;
    for (const chatId of chatIds) {
      const ok = await sendTelegramMessage(chatId, text);
      if (ok) {
        sentMessagesCount += 1;
        studentNotified = true;
      }
    }

    if (studentNotified) {
      sentStudentsCount += 1;
    }
  }

  return {
    totalDebtorsWithTelegram: debtors.length,
    sentStudentsCount,
    sentMessagesCount,
  };
}
