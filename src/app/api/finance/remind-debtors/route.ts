import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { sendDebtReminders } from "@/lib/debt-reminders";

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
        { error: "Qarzdorlarga eslatma yuborish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const requestedBranchId =
      typeof body?.branchId === "string" ? body.branchId.trim() : undefined;

    const { activeBranch } = await resolveBranchContext(
      tenant.id,
      user.branchId,
      requestedBranchId
    );

    if (!activeBranch) {
      return NextResponse.json(
        { error: "Filial topilmadi" },
        { status: 404 }
      );
    }

    const result = await sendDebtReminders({
      tenantId: tenant.id,
      branchId: activeBranch.id,
    });

    return NextResponse.json({
      success: true,
      branchName: activeBranch.name,
      ...result,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Remind debtors error:", error);
    return NextResponse.json(
      { error: "Telegram eslatma yuborishda xatolik yuz berdi" },
      { status: 500 }
    );
  }
}
