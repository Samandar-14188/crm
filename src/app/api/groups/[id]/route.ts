import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { getGroupDetailData } from "@/lib/group-detail";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id }] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
      context.params,
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");

    const group = await getGroupDetailData(tenant.id, id, date);
    if (!group) {
      return NextResponse.json(
        { error: "Guruh topilmadi yoki ruxsat yo'q" },
        { status: 404 }
      );
    }

    if (user.role === "TEACHER" && group.teacherId !== user.id) {
      return NextResponse.json(
        { error: "Faqat o'zingizning guruhingizni ko'ra olasiz" },
        { status: 403 }
      );
    }

    return NextResponse.json({ group });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Group detail GET error:", error);
    return NextResponse.json(
      { error: "Guruh ma'lumotlarini yuklashda xatolik" },
      { status: 500 }
    );
  }
}
