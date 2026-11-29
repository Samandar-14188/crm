import { prisma } from "./prisma";
import { withTenant } from "./auth";

export type LeadStatusType =
  | "NEW"
  | "CONTACTED"
  | "TRIAL"
  | "CONVERTED"
  | "LOST";

export interface LeadItem {
  id: string;
  fullName: string;
  phone: string;
  source: string | null;
  status: LeadStatusType;
  notes: string | null;
  createdAt: string;
  assignedToId: string | null;
  assignedToName: string | null;
}

export interface LeadStaffOption {
  id: string;
  fullName: string;
  role: string;
}

export interface LeadGroupOption {
  id: string;
  name: string;
  courseName: string;
}

export interface LeadsPagePayload {
  branchId: string;
  branchName: string;
  leads: LeadItem[];
  staff: LeadStaffOption[];
  groups: LeadGroupOption[];
}

export async function getLeadsPageData(
  tenantId: string,
  branchId: string
): Promise<LeadsPagePayload | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, ...withTenant(tenantId) },
    select: { id: true, name: true },
  });

  if (!branch) return null;

  const [leads, staff, groups] = await Promise.all([
    prisma.lead.findMany({
      where: { ...withTenant(tenantId), branchId: branch.id },
      select: {
        id: true,
        fullName: true,
        phone: true,
        source: true,
        status: true,
        notes: true,
        createdAt: true,
        assignedTo: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      where: {
        ...withTenant(tenantId),
        isActive: true,
        role: { not: "SUPER_ADMIN" },
      },
      select: { id: true, fullName: true, role: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.group.findMany({
      where: { ...withTenant(tenantId), branchId: branch.id, isActive: true },
      select: {
        id: true,
        name: true,
        course: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    branchId: branch.id,
    branchName: branch.name,
    leads: leads.map((l) => ({
      id: l.id,
      fullName: l.fullName,
      phone: l.phone,
      source: l.source,
      status: l.status,
      notes: l.notes,
      createdAt: l.createdAt.toISOString(),
      assignedToId: l.assignedTo?.id ?? null,
      assignedToName: l.assignedTo?.fullName ?? null,
    })),
    staff,
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      courseName: g.course.name,
    })),
  };
}
