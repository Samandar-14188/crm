import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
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

    const existing = await prisma.task.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: { id: true, isDone: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Topshiriq topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const isDone =
      typeof body?.isDone === "boolean" ? body.isDone : !existing.isDone;

    const task = await prisma.task.update({
      where: { id: existing.id },
      data: { isDone },
    });

    return NextResponse.json({ success: true, task });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Task PATCH error:", error);
    return NextResponse.json(
      { error: "Topshiriqni yangilashda xatolik" },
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
        { error: "Topshiriqni o'chirish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const deleted = await prisma.task.deleteMany({
      where: { id, ...withTenant(tenant.id) },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Topshiriq topilmadi" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Task DELETE error:", error);
    return NextResponse.json(
      { error: "Topshiriqni o'chirishda xatolik" },
      { status: 500 }
    );
  }
}
