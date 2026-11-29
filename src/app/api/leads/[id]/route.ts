import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { LeadStatus } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_STATUSES: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "TRIAL",
  "CONVERTED",
  "LOST",
];

export async function PATCH(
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

    const existing = await prisma.lead.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Lid topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const updateData: { status?: LeadStatus; notes?: string | null } = {};

    if (typeof body?.status === "string") {
      if (!VALID_STATUSES.includes(body.status as LeadStatus)) {
        return NextResponse.json(
          { error: "Noto'g'ri lid holati" },
          { status: 400 }
        );
      }
      updateData.status = body.status as LeadStatus;
    }

    if (body?.notes !== undefined) {
      updateData.notes =
        typeof body.notes === "string" && body.notes.trim()
          ? body.notes.trim()
          : null;
    }

    const lead = await prisma.lead.update({
      where: { id: existing.id },
      data: updateData,
    });

    return NextResponse.json({ success: true, lead });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Lead PATCH error:", error);
    return NextResponse.json(
      { error: "Lidni yangilashda xatolik" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    if (user.role === "TEACHER") {
      return NextResponse.json(
        { error: "Lidni o'chirish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const deleted = await prisma.lead.deleteMany({
      where: { id, ...withTenant(tenant.id) },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Lid topilmadi" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Lead DELETE error:", error);
    return NextResponse.json(
      { error: "Lidni o'chirishda xatolik" },
      { status: 500 }
    );
  }
}
