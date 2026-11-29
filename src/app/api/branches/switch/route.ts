import { NextResponse } from "next/server";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ACTIVE_BRANCH_COOKIE } from "@/lib/branch";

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

    const body = await request.json();
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";

    if (!branchId) {
      return NextResponse.json(
        { error: "Filial ID si ko'rsatilishi shart" },
        { status: 400 }
      );
    }

    if (user.role === "TEACHER" && user.branchId && branchId !== user.branchId) {
      return NextResponse.json(
        { error: "O'qituvchi faqat o'z filialini ko'ra oladi" },
        { status: 403 }
      );
    }

    // Filial aynan shu tenantId ga tegishli ekanligini qat'iy tekshirish
    const branch = await prisma.branch.findFirst({
      where: {
        id: branchId,
        tenantId: tenant.id,
      },
      select: { id: true, name: true },
    });

    if (!branch) {
      return NextResponse.json(
        { error: "Filial topilmadi yoki ruxsat yo'q" },
        { status: 404 }
      );
    }

    const response = NextResponse.json({
      success: true,
      branch,
    });

    response.cookies.set(ACTIVE_BRANCH_COOKIE, branch.id, {
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Branch switch error:", error);
    return NextResponse.json(
      { error: "Ichki server xatosi" },
      { status: 500 }
    );
  }
}
