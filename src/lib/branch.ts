import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { withTenant } from "./auth";

export const ACTIVE_BRANCH_COOKIE = "activeBranchId";

export interface BranchItem {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  workStartHour: number;
  workEndHour: number;
}

export interface BranchContext {
  branches: BranchItem[];
  activeBranch: BranchItem | null;
}

/**
 * Tenantga tegishli filiallar va joriy tanlangan filialni aniqlaydi.
 * Cookie (yoki fallbackBranchId) bo'yicha filial topadi, tenantId ni qat'iy tekshiradi.
 */
export const resolveBranchContext = cache(async function resolveBranchContext(
  tenantId: string,
  fallbackBranchId?: string | null,
  explicitBranchId?: string | null
): Promise<BranchContext> {
  const branches = await prisma.branch.findMany({
    where: withTenant(tenantId),
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
      workStartHour: true,
      workEndHour: true,
    },
    orderBy: { createdAt: "asc" },
  });

  if (branches.length === 0) {
    return { branches: [], activeBranch: null };
  }

  let requestedId = explicitBranchId || null;
  if (!requestedId) {
    const cookieStore = await cookies();
    requestedId = cookieStore.get(ACTIVE_BRANCH_COOKIE)?.value || null;
  }

  const activeBranch =
    branches.find((b) => b.id === requestedId) ||
    branches.find((b) => b.id === fallbackBranchId) ||
    branches[0];

  return { branches, activeBranch };
});
