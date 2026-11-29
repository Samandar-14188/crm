import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id: studentId }] = await Promise.all([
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
        { error: "Guruhga biriktirish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const groupId = typeof body?.groupId === "string" ? body.groupId.trim() : "";
    const rawDiscount = Number(body?.discountPercent ?? 0);

    if (!groupId) {
      return NextResponse.json(
        { error: "Guruh tanlanishi shart" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(rawDiscount) || rawDiscount < 0 || rawDiscount > 100) {
      return NextResponse.json(
        { error: "Chegirma 0% dan 100% gacha bo'lishi kerak" },
        { status: 400 }
      );
    }

    const discountPercent = Math.trunc(rawDiscount);

    const [student, group] = await Promise.all([
      prisma.student.findFirst({
        where: { id: studentId, ...withTenant(tenant.id) },
        select: { id: true, branchId: true, fullName: true },
      }),
      prisma.group.findFirst({
        where: { id: groupId, isActive: true, ...withTenant(tenant.id) },
        select: { id: true, branchId: true, name: true },
      }),
    ]);

    if (!student) {
      return NextResponse.json(
        { error: "O'quvchi topilmadi" },
        { status: 404 }
      );
    }

    if (!group) {
      return NextResponse.json(
        { error: "Guruh topilmadi" },
        { status: 404 }
      );
    }

    if (student.branchId !== group.branchId) {
      return NextResponse.json(
        { error: "O'quvchi va guruh bir filialda bo'lishi kerak" },
        { status: 400 }
      );
    }

    const existing = await prisma.enrollment.findUnique({
      where: {
        studentId_groupId: {
          studentId: student.id,
          groupId: group.id,
        },
      },
    });

    if (existing && existing.tenantId !== tenant.id) {
      return NextResponse.json(
        { error: "Ruxsat etilmagan amal" },
        { status: 403 }
      );
    }

    if (existing && existing.isActive) {
      return NextResponse.json(
        { error: `O'quvchi "${group.name}" guruhiga allaqachon biriktirilgan` },
        { status: 409 }
      );
    }

    const enrollment = existing
      ? await prisma.enrollment.update({
          where: { id: existing.id },
          data: {
            isActive: true,
            discountPercent,
            joinedAt: new Date(),
          },
        })
      : await prisma.enrollment.create({
          data: {
            tenantId: tenant.id,
            studentId: student.id,
            groupId: group.id,
            discountPercent,
            isActive: true,
          },
        });

    return NextResponse.json(
      { success: true, enrollment },
      { status: existing ? 200 : 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Enrollment POST error:", error);
    return NextResponse.json(
      { error: "Guruhga biriktirishda xatolik" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id: studentId }] = await Promise.all([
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

    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get("groupId") || "";
    if (!groupId) {
      return NextResponse.json(
        { error: "groupId ko'rsatilishi shart" },
        { status: 400 }
      );
    }

    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId,
        groupId,
        ...withTenant(tenant.id),
      },
      select: { id: true },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "Guruhga biriktirish topilmadi" },
        { status: 404 }
      );
    }

    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: { isActive: false },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Enrollment DELETE error:", error);
    return NextResponse.json(
      { error: "Guruhdan chiqarishda xatolik" },
      { status: 500 }
    );
  }
}
