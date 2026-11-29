import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { StudentStatus } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseBirthDateInput } from "@/lib/birthdays";
import { createAuditLog } from "@/lib/audit";

const VALID_STATUSES: StudentStatus[] = ["ACTIVE", "FROZEN", "ARCHIVED"];

export async function PATCH(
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
        { error: "O'quvchini tahrirlash uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existing = await prisma.student.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: { id: true, branchId: true, status: true, fullName: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "O'quvchi topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const updateData: {
      fullName?: string;
      phone?: string;
      parentPhone?: string | null;
      birthDate?: Date | null;
      status?: StudentStatus;
    } = {};

    if (typeof body?.fullName === "string") {
      const trimmed = body.fullName.trim();
      if (!trimmed) {
        return NextResponse.json(
          { error: "Ism-familiya bo'sh bo'lishi mumkin emas" },
          { status: 400 }
        );
      }
      updateData.fullName = trimmed;
    }

    if (typeof body?.phone === "string") {
      const trimmed = body.phone.trim();
      if (!trimmed) {
        return NextResponse.json(
          { error: "Telefon raqami bo'sh bo'lishi mumkin emas" },
          { status: 400 }
        );
      }
      updateData.phone = trimmed;
    }

    if (body?.parentPhone !== undefined) {
      updateData.parentPhone =
        typeof body.parentPhone === "string" && body.parentPhone.trim()
          ? body.parentPhone.trim()
          : null;
    }

    if (body?.birthDate !== undefined) {
      const parsed = parseBirthDateInput(body.birthDate);
      if (parsed.error) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      updateData.birthDate = parsed.value;
    }

    if (typeof body?.status === "string") {
      if (!VALID_STATUSES.includes(body.status as StudentStatus)) {
        return NextResponse.json(
          { error: "Noto'g'ri o'quvchi holati" },
          { status: 400 }
        );
      }
      updateData.status = body.status as StudentStatus;
    }

    const updated = await prisma.student.update({
      where: { id: existing.id },
      data: updateData,
      select: {
        id: true,
        fullName: true,
        phone: true,
        parentPhone: true,
        birthDate: true,
        balance: true,
        status: true,
      },
    });

    const statusChanged =
      updateData.status !== undefined && updateData.status !== existing.status;

    await createAuditLog({
      tenantId: tenant.id,
      branchId: existing.branchId,
      userId: user.id,
      action: statusChanged ? "STUDENT_STATUS_CHANGE" : "STUDENT_UPDATE",
      entityType: "Student",
      entityId: updated.id,
      details: statusChanged
        ? `${updated.fullName}: ${existing.status} -> ${updated.status}`
        : `${updated.fullName} ma'lumotlari yangilandi`,
    });

    return NextResponse.json({
      success: true,
      student: {
        ...updated,
        birthDate: updated.birthDate
          ? updated.birthDate.toISOString().slice(0, 10)
          : null,
        balance: Number(updated.balance),
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Student PATCH error:", error);
    return NextResponse.json(
      { error: "O'quvchini yangilashda xatolik" },
      { status: 500 }
    );
  }
}
