import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { getAuditLogsPageData } from "@/lib/audit";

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

    if (user.role !== "OWNER") {
      return NextResponse.json(
        { error: "Nazorat jurnaliga faqat markaz egasi (OWNER) kira oladi" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId") || undefined;
    const dateFrom = searchParams.get("dateFrom") || undefined;
    const dateTo = searchParams.get("dateTo") || undefined;

    const data = await getAuditLogsPageData(tenant.id, {
      userId,
      dateFrom,
      dateTo,
    });

    return NextResponse.json(data);
  } catch (error) {
    unstable_rethrow(error);
    console.error("AuditLog GET error:", error);
    return NextResponse.json(
      { error: "Nazorat jurnalini yuklashda xatolik" },
      { status: 500 }
    );
  }
}
