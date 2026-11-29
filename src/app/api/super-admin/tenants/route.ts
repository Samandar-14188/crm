import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { getSuperAdminTenants } from "@/lib/super-admin";
import { prisma } from "@/lib/prisma";

const VALID_PLANS = ["START", "STANDARD", "PRO", "VIP"] as const;

function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "").trim();
}

function normalizeSubdomain(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser(request);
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

    const tenants = await getSuperAdminTenants();
    return NextResponse.json({ tenants });
  } catch (error) {
    unstable_rethrow(error);
    console.error("SuperAdmin Tenants GET error:", error);
    return NextResponse.json(
      { error: "Markazlarni yuklashda xatolik" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Yangi markaz ochish faqat SUPER_ADMIN uchun" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const tenantName =
      typeof body?.tenantName === "string" ? body.tenantName.trim() : "";
    const subdomain = normalizeSubdomain(
      typeof body?.subdomain === "string" ? body.subdomain : ""
    );
    const plan = typeof body?.plan === "string" ? body.plan.trim().toUpperCase() : "START";
    const maxStudents = Number(body?.maxStudents ?? 50);
    const subscriptionEndsAtRaw =
      typeof body?.subscriptionEndsAt === "string" && body.subscriptionEndsAt.trim()
        ? body.subscriptionEndsAt.trim()
        : null;

    const branchName =
      typeof body?.branchName === "string" && body.branchName.trim()
        ? body.branchName.trim()
        : "Asosiy filial";
    const branchAddress =
      typeof body?.branchAddress === "string" && body.branchAddress.trim()
        ? body.branchAddress.trim()
        : null;

    const ownerName =
      typeof body?.ownerName === "string" ? body.ownerName.trim() : "";
    const ownerPhone = normalizePhone(
      typeof body?.ownerPhone === "string" ? body.ownerPhone : ""
    );
    const ownerPassword =
      typeof body?.ownerPassword === "string" ? body.ownerPassword : "";

    if (!tenantName || !subdomain || !ownerName || !ownerPhone || !ownerPassword) {
      return NextResponse.json(
        {
          error:
            "Markaz nomi, subdomain, direktor ismi, telefoni va paroli majburiy",
        },
        { status: 400 }
      );
    }

    if (!VALID_PLANS.includes(plan as (typeof VALID_PLANS)[number])) {
      return NextResponse.json(
        { error: "Tarif START, STANDARD, PRO yoki VIP bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(maxStudents) || maxStudents < 1) {
      return NextResponse.json(
        { error: "O'quvchilar limiti 1 dan katta butun son bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (ownerPassword.length < 6) {
      return NextResponse.json(
        { error: "Direktor paroli kamida 6 ta belgidan iborat bo'lishi kerak" },
        { status: 400 }
      );
    }

    let subscriptionEndsAt: Date | null = null;
    if (subscriptionEndsAtRaw) {
      const parsed = new Date(`${subscriptionEndsAtRaw}T23:59:59.000Z`);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Obuna tugash sanasi noto'g'ri" },
          { status: 400 }
        );
      }
      subscriptionEndsAt = parsed;
    }

    const existingSubdomain = await prisma.tenant.findUnique({
      where: { subdomain },
      select: { id: true },
    });

    if (existingSubdomain) {
      return NextResponse.json(
        { error: `"${subdomain}" subdomaini allaqachon band` },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(ownerPassword, 10);

    const created = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: tenantName,
          subdomain,
          plan,
          maxStudents,
          subscriptionEndsAt,
          isActive: true,
        },
      });

      const branch = await tx.branch.create({
        data: {
          tenantId: tenant.id,
          name: branchName,
          address: branchAddress,
          workStartHour: 8,
          workEndHour: 22,
        },
      });

      const owner = await tx.user.create({
        data: {
          tenantId: tenant.id,
          branchId: branch.id,
          fullName: ownerName,
          phone: ownerPhone,
          passwordHash,
          role: "OWNER",
          isActive: true,
        },
        select: {
          id: true,
          fullName: true,
          phone: true,
          role: true,
        },
      });

      return { tenant, branch, owner };
    });

    return NextResponse.json({ success: true, ...created }, { status: 201 });
  } catch (error) {
    unstable_rethrow(error);
    console.error("SuperAdmin Tenant POST error:", error);
    return NextResponse.json(
      { error: "Yangi markaz yaratishda ichki server xatosi" },
      { status: 500 }
    );
  }
}
