import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseBirthDateInput } from "@/lib/birthdays";

function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "").trim();
}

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

    // Faqat OWNER yangi xodim/o'qituvchi qo'sha oladi
    if (user.role !== "OWNER") {
      return NextResponse.json(
        { error: "Xodimlar bo'limiga faqat markaz egasi (OWNER) kira oladi" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
    const phoneRaw = typeof body?.phone === "string" ? body.phone.trim() : "";
    const phone = normalizePhone(phoneRaw);
    const password = typeof body?.password === "string" ? body.password : "";
    const role = typeof body?.role === "string" ? body.role.trim() : "";
    const branchId =
      typeof body?.branchId === "string" && body.branchId.trim()
        ? body.branchId.trim()
        : null;

    const parsedBirthDate = parseBirthDateInput(body?.birthDate);
    if (parsedBirthDate.error) {
      return NextResponse.json(
        { error: parsedBirthDate.error },
        { status: 400 }
      );
    }
    const birthDate = parsedBirthDate.value;

    if (!fullName || !phone || !password) {
      return NextResponse.json(
        { error: "Ism-familiya, telefon va parol majburiy" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Parol kamida 6 ta belgidan iborat bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (role !== "ADMIN" && role !== "TEACHER") {
      return NextResponse.json(
        { error: "Xodim roli ADMIN yoki TEACHER bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: branchId, ...withTenant(tenant.id) },
        select: { id: true },
      });
      if (!branch) {
        return NextResponse.json(
          { error: "Tanlangan filial topilmadi" },
          { status: 404 }
        );
      }
    }

    const existingUser = await prisma.user.findUnique({
      where: {
        tenantId_phone: {
          tenantId: tenant.id,
          phone,
        },
      },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Ushbu telefon raqami bilan xodim allaqachon mavjud" },
        { status: 409 }
      );
    }

    let salaryPercent: number | null = null;
    if (
      body?.salaryPercent !== undefined &&
      body?.salaryPercent !== null &&
      body?.salaryPercent !== ""
    ) {
      const pct = Number(body.salaryPercent);
      if (!Number.isInteger(pct) || pct < 0 || pct > 100) {
        return NextResponse.json(
          { error: "O'qituvchi ulushi 0% dan 100% gacha bo'lishi kerak" },
          { status: 400 }
        );
      }
      salaryPercent = pct;
    }

    let fixedSalary: Prisma.Decimal | null = null;
    if (
      body?.fixedSalary !== undefined &&
      body?.fixedSalary !== null &&
      body?.fixedSalary !== ""
    ) {
      const sal = Number(body.fixedSalary);
      if (!Number.isFinite(sal) || sal < 0) {
        return NextResponse.json(
          { error: "Oylik maosh manfiy bo'lishi mumkin emas" },
          { status: 400 }
        );
      }
      fixedSalary = new Prisma.Decimal(sal).toDecimalPlaces(2);
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        branchId,
        fullName,
        phone,
        passwordHash,
        role,
        birthDate,
        salaryPercent,
        fixedSalary,
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        role: true,
        birthDate: true,
        branchId: true,
        salaryPercent: true,
        fixedSalary: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        staff: {
          ...created,
          birthDate: created.birthDate
            ? created.birthDate.toISOString().slice(0, 10)
            : null,
          fixedSalary:
            created.fixedSalary !== null ? Number(created.fixedSalary) : null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Staff POST error:", error);
    return NextResponse.json(
      { error: "Xodim qo'shishda xatolik" },
      { status: 500 }
    );
  }
}
