import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getScheduleData } from "@/lib/schedule";

export async function GET(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const requestedBranchId = searchParams.get("branchId");

    const { branches, activeBranch } = await resolveBranchContext(
      tenant.id,
      user.branchId,
      requestedBranchId
    );

    if (!activeBranch) {
      return NextResponse.json(
        { error: "Markazda filiallar topilmadi" },
        { status: 404 }
      );
    }

    const schedule = await getScheduleData(tenant.id, activeBranch.id);

    return NextResponse.json({
      branches,
      activeBranch,
      schedule,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Schedule GET error:", error);
    return NextResponse.json(
      { error: "Dars jadvalini yuklashda xatolik" },
      { status: 500 }
    );
  }
}
