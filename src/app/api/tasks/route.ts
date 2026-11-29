import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getTasksPageData } from "@/lib/tasks";
import { prisma } from "@/lib/prisma";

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

    const data = await getTasksPageData(tenant.id, activeBranch.id);
    return NextResponse.json(data);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Tasks GET error:", error);
    return NextResponse.json(
      { error: "Topshiriqlarni yuklashda xatolik" },
      { status: 500 }
    );
  }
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

    const body = await request.json();
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const description =
      typeof body?.description === "string" && body.description.trim()
        ? body.description.trim()
        : null;
    const assignedToId =
      typeof body?.assignedToId === "string" && body.assignedToId.trim()
        ? body.assignedToId.trim()
        : null;
    const dueDateRaw =
      typeof body?.dueDate === "string" && body.dueDate.trim()
        ? body.dueDate.trim()
        : null;

    if (!branchId || !title) {
      return NextResponse.json(
        { error: "Filial va topshiriq sarlavhasi majburiy" },
        { status: 400 }
      );
    }

    const branch = await prisma.branch.findFirst({
      where: { id: branchId, ...withTenant(tenant.id) },
      select: { id: true },
    });

    if (!branch) {
      return NextResponse.json(
        { error: "Filial topilmadi yoki ruxsat yo'q" },
        { status: 404 }
      );
    }

    if (assignedToId) {
      const assignee = await prisma.user.findFirst({
        where: { id: assignedToId, isActive: true, ...withTenant(tenant.id) },
        select: { id: true },
      });
      if (!assignee) {
        return NextResponse.json(
          { error: "Mas'ul xodim topilmadi" },
          { status: 404 }
        );
      }
    }

    let dueDate: Date | null = null;
    if (dueDateRaw) {
      const parsed = new Date(`${dueDateRaw}T18:00:00.000Z`);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Muddat sanasi noto'g'ri" },
          { status: 400 }
        );
      }
      dueDate = parsed;
    }

    const task = await prisma.task.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        title,
        description,
        assignedToId,
        dueDate,
        isDone: false,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    return NextResponse.json({ success: true, task }, { status: 201 });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Tasks POST error:", error);
    return NextResponse.json(
      { error: "Topshiriq yaratishda xatolik" },
      { status: 500 }
    );
  }
}
