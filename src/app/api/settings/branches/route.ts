import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const PLAN_BRANCH_LIMITS: Record<string, number | null> = {
  START: 1,
  STANDARD: 1,
  PRO: 3,
  VIP: null,
};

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
        { error: "Filial qo'shish uchun admin huquqi kerak" },
        { status: 403 }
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
    const workStartHour = Number(body?.workStartHour ?? 8);
    const workEndHour = Number(body?.workEndHour ?? 22);

    if (!name) {
      return NextResponse.json(
        { error: "Filial nomi majburiy" },
        { status: 400 }
      );
    }

    const planKey = tenant.plan.toUpperCase();
    const branchLimit =
      planKey in PLAN_BRANCH_LIMITS ? PLAN_BRANCH_LIMITS[planKey] : 1;
    if (branchLimit !== null) {
      const currentBranchCount = await prisma.branch.count({
        where: withTenant(tenant.id),
      });
      if (currentBranchCount >= branchLimit) {
        return NextResponse.json(
          {
            error: `Tarifingizda ${branchLimit} ta filial ruxsat etilgan, Pro tarifiga o'ting`,
          },
          { status: 403 }
        );
      }
    }

    if (
      !Number.isInteger(workStartHour) ||
      !Number.isInteger(workEndHour) ||
      workStartHour < 0 ||
      workEndHour > 24 ||
      workEndHour <= workStartHour
    ) {
      return NextResponse.json(
        { error: "Ish vaqti noto'g'ri (masalan: 08 dan 22 gacha)" },
        { status: 400 }
      );
    }

    const branch = await prisma.branch.create({
      data: {
        ...withTenant(tenant.id),
        name,
        address,
        phone,
        workStartHour,
        workEndHour,
      },
    });

    return NextResponse.json({ success: true, branch }, { status: 201 });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Branch POST error:", error);
    return NextResponse.json(
      { error: "Filial yaratishda xatolik" },
      { status: 500 }
    );
  }
}
