import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { Prisma, StudentStatus } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { prisma } from "@/lib/prisma";
import { getStudentsPageData } from "@/lib/students";
import { parseBirthDateInput } from "@/lib/birthdays";
import { createAuditLog } from "@/lib/audit";

const VALID_STATUSES: StudentStatus[] = ["ACTIVE", "FROZEN", "ARCHIVED"];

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
    const q = searchParams.get("q") || undefined;
    const debtorsOnly = searchParams.get("debtorsOnly") === "true";
    const status = searchParams.get("status") || undefined;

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

    const data = await getStudentsPageData(tenant.id, activeBranch.id, {
      q,
      debtorsOnly,
      status,
    });

    return NextResponse.json(data);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Students GET error:", error);
    return NextResponse.json(
      { error: "O'quvchilarni yuklashda xatolik" },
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
        { error: "O'quvchi qo'shish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const parentPhoneRaw =
      typeof body?.parentPhone === "string" ? body.parentPhone.trim() : "";
    const parentPhone = parentPhoneRaw || null;
    const parsedBirthDate = parseBirthDateInput(body?.birthDate);
    if (parsedBirthDate.error) {
      return NextResponse.json(
        { error: parsedBirthDate.error },
        { status: 400 }
      );
    }
    const birthDate = parsedBirthDate.value;
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
    const groupId = typeof body?.groupId === "string" ? body.groupId.trim() : "";
    const rawStatus = typeof body?.status === "string" ? body.status.trim() : "ACTIVE";
    const status = VALID_STATUSES.includes(rawStatus as StudentStatus)
      ? (rawStatus as StudentStatus)
      : "ACTIVE";

    const rawDiscount = Number(body?.discountPercent ?? 0);
    let discountPercent = Number.isFinite(rawDiscount)
      ? Math.min(100, Math.max(0, Math.trunc(rawDiscount)))
      : 0;
    let customMonthlyPrice: Prisma.Decimal | null = null;
    if (
      body?.customMonthlyPrice !== undefined &&
      body?.customMonthlyPrice !== null &&
      body?.customMonthlyPrice !== ""
    ) {
      const customNum = Number(body.customMonthlyPrice);
      if (!Number.isFinite(customNum) || customNum <= 0) {
        return NextResponse.json(
          { error: "Maxsus oylik narx 0 dan katta bo'lishi kerak" },
          { status: 400 }
        );
      }
      customMonthlyPrice = new Prisma.Decimal(customNum).toDecimalPlaces(2);
      discountPercent = 0;
    }

    if (!fullName || !phone || !branchId) {
      return NextResponse.json(
        { error: "Ism-familiya, telefon va filial majburiy" },
        { status: 400 }
      );
    }

    const branch = await prisma.branch.findFirst({
      where: { id: branchId, ...withTenant(tenant.id) },
      select: { id: true },
    });

    if (!branch) {
      return NextResponse.json(
        { error: "Filial topilmadi yoki ruxsat yo'q" },
        { status: 404 }
      );
    }

    if (status === "ACTIVE") {
      const activeStudentsCount = await prisma.student.count({
        where: {
          ...withTenant(tenant.id),
          status: "ACTIVE",
        },
      });
      if (activeStudentsCount >= tenant.maxStudents) {
        return NextResponse.json(
          { error: "Tarif limitiga yetdingiz, tarifni oshiring" },
          { status: 403 }
        );
      }
    }

    let validGroupId: string | null = null;
    if (groupId) {
      const group = await prisma.group.findFirst({
        where: {
          id: groupId,
          branchId: branch.id,
          isActive: true,
          ...withTenant(tenant.id),
        },
        select: { id: true },
      });

      if (!group) {
        return NextResponse.json(
          { error: "Tanlangan guruh ushbu filialda topilmadi" },
          { status: 404 }
        );
      }
      validGroupId = group.id;
    }

    const initialBalanceRaw = body?.balance;
    let initialBalance = new Prisma.Decimal(0);
    if (
      initialBalanceRaw !== undefined &&
      initialBalanceRaw !== null &&
      initialBalanceRaw !== ""
    ) {
      const parsed = Number(initialBalanceRaw);
      if (!Number.isFinite(parsed)) {
        return NextResponse.json(
          { error: "Boshlang'ich balans noto'g'ri" },
          { status: 400 }
        );
      }
      initialBalance = new Prisma.Decimal(parsed).toDecimalPlaces(2);
    }

    const student = await prisma.$transaction(async (tx) => {
      const created = await tx.student.create({
        data: {
          tenantId: tenant.id,
          branchId: branch.id,
          fullName,
          phone,
          parentPhone,
          birthDate,
          balance: initialBalance,
          status,
        },
      });

      if (validGroupId) {
        await tx.enrollment.create({
          data: {
            tenantId: tenant.id,
            studentId: created.id,
            groupId: validGroupId,
            discountPercent,
            customMonthlyPrice,
            isActive: true,
          },
        });
      }

      return created;
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: branch.id,
      userId: user.id,
      action: "STUDENT_CREATE",
      entityType: "Student",
      entityId: student.id,
      details: `${student.fullName} (${student.phone})`,
    });

    return NextResponse.json(
      {
        success: true,
        student: {
          id: student.id,
          fullName: student.fullName,
          phone: student.phone,
          parentPhone: student.parentPhone,
          birthDate: student.birthDate
            ? student.birthDate.toISOString().slice(0, 10)
            : null,
          balance: Number(student.balance),
          status: student.status,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Student POST error:", error);
    return NextResponse.json(
      { error: "O'quvchi yaratishda server xatosi" },
      { status: 500 }
    );
  }
}
