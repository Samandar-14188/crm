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

    if (user.role === "TEACHER") {
      return NextResponse.json(
        { error: "Filialni tahrirlash uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existing = await prisma.branch.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Filial topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const address =
      typeof body?.address === "string" && body.address.trim()
        ? body.address.trim()
        : null;
    const phone =
      typeof body?.phone === "string" && body.phone.trim()
        ? body.phone.trim()
        : null;
    const workStartHour = Number(body?.workStartHour);
    const workEndHour = Number(body?.workEndHour);

    if (!name) {
      return NextResponse.json(
        { error: "Filial nomi majburiy" },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(workStartHour) ||
      !Number.isInteger(workEndHour) ||
      workStartHour < 0 ||
      workEndHour > 24 ||
      workEndHour <= workStartHour
    ) {
      return NextResponse.json(
        { error: "Ish vaqti noto'g'ri" },
        { status: 400 }
      );
    }

    const branch = await prisma.branch.update({
      where: { id: existing.id },
      data: {
        name,
        address,
        phone,
        workStartHour,
        workEndHour,
      },
    });

    return NextResponse.json({ success: true, branch });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Branch PATCH error:", error);
    return NextResponse.json(
      { error: "Filialni yangilashda xatolik" },
      { status: 500 }
    );
  }
}
