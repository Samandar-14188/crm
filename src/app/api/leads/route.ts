import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { LeadStatus } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getLeadsPageData } from "@/lib/leads";
import { prisma } from "@/lib/prisma";

const VALID_STATUSES: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "TRIAL",
  "CONVERTED",
  "LOST",
];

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

    const data = await getLeadsPageData(tenant.id, activeBranch.id);
    return NextResponse.json(data);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Leads GET error:", error);
    return NextResponse.json(
      { error: "Lidlarni yuklashda xatolik" },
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
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const source =
      typeof body?.source === "string" && body.source.trim()
        ? body.source.trim()
        : null;
    const assignedToId =
      typeof body?.assignedToId === "string" && body.assignedToId.trim()
        ? body.assignedToId.trim()
        : null;
    const notes =
      typeof body?.notes === "string" && body.notes.trim()
        ? body.notes.trim()
        : null;
    const rawStatus = typeof body?.status === "string" ? body.status.trim() : "NEW";
    const status = VALID_STATUSES.includes(rawStatus as LeadStatus)
      ? (rawStatus as LeadStatus)
      : "NEW";

    if (!branchId || !fullName || !phone) {
      return NextResponse.json(
        { error: "Filial, ism-familiya va telefon majburiy" },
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
          { error: "Mas'ul menejer topilmadi" },
          { status: 404 }
        );
      }
    }

    const lead = await prisma.lead.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        fullName,
        phone,
        source,
        status,
        assignedToId,
        notes,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    return NextResponse.json({ success: true, lead }, { status: 201 });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Leads POST error:", error);
    return NextResponse.json(
      { error: "Lid yaratishda xatolik" },
      { status: 500 }
    );
  }
}
