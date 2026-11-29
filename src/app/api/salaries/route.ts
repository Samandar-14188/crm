import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getSalariesData } from "@/lib/salaries";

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
    const month = searchParams.get("month");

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

    const salaries = await getSalariesData(
      tenant.id,
      activeBranch.id,
      month,
      { id: user.id, role: user.role }
    );

    return NextResponse.json(salaries);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Salaries GET error:", error);
    return NextResponse.json(
      { error: "Oylik hisob-kitobini yuklashda xatolik" },
      { status: 500 }
    );
  }
}
