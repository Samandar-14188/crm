import { prisma } from "./prisma";

export interface SuperAdminTenantItem {
  id: string;
  name: string;
  subdomain: string;
  plan: string;
  maxStudents: number;
  subscriptionEndsAt: string | null;
  isActive: boolean;
  createdAt: string;
  branchesCount: number;
  studentsCount: number;
  usersCount: number;
  owner: {
    id: string;
    fullName: string;
    phone: string;
  } | null;
}

export async function getSuperAdminTenants(): Promise<SuperAdminTenantItem[]> {
  const tenants = await prisma.tenant.findMany({
    select: {
      id: true,
      name: true,
      subdomain: true,
      plan: true,
      maxStudents: true,
      subscriptionEndsAt: true,
      isActive: true,
      createdAt: true,
      users: {
        where: { role: "OWNER" },
        select: { id: true, fullName: true, phone: true },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
      _count: {
        select: {
          branches: true,
          students: { where: { status: "ACTIVE" } },
          users: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return tenants.map((t) => ({
    id: t.id,
    name: t.name,
    subdomain: t.subdomain,
    plan: t.plan,
    maxStudents: t.maxStudents,
    subscriptionEndsAt: t.subscriptionEndsAt
      ? t.subscriptionEndsAt.toISOString()
      : null,
    isActive: t.isActive,
    createdAt: t.createdAt.toISOString(),
    branchesCount: t._count.branches,
    studentsCount: t._count.students,
    usersCount: t._count.users,
    owner: t.users[0] ?? null,
  }));
}
