import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { PaymentMethod, Prisma } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { normalizeMonthStr } from "@/lib/salaries";
import { formatMoney } from "@/lib/format";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const ALLOWED_METHODS: PaymentMethod[] = ["CASH", "CARD", "TRANSFER"];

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

    // Faqat OWNER va ADMIN oylik to'lashi mumkin
    if (user.role !== "OWNER" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Oylik to'lash uchun OWNER yoki ADMIN huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
    const teacherId = typeof body?.teacherId === "string" ? body.teacherId.trim() : "";
    const methodRaw = typeof body?.method === "string" ? body.method.trim() : "CASH";
    const month = normalizeMonthStr(
      typeof body?.month === "string" ? body.month : undefined
    );
    const description =
      typeof body?.description === "string" && body.description.trim()
        ? body.description.trim()
        : `${month} oyi uchun oylik`;

    if (!branchId || !teacherId) {
      return NextResponse.json(
        { error: "Filial va o'qituvchi tanlanishi shart" },
        { status: 400 }
      );
    }

    if (!ALLOWED_METHODS.includes(methodRaw as PaymentMethod)) {
      return NextResponse.json(
        { error: "To'lov usuli CASH, CARD yoki TRANSFER bo'lishi kerak" },
        { status: 400 }
      );
    }
    const method = methodRaw as PaymentMethod;

    const numericAmount = Number(body?.amount);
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

    const [branch, teacher] = await Promise.all([
      prisma.branch.findFirst({
        where: { id: branchId, ...withTenant(tenant.id) },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: {
          id: teacherId,
          role: "TEACHER",
          isActive: true,
          ...withTenant(tenant.id),
        },
        select: { id: true, fullName: true },
      }),
    ]);

    if (!branch) {
      return NextResponse.json(
        { error: "Filial topilmadi" },
        { status: 404 }
      );
    }

    if (!teacher) {
      return NextResponse.json(
        { error: "O'qituvchi topilmadi" },
        { status: 404 }
      );
    }

    const tx = await prisma.transaction.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        userId: teacher.id,
        type: "SALARY",
        method,
        amount: decimalAmount,
        description: `${teacher.fullName} — ${description}`,
      },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: branch.id,
      userId: user.id,
      action: "SALARY_PAY",
      entityType: "Transaction",
      entityId: tx.id,
      details: `${teacher.fullName} — ${formatMoney(Number(decimalAmount))} (${month})`,
    });

    return NextResponse.json(
      {
        success: true,
        transaction: {
          ...tx,
          amount: Number(tx.amount),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Salary pay POST error:", error);
    return NextResponse.json(
      { error: "Oylik to'lashda ichki server xatosi" },
      { status: 500 }
    );
  }
}
