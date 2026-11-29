import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id: leadId }] = await Promise.all([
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
        { error: "Lidni o'quvchiga aylantirish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    let groupId = "";
    let discountPercent = 0;
    try {
      const body = await request.json();
      groupId = typeof body?.groupId === "string" ? body.groupId.trim() : "";
      const rawDiscount = Number(body?.discountPercent ?? 0);
      if (Number.isFinite(rawDiscount)) {
        discountPercent = Math.min(100, Math.max(0, Math.trunc(rawDiscount)));
      }
    } catch {
      // Optional JSON body
    }

    const result = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findFirst({
        where: { id: leadId, ...withTenant(tenant.id) },
      });

      if (!lead) {
        return { error: "Lid topilmadi", status: 404 as const };
      }

      if (lead.status === "CONVERTED") {
        return {
          error: "Ushbu lid allaqachon o'quvchiga aylantirilgan",
          status: 409 as const,
        };
      }

      if (groupId) {
        const group = await tx.group.findFirst({
          where: {
            id: groupId,
            branchId: lead.branchId,
            isActive: true,
            ...withTenant(tenant.id),
          },
          select: { id: true },
        });
        if (!group) {
          return {
            error: "Tanlangan guruh ushbu filialda topilmadi",
            status: 404 as const,
          };
        }
      }

      const student = await tx.student.create({
        data: {
          tenantId: tenant.id,
          branchId: lead.branchId,
          fullName: lead.fullName,
          phone: lead.phone,
          balance: 0,
          status: "ACTIVE",
        },
      });

      if (groupId) {
        await tx.enrollment.create({
          data: {
            tenantId: tenant.id,
            studentId: student.id,
            groupId,
            discountPercent,
            isActive: true,
          },
        });
      }

      const updatedLead = await tx.lead.update({
        where: { id: lead.id },
        data: { status: "CONVERTED" },
      });

      return {
        status: 201 as const,
        student: {
          ...student,
          balance: Number(student.balance),
        },
        lead: updatedLead,
      };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        success: true,
        student: result.student,
        lead: result.lead,
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Lead convert POST error:", error);
    return NextResponse.json(
      { error: "Lidni o'quvchiga aylantirishda xatolik" },
      { status: 500 }
    );
  }
}
