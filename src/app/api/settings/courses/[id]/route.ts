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
        { error: "Kursni tahrirlash uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existing = await prisma.course.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: { id: true, branchId: true, name: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Kurs topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const priceNum = Number(body?.price);
    const lessonsPerMonth = Number(body?.lessonsPerMonth);
    const durationMinutes = Number(body?.durationMinutes);

    if (!name) {
      return NextResponse.json(
        { error: "Kurs nomi bo'sh bo'lishi mumkin emas" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      return NextResponse.json(
        { error: "Kurs narxi 0 dan katta bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(lessonsPerMonth) || lessonsPerMonth < 1 || lessonsPerMonth > 60) {
      return NextResponse.json(
        { error: "Oylik darslar soni 1 dan 60 gacha bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 360) {
      return NextResponse.json(
        { error: "Dars davomiyligi 15 dan 360 daqiqagacha bo'lishi kerak" },
        { status: 400 }
      );
    }

    const updated = await prisma.course.update({
      where: { id: existing.id },
      data: {
        name,
        price: new Prisma.Decimal(priceNum).toDecimalPlaces(2),
        lessonsPerMonth,
        durationMinutes,
      },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: existing.branchId,
      userId: user.id,
      action: "COURSE_UPDATE",
      entityType: "Course",
      entityId: updated.id,
      details: `${updated.name} — ${priceNum} so'm`,
    });

    return NextResponse.json({
      success: true,
      course: {
        ...updated,
        price: Number(updated.price),
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Course PATCH error:", error);
    return NextResponse.json(
      { error: "Kursni tahrirlashda xatolik" },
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
        { error: "Kursni o'chirish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existing = await prisma.course.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: { id: true, branchId: true, name: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Kurs topilmadi" },
        { status: 404 }
      );
    }

    const [activeGroupsCount, totalGroupsCount] = await Promise.all([
      prisma.group.count({
        where: { courseId: existing.id, isActive: true, ...withTenant(tenant.id) },
      }),
      prisma.group.count({
        where: { courseId: existing.id, ...withTenant(tenant.id) },
      }),
    ]);

    if (activeGroupsCount > 0) {
      return NextResponse.json(
        {
          error:
            "Avval bu kursdagi guruhlarni o'chiring yoki boshqa kursga o'tkazing",
        },
        { status: 409 }
      );
    }

    if (totalGroupsCount > 0) {
      return NextResponse.json(
        {
          error:
            "Bu kursga bog'langan arxivlangan guruhlar mavjud, shu sababli o'chirib bo'lmaydi",
        },
        { status: 409 }
      );
    }

    await prisma.course.delete({
      where: { id: existing.id },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: existing.branchId,
      userId: user.id,
      action: "COURSE_DELETE",
      entityType: "Course",
      entityId: existing.id,
      details: `${existing.name} o'chirildi`,
    });

    return NextResponse.json({
      success: true,
      message: "Kurs muvaffaqiyatli o'chirildi",
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Course DELETE error:", error);
    return NextResponse.json(
      { error: "Kursni o'chirishda xatolik" },
      { status: 500 }
    );
  }
}
