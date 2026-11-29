import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
        { error: "Xona qo'shish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const capacity = Number(body?.capacity ?? 15);

    if (!branchId || !name) {
      return NextResponse.json(
        { error: "Filial va xona nomi majburiy" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      return NextResponse.json(
        { error: "Xona sig'imi 1 dan 500 gacha bo'lishi kerak" },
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

    const room = await prisma.room.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        name,
        capacity,
      },
    });

    return NextResponse.json({ success: true, room }, { status: 201 });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Room POST error:", error);
    return NextResponse.json(
      { error: "Xona yaratishda xatolik" },
      { status: 500 }
    );
  }
}
