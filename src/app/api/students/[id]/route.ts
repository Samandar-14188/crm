import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { StudentStatus } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseBirthDateInput } from "@/lib/birthdays";
import { createAuditLog } from "@/lib/audit";

const VALID_STATUSES: StudentStatus[] = ["ACTIVE", "FROZEN", "ARCHIVED"];

export async function GET(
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

    const student = await prisma.student.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: {
        id: true,
        branchId: true,
        fullName: true,
        phone: true,
        parentPhone: true,
        birthDate: true,
        telegramChatId: true,
        parentTelegramChatId: true,
        balance: true,
        status: true,
        createdAt: true,
        enrollments: {
          where: { isActive: true },
          select: {
            id: true,
            discountPercent: true,
            customMonthlyPrice: true,
            group: {
              select: {
                id: true,
                name: true,
                startTime: true,
                endTime: true,
                course: {
                  select: { name: true, price: true, lessonsPerMonth: true },
                },
                teacher: { select: { fullName: true } },
              },
            },
          },
        },
        attendances: {
          orderBy: { date: "desc" },
          take: 10,
          select: {
            id: true,
            date: true,
            status: true,
            group: { select: { name: true } },
          },
        },
        transactions: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            type: true,
            method: true,
            amount: true,
            description: true,
            createdAt: true,
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "O'quvchi topilmadi" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      student: {
        id: student.id,
        branchId: student.branchId,
        fullName: student.fullName,
        phone: student.phone,
        parentPhone: student.parentPhone,
        birthDate: student.birthDate
          ? student.birthDate.toISOString().slice(0, 10)
          : null,
        hasTelegram: Boolean(
          student.telegramChatId || student.parentTelegramChatId
        ),
        balance: Number(student.balance),
        status: student.status,
        createdAt: student.createdAt.toISOString(),
        enrollments: student.enrollments.map((e) => ({
          id: e.id,
          discountPercent: e.discountPercent,
          customMonthlyPrice: e.customMonthlyPrice
            ? Number(e.customMonthlyPrice)
            : null,
          groupId: e.group.id,
          groupName: e.group.name,
          courseName: e.group.course.name,
          coursePrice: Number(e.group.course.price),
          lessonsPerMonth: e.group.course.lessonsPerMonth,
          teacherName: e.group.teacher.fullName,
          time: `${e.group.startTime}–${e.group.endTime}`,
        })),
        attendances: student.attendances.map((a) => ({
          id: a.id,
          date: a.date.toISOString().slice(0, 10),
          status: a.status,
          groupName: a.group.name,
        })),
        transactions: student.transactions.map((t) => ({
          id: t.id,
          type: t.type,
          method: t.method,
          amount: Number(t.amount),
          description: t.description,
          createdAt: t.createdAt.toISOString(),
        })),
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Student GET error:", error);
    return NextResponse.json(
      { error: "O'quvchi ma'lumotlarini yuklashda xatolik" },
      { status: 500 }
    );
  }
}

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
