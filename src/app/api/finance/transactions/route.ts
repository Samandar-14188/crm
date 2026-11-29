import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { PaymentMethod, Prisma } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getFinancePageData } from "@/lib/finance";
import { formatDateTimeTashkent, formatMoney } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/lib/telegram";
import { createAuditLog } from "@/lib/audit";

const METHOD_UZ_LABELS: Record<PaymentMethod, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  TRANSFER: "O'tkazma",
  PAYME: "Payme",
  CLICK: "Click",
};

const ALLOWED_METHODS: PaymentMethod[] = [
  "CASH",
  "CARD",
  "TRANSFER",
  "PAYME",
  "CLICK",
];

export async function GET(request: Request) {
  try {
    const [tenant, user] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedBranchId = searchParams.get("branchId");

    const { activeBranch } = await resolveBranchContext(
      tenant.id,
      user.branchId,
      requestedBranchId
    );

    if (!activeBranch) {
      return NextResponse.json(
        { error: "Filial topilmadi" },
        { status: 404 }
      );
    }

    const finance = await getFinancePageData(tenant.id, activeBranch.id);
    return NextResponse.json(finance);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Finance GET error:", error);
    return NextResponse.json(
      { error: "Moliya ma'lumotlarini yuklashda xatolik" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const [tenant, user] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    if (user.role === "TEACHER") {
      return NextResponse.json(
        { error: "Kassa operatsiyalari uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
    const type = typeof body?.type === "string" ? body.type.trim() : "";
    const methodRaw = typeof body?.method === "string" ? body.method.trim() : "CASH";
    const studentId =
      typeof body?.studentId === "string" ? body.studentId.trim() : "";
    const description =
      typeof body?.description === "string" ? body.description.trim() : "";
    const amountRaw = body?.amount;

    if (!branchId) {
      return NextResponse.json(
        { error: "Filial ko'rsatilishi shart" },
        { status: 400 }
      );
    }

    if (type !== "INCOME" && type !== "EXPENSE") {
      return NextResponse.json(
        { error: "Tranzaksiya turi INCOME yoki EXPENSE bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (!ALLOWED_METHODS.includes(methodRaw as PaymentMethod)) {
      return NextResponse.json(
        { error: "To'lov usuli noto'g'ri" },
        { status: 400 }
      );
    }
    const method = methodRaw as PaymentMethod;

    const numericAmount = Number(amountRaw);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return NextResponse.json(
        { error: "Summa 0 dan katta bo'lishi kerak" },
        { status: 400 }
      );
    }

    const decimalAmount = new Prisma.Decimal(numericAmount).toDecimalPlaces(
      2,
      Prisma.Decimal.ROUND_HALF_UP
    );

    if (decimalAmount.lte(0)) {
      return NextResponse.json(
        { error: "Summa 0 dan katta bo'lishi kerak" },
        { status: 400 }
      );
    }

    const branch = await prisma.branch.findFirst({
      where: { id: branchId, ...withTenant(tenant.id) },
      select: { id: true, name: true },
    });

    if (!branch) {
      return NextResponse.json(
        { error: "Filial topilmadi yoki ruxsat yo'q" },
        { status: 404 }
      );
    }

    if (type === "INCOME") {
      if (!studentId) {
        return NextResponse.json(
          { error: "To'lov qabul qilish uchun o'quvchi tanlanishi shart" },
          { status: 400 }
        );
      }

      const txResult = await prisma.$transaction(async (tx) => {
        const student = await tx.student.findFirst({
          where: {
            id: studentId,
            branchId: branch.id,
            ...withTenant(tenant.id),
          },
          select: {
            id: true,
            fullName: true,
            telegramChatId: true,
            parentTelegramChatId: true,
          },
        });

        if (!student) {
          return {
            error: "O'quvchi ushbu filialda topilmadi",
            status: 404 as const,
          };
        }

        const createdTx = await tx.transaction.create({
          data: {
            tenantId: tenant.id,
            branchId: branch.id,
            studentId: student.id,
            userId: user.id,
            type: "INCOME",
            method,
            amount: decimalAmount,
            description: description || "O'quvchi to'lovi",
          },
        });

        const updatedStudent = await tx.student.update({
          where: { id: student.id },
          data: {
            balance: { increment: decimalAmount },
          },
          select: { id: true, balance: true },
        });

        return {
          status: 201 as const,
          transaction: createdTx,
          studentName: student.fullName,
          newBalance: Number(updatedStudent.balance),
          chatIds: Array.from(
            new Set(
              [student.parentTelegramChatId, student.telegramChatId].filter(
                (id): id is string => Boolean(id)
              )
            )
          ),
        };
      });

      if ("error" in txResult) {
        return NextResponse.json(
          { error: txResult.error },
          { status: txResult.status }
        );
      }

      const methodLabel = METHOD_UZ_LABELS[method] ?? method;

      await createAuditLog({
        tenantId: tenant.id,
        branchId: branch.id,
        userId: user.id,
        action: "PAYMENT_INCOME",
        entityType: "Transaction",
        entityId: txResult.transaction.id,
        details: `${txResult.studentName} — ${formatMoney(Number(decimalAmount))} (${methodLabel})`,
      });

      if (txResult.chatIds.length > 0) {
        const receiptNo = txResult.transaction.id.slice(-8).toUpperCase();
        const dateLabel = formatDateTimeTashkent(txResult.transaction.createdAt);
        const receiptText =
          `🧾 ELEKTRON TO'LOV CHEKI\n\n` +
          `🏫 Markaz: ${tenant.name}\n` +
          `📍 Filial: ${branch.name}\n` +
          `🔢 Chek №: ${receiptNo}\n` +
          `👤 O'quvchi: ${txResult.studentName}\n` +
          `💰 Summa: ${formatMoney(Number(decimalAmount))}\n` +
          `💳 Usul: ${methodLabel}\n` +
          `📅 Sana: ${dateLabel}\n` +
          `📊 Qoldiq balans: ${formatMoney(txResult.newBalance)}`;

        await Promise.allSettled(
          txResult.chatIds.map((id) => sendTelegramMessage(id, receiptText))
        );
      }

      return NextResponse.json(
        {
          success: true,
          transaction: {
            ...txResult.transaction,
            amount: Number(txResult.transaction.amount),
          },
          newBalance: txResult.newBalance,
        },
        { status: 201 }
      );
    }

    // EXPENSE
    if (!description) {
      return NextResponse.json(
        { error: "Xarajat sababini (izoh) kiriting" },
        { status: 400 }
      );
    }

    const expenseTx = await prisma.transaction.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        userId: user.id,
        type: "EXPENSE",
        method,
        amount: decimalAmount,
        description,
      },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: branch.id,
      userId: user.id,
      action: "EXPENSE_CREATE",
      entityType: "Transaction",
      entityId: expenseTx.id,
      details: `${description} — ${formatMoney(Number(decimalAmount))}`,
    });

    return NextResponse.json(
      {
        success: true,
        transaction: {
          ...expenseTx,
          amount: Number(expenseTx.amount),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Finance POST error:", error);
    return NextResponse.json(
      { error: "Tranzaksiyani saqlashda ichki server xatosi" },
      { status: 500 }
    );
  }
}
