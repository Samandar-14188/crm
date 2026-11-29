import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { PaymentMethod } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { formatDateTimeTashkent, formatMoney } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/lib/telegram";

const METHOD_UZ_LABELS: Record<PaymentMethod, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  TRANSFER: "O'tkazma",
  PAYME: "Payme",
  CLICK: "Click",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id }] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
      context.params,
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    if (user.role === "TEACHER") {
      return NextResponse.json(
        { error: "Chek yuborish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const tx = await prisma.transaction.findFirst({
      where: {
        id,
        type: "INCOME",
        ...withTenant(tenant.id),
      },
      select: {
        id: true,
        amount: true,
        method: true,
        createdAt: true,
        branch: { select: { name: true } },
        student: {
          select: {
            fullName: true,
            balance: true,
            telegramChatId: true,
            parentTelegramChatId: true,
          },
        },
      },
    });

    if (!tx || !tx.student) {
      return NextResponse.json(
        { error: "To'lov cheki topilmadi" },
        { status: 404 }
      );
    }

    const chatIds = Array.from(
      new Set(
        [tx.student.parentTelegramChatId, tx.student.telegramChatId].filter(
          (cid): cid is string => Boolean(cid)
        )
      )
    );

    if (chatIds.length === 0) {
      return NextResponse.json({
        ok: false,
        warning:
          "O'quvchi yoki ota-onaning Telegram hisobi hali botga ulanmagan.",
      });
    }

    if (!process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      return NextResponse.json({
        ok: false,
        warning:
          "TELEGRAM_BOT_TOKEN sozlanmagan. Telegram chek yuborilmadi.",
      });
    }

    const receiptNo = tx.id.slice(-8).toUpperCase();
    const methodLabel = METHOD_UZ_LABELS[tx.method] ?? tx.method;
    const dateLabel = formatDateTimeTashkent(tx.createdAt);

    const receiptText =
      `🧾 ELEKTRON TO'LOV CHEKI\n\n` +
      `🏫 Markaz: ${tenant.name}\n` +
      `📍 Filial: ${tx.branch.name}\n` +
      `🔢 Chek №: ${receiptNo}\n` +
      `👤 O'quvchi: ${tx.student.fullName}\n` +
      `💰 Summa: ${formatMoney(Number(tx.amount))}\n` +
      `💳 Usul: ${methodLabel}\n` +
      `📅 Sana: ${dateLabel}\n` +
      `📊 Qoldiq balans: ${formatMoney(Number(tx.student.balance))}`;

    const results = await Promise.all(
      chatIds.map((cid) => sendTelegramMessage(cid, receiptText))
    );
    const sentCount = results.filter(Boolean).length;

    if (sentCount === 0) {
      return NextResponse.json({
        ok: false,
        warning: "Telegram orqali chek yuborishda muammo yuz berdi.",
      });
    }

    return NextResponse.json({
      ok: true,
      sentCount,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Telegram receipt POST error:", error);
    return NextResponse.json(
      { error: "Telegram chek yuborishda xatolik" },
      { status: 500 }
    );
  }
}
