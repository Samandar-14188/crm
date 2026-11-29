import { prisma } from "./prisma";
import { withTenant } from "./auth";

export interface CreateAuditLogInput {
  tenantId: string;
  branchId?: string | null;
  userId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
}

export async function createAuditLog(input: CreateAuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        branchId: input.branchId ?? null,
        userId: input.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        details: input.details ?? null,
      },
    });
  } catch (error) {
    console.error("[AuditLog] Yozishda xatolik:", error);
  }
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
  userId: string;
  userName: string;
  userRole: string;
  branchName: string | null;
}

export interface AuditLogStaffOption {
  id: string;
  fullName: string;
  role: string;
}

export interface AuditLogsPagePayload {
  logs: AuditLogItem[];
  staff: AuditLogStaffOption[];
}

export async function getAuditLogsPageData(
  tenantId: string,
  filters?: {
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
  }
): Promise<AuditLogsPagePayload> {
  const createdAtFilter: { gte?: Date; lte?: Date } = {};

  if (filters?.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) {
    createdAtFilter.gte = new Date(`${filters.dateFrom}T00:00:00.000+05:00`);
  }
  if (filters?.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) {
    createdAtFilter.lte = new Date(`${filters.dateTo}T23:59:59.999+05:00`);
  }

  const [logs, staff] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        ...withTenant(tenantId),
        ...(filters?.userId ? { userId: filters.userId } : {}),
        ...(createdAtFilter.gte || createdAtFilter.lte
          ? { createdAt: createdAtFilter }
          : {}),
      },
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        details: true,
        createdAt: true,
        userId: true,
        user: { select: { fullName: true, role: true } },
        branch: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 250,
    }),
    prisma.user.findMany({
      where: {
        ...withTenant(tenantId),
        role: { not: "SUPER_ADMIN" },
      },
      select: { id: true, fullName: true, role: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return {
    logs: logs.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
      userId: l.userId,
      userName: l.user.fullName,
      userRole: l.user.role,
      branchName: l.branch?.name ?? null,
    })),
    staff,
  };
}
