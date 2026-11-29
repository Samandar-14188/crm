import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { Prisma } from "@prisma/client";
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
        { error: "Kurs qo'shish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const priceNum = Number(body?.price);
    const lessonsPerMonth = Number(body?.lessonsPerMonth ?? 12);
    const durationMinutes = Number(body?.durationMinutes ?? 90);

    if (!branchId || !name) {
      return NextResponse.json(
        { error: "Filial va kurs nomi majburiy" },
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

    const course = await prisma.course.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        name,
        price: new Prisma.Decimal(priceNum).toDecimalPlaces(2),
        lessonsPerMonth,
        durationMinutes,
      },
    });

    return NextResponse.json(
      {
        success: true,
        course: {
          ...course,
          price: Number(course.price),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Course POST error:", error);
    return NextResponse.json(
      { error: "Kurs yaratishda xatolik" },
      { status: 500 }
    );
  }
}
