import { prisma } from "./prisma";
import { withTenant } from "./auth";

export interface StudentEnrollmentItem {
  id: string;
  groupId: string;
  groupName: string;
  courseName: string;
  coursePrice: number;
  lessonsPerMonth: number;
  discountPercent: number;
  customMonthlyPrice: number | null;
}

export interface StudentRow {
  id: string;
  branchId: string;
  fullName: string;
  phone: string;
  parentPhone: string | null;
  birthDate: string | null;
  balance: number;
  status: "ACTIVE" | "FROZEN" | "ARCHIVED";
  hasTelegram: boolean;
  createdAt: string;
  enrollments: StudentEnrollmentItem[];
}

export interface StudentGroupOption {
  id: string;
  name: string;
  courseName: string;
  coursePrice: number;
  lessonsPerMonth: number;
  roomCapacity: number;
  studentsCount: number;
}

export interface StudentsPagePayload {
  branchId: string;
  branchName: string;
  students: StudentRow[];
  groups: StudentGroupOption[];
  debtorsCount: number;
}

export async function getStudentsPageData(
  tenantId: string,
  branchId: string,
  options?: { q?: string; debtorsOnly?: boolean; status?: string }
): Promise<StudentsPagePayload | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, ...withTenant(tenantId) },
    select: { id: true, name: true },
  });

  if (!branch) return null;

  const query = (options?.q || "").trim();
  const statusFilter =
    options?.status && ["ACTIVE", "FROZEN", "ARCHIVED"].includes(options.status)
      ? (options.status as "ACTIVE" | "FROZEN" | "ARCHIVED")
      : undefined;

  const [students, groups, debtorsCount] = await Promise.all([
    prisma.student.findMany({
      where: {
        ...withTenant(tenantId),
        branchId: branch.id,
        ...(options?.debtorsOnly ? { balance: { lt: 0 } } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(query
          ? {
              OR: [
                { fullName: { contains: query, mode: "insensitive" } },
                { phone: { contains: query, mode: "insensitive" } },
                { parentPhone: { contains: query, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        branchId: true,
        fullName: true,
        phone: true,
        parentPhone: true,
        birthDate: true,
        balance: true,
        status: true,
        telegramChatId: true,
        parentTelegramChatId: true,
        createdAt: true,
        enrollments: {
          where: { isActive: true, ...withTenant(tenantId) },
          select: {
            id: true,
            discountPercent: true,
            customMonthlyPrice: true,
            group: {
              select: {
                id: true,
                name: true,
                course: {
                  select: { name: true, price: true, lessonsPerMonth: true },
                },
              },
            },
          },
          orderBy: { joinedAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.group.findMany({
      where: { ...withTenant(tenantId), branchId: branch.id, isActive: true },
      select: {
        id: true,
        name: true,
        course: { select: { name: true, price: true, lessonsPerMonth: true } },
        room: { select: { capacity: true } },
        _count: {
          select: {
            enrollments: {
              where: { isActive: true, ...withTenant(tenantId) },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.student.count({
      where: {
        ...withTenant(tenantId),
        branchId: branch.id,
        balance: { lt: 0 },
      },
    }),
  ]);

  return {
    branchId: branch.id,
    branchName: branch.name,
    debtorsCount,
    students: students.map((s) => ({
      id: s.id,
      branchId: s.branchId,
      fullName: s.fullName,
      phone: s.phone,
      parentPhone: s.parentPhone,
      birthDate: s.birthDate ? s.birthDate.toISOString().slice(0, 10) : null,
      balance: Number(s.balance),
      status: s.status,
      hasTelegram: Boolean(s.telegramChatId || s.parentTelegramChatId),
      createdAt: s.createdAt.toISOString(),
      enrollments: s.enrollments.map((e) => ({
        id: e.id,
        groupId: e.group.id,
        groupName: e.group.name,
        courseName: e.group.course.name,
        coursePrice: Number(e.group.course.price),
        lessonsPerMonth: e.group.course.lessonsPerMonth,
        discountPercent: e.discountPercent,
        customMonthlyPrice: e.customMonthlyPrice
          ? Number(e.customMonthlyPrice)
          : null,
      })),
    })),
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      courseName: g.course.name,
      coursePrice: Number(g.course.price),
      lessonsPerMonth: g.course.lessonsPerMonth,
      roomCapacity: g.room.capacity,
      studentsCount: g._count.enrollments,
    })),
  };
}
