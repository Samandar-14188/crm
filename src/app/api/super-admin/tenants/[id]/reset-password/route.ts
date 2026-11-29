import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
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

    const body = await request.json();
    const newPassword =
      typeof body?.newPassword === "string" ? body.newPassword : "";

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "Yangi parol kamida 6 ta belgidan iborat bo'lishi kerak" },
        { status: 400 }
      );
    }

    const owner = await prisma.user.findFirst({
      where: {
        tenantId: id,
        role: "OWNER",
      },
      select: { id: true, fullName: true, phone: true },
    });

    if (!owner) {
      return NextResponse.json(
        { error: "Markaz direktori (OWNER) topilmadi" },
        { status: 404 }
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: owner.id },
      data: { passwordHash },
    });

    return NextResponse.json({
      success: true,
      ownerName: owner.fullName,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("SuperAdmin reset password POST error:", error);
    return NextResponse.json(
      { error: "Parolni tiklashda server xatosi" },
      { status: 500 }
    );
  }
}
