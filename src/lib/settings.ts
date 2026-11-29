import { prisma } from "./prisma";
import { withTenant } from "./auth";

export interface SettingsBranchItem {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  workStartHour: number;
  workEndHour: number;
}

export interface SettingsRoomItem {
  id: string;
  branchId: string;
  name: string;
  capacity: number;
}

export interface SettingsCourseItem {
  id: string;
  branchId: string;
  name: string;
  price: number;
  lessonsPerMonth: number;
  durationMinutes: number;
}

export interface SettingsStaffItem {
  id: string;
  fullName: string;
  phone: string;
  role: "OWNER" | "ADMIN" | "TEACHER" | "SUPER_ADMIN";
  birthDate: string | null;
  branchId: string | null;
  branchName: string | null;
  salaryPercent: number | null;
  fixedSalary: number | null;
  isActive: boolean;
}

export interface SettingsSubscriptionInfo {
  plan: string;
  maxStudents: number;
  activeStudentsCount: number;
  subscriptionEndsAt: string | null;
}

export interface SettingsPagePayload {
  tenantName: string;
  activeBranchId: string;
  activeBranchName: string;
  branches: SettingsBranchItem[];
  rooms: SettingsRoomItem[];
  courses: SettingsCourseItem[];
  staff: SettingsStaffItem[];
  subscription: SettingsSubscriptionInfo | null;
}

export async function getSettingsPageData(
  tenantId: string,
  tenantName: string,
  activeBranchId: string,
  activeBranchName: string,
  userRole: string,
  subscriptionMeta?: {
    plan: string;
    maxStudents: number;
    subscriptionEndsAt: Date | null;
  }
): Promise<SettingsPagePayload> {
  const isOwner = userRole === "OWNER";

  const [branches, rooms, courses, staff, activeStudentsCount] =
    await Promise.all([
      prisma.branch.findMany({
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
      }),
      activeBranchId
        ? prisma.room.findMany({
            where: { ...withTenant(tenantId), branchId: activeBranchId },
            select: { id: true, branchId: true, name: true, capacity: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      activeBranchId
        ? prisma.course.findMany({
            where: { ...withTenant(tenantId), branchId: activeBranchId },
            select: {
              id: true,
              branchId: true,
              name: true,
              price: true,
              lessonsPerMonth: true,
              durationMinutes: true,
            },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      isOwner
        ? prisma.user.findMany({
            where: {
              ...withTenant(tenantId),
              role: { not: "SUPER_ADMIN" },
            },
            select: {
              id: true,
              fullName: true,
              phone: true,
              role: true,
              birthDate: true,
              branchId: true,
              salaryPercent: true,
              fixedSalary: true,
              isActive: true,
              branch: { select: { name: true } },
            },
            orderBy: [{ role: "asc" }, { createdAt: "asc" }],
          })
        : Promise.resolve([]),
      isOwner
        ? prisma.student.count({
            where: {
              ...withTenant(tenantId),
              status: "ACTIVE",
            },
          })
        : Promise.resolve(0),
    ]);

  return {
    tenantName,
    activeBranchId,
    activeBranchName,
    branches,
    rooms,
    courses: courses.map((c) => ({
      ...c,
      price: Number(c.price),
    })),
    staff: staff.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      phone: s.phone,
      role: s.role,
      birthDate: s.birthDate ? s.birthDate.toISOString().slice(0, 10) : null,
      branchId: s.branchId,
      branchName: s.branch?.name ?? null,
      salaryPercent: s.salaryPercent,
      fixedSalary: s.fixedSalary !== null ? Number(s.fixedSalary) : null,
      isActive: s.isActive,
    })),
    subscription:
      isOwner && subscriptionMeta
        ? {
            plan: subscriptionMeta.plan,
            maxStudents: subscriptionMeta.maxStudents,
            activeStudentsCount,
            subscriptionEndsAt: subscriptionMeta.subscriptionEndsAt
              ? subscriptionMeta.subscriptionEndsAt.toISOString().slice(0, 10)
              : null,
          }
        : null,
  };
}
