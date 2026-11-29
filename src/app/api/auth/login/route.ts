import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isTenantSubscriptionExpired, signToken } from "@/lib/auth";

function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "").trim();
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { phone, password } = body;

    if (!phone || !password) {
      return NextResponse.json(
        { error: "Telefon raqami va parol kiritilishi shart" },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizePhone(String(phone));

    // Telefon raqami bo'yicha foydalanuvchini topish
    const user = await prisma.user.findFirst({
      where: {
        phone: normalizedPhone,
        isActive: true,
      },
      include: {
        tenant: true,
        branch: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Telefon raqami yoki parol noto'g'ri" },
        { status: 401 }
      );
    }

    // Parol tekshirish
    const isValid = await bcrypt.compare(String(password), user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Telefon raqami yoki parol noto'g'ri" },
        { status: 401 }
      );
    }

    // Bloklangan yoki obuna muddati tugagan markaz xodimlari tizimga kira olmasin (SUPER_ADMIN bundan mustasno)
    if (
      user.role !== "SUPER_ADMIN" &&
      (!user.tenant.isActive ||
        isTenantSubscriptionExpired(user.tenant.subscriptionEndsAt))
    ) {
      return NextResponse.json(
        {
          error:
            "Markaz obuna muddati tugagan yoki bloklangan. Uzaytirish uchun texnik yordamga murojaat qiling.",
          code: "SUBSCRIPTION_EXPIRED",
        },
        { status: 403 }
      );
    }

    // JWT token yaratish
    const token = await signToken({
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
      branchId: user.branchId || undefined,
    });

    // Response + cookie
    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        tenantId: user.tenantId,
        branchId: user.branchId,
        tenant: {
          id: user.tenant.id,
          name: user.tenant.name,
        },
        branch: user.branch
          ? {
              id: user.branch.id,
              name: user.branch.name,
            }
          : null,
      },
    });

    // HttpOnly cookie
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 kun
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Ichki server xatosi" },
      { status: 500 }
    );
  }
}
