import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { Prisma } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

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
        { error: "A'zolikni tahrirlash uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existing = await prisma.enrollment.findFirst({
      where: { id, ...withTenant(tenant.id) },
      include: {
        student: { select: { fullName: true, branchId: true } },
        group: { select: { name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Guruhga a'zolik topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    let discountPercent = existing.discountPercent;
    let customMonthlyPrice: Prisma.Decimal | null = existing.customMonthlyPrice;

    if (body?.customMonthlyPrice !== undefined) {
      if (body.customMonthlyPrice === null || body.customMonthlyPrice === "") {
        customMonthlyPrice = null;
      } else {
        const num = Number(body.customMonthlyPrice);
        if (!Number.isFinite(num) || num <= 0) {
          return NextResponse.json(
            { error: "Maxsus oylik narx 0 dan katta bo'lishi kerak" },
            { status: 400 }
          );
        }
        customMonthlyPrice = new Prisma.Decimal(num).toDecimalPlaces(2);
        discountPercent = 0;
      }
    }

    if (body?.discountPercent !== undefined && customMonthlyPrice === null) {
      const rawDiscount = Number(body.discountPercent);
      if (!Number.isFinite(rawDiscount) || rawDiscount < 0 || rawDiscount > 100) {
        return NextResponse.json(
          { error: "Chegirma 0% dan 100% gacha bo'lishi kerak" },
          { status: 400 }
        );
      }
      discountPercent = Math.trunc(rawDiscount);
    }

    const updated = await prisma.enrollment.update({
      where: { id: existing.id },
      data: {
        discountPercent,
        customMonthlyPrice,
      },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: existing.student.branchId,
      userId: user.id,
      action: "ENROLLMENT_UPDATE",
      entityType: "Enrollment",
      entityId: updated.id,
      details: `${existing.student.fullName} • ${existing.group.name} (${
        customMonthlyPrice !== null
          ? `Maxsus narx: ${Number(customMonthlyPrice)} so'm`
          : `Chegirma: ${discountPercent}%`
      })`,
    });

    return NextResponse.json({
      success: true,
      enrollment: {
        id: updated.id,
        discountPercent: updated.discountPercent,
        customMonthlyPrice: updated.customMonthlyPrice
          ? Number(updated.customMonthlyPrice)
          : null,
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Enrollment PATCH error:", error);
    return NextResponse.json(
      { error: "A'zolikni yangilashda xatolik" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
        { error: "Guruhdan chiqarish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existing = await prisma.enrollment.findFirst({
      where: { id, ...withTenant(tenant.id) },
      include: {
        student: { select: { fullName: true, branchId: true } },
        group: { select: { name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Guruhga a'zolik topilmadi" },
        { status: 404 }
      );
    }

    await prisma.enrollment.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: existing.student.branchId,
      userId: user.id,
      action: "ENROLLMENT_REMOVE",
      entityType: "Enrollment",
      entityId: existing.id,
      details: `${existing.student.fullName} "${existing.group.name}" guruhidan chiqarildi`,
    });

    return NextResponse.json({
      success: true,
      message: "O'quvchi guruhdan chiqarildi",
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Enrollment DELETE error:", error);
    return NextResponse.json(
      { error: "Guruhdan chiqarishda xatolik" },
      { status: 500 }
    );
  }
}
