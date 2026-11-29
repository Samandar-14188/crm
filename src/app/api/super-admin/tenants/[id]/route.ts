import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_PLANS = ["START", "STANDARD", "PRO", "VIP"] as const;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [user, { id }] = await Promise.all([
      getCurrentUser(request),
      context.params,
    ]);

    if (!user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Faqat SUPER_ADMIN ruxsatiga ega" },
        { status: 403 }
      );
    }

    const existing = await prisma.tenant.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "O'quv markaz topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const updateData: {
      isActive?: boolean;
      plan?: string;
      maxStudents?: number;
      subscriptionEndsAt?: Date | null;
    } = {};

    if (typeof body?.isActive === "boolean") {
      updateData.isActive = body.isActive;
    }

    if (typeof body?.plan === "string") {
      const plan = body.plan.trim().toUpperCase();
      if (!VALID_PLANS.includes(plan as (typeof VALID_PLANS)[number])) {
        return NextResponse.json(
          { error: "Noto'g'ri tarif" },
          { status: 400 }
        );
      }
      updateData.plan = plan;
    }

    if (body?.maxStudents !== undefined) {
      const maxStudents = Number(body.maxStudents);
      if (!Number.isInteger(maxStudents) || maxStudents < 1) {
        return NextResponse.json(
          { error: "maxStudents 1 dan katta bo'lishi kerak" },
          { status: 400 }
        );
      }
      updateData.maxStudents = maxStudents;
    }

    if (body?.subscriptionEndsAt !== undefined) {
      if (!body.subscriptionEndsAt) {
        updateData.subscriptionEndsAt = null;
      } else {
        const parsed = new Date(`${body.subscriptionEndsAt}T23:59:59.000Z`);
        if (Number.isNaN(parsed.getTime())) {
          return NextResponse.json(
            { error: "Sana formati noto'g'ri" },
            { status: 400 }
          );
        }
        updateData.subscriptionEndsAt = parsed;
      }
    }

    const tenant = await prisma.tenant.update({
      where: { id: existing.id },
      data: updateData,
    });

    return NextResponse.json({ success: true, tenant });
  } catch (error) {
    unstable_rethrow(error);
    console.error("SuperAdmin Tenant PATCH error:", error);
    return NextResponse.json(
      { error: "Markazni yangilashda xatolik" },
      { status: 500 }
    );
  }
}
