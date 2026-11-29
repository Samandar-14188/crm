import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { withTenant } from "./auth";
import { calculateLessonCharge } from "./billing";
import { getTashkentTodayStr } from "./format";

export interface TeacherSalaryRow {
  teacherId: string;
  fullName: string;
  phone: string;
  groupsCount: number;
  attendedLessonsCount: number;
  lessonsRevenue: number;
  salaryPercent: number;
  percentEarned: number;
  fixedSalary: number;
  totalSalary: number;
  paidAmount: number;
  remainingDebt: number;
}

export interface SalariesPayload {
  branchId: string;
  branchName: string;
  month: string;
  rows: TeacherSalaryRow[];
  totals: {
    lessonsRevenue: number;
    totalSalary: number;
    paidAmount: number;
    remainingDebt: number;
  };
}

export function normalizeMonthStr(raw?: string | null): string {
  if (raw && /^\d{4}-\d{2}$/.test(raw.trim())) {
    const [y, m] = raw.trim().split("-").map(Number);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12) {
      return raw.trim();
    }
  }
  return getTashkentTodayStr().slice(0, 7);
}

export async function getSalariesData(
  tenantId: string,
  branchId: string,
  requestedMonth: string | null | undefined,
  viewer: { id: string; role: string }
): Promise<SalariesPayload | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, ...withTenant(tenantId) },
    select: { id: true, name: true },
  });

  if (!branch) return null;

  const month = normalizeMonthStr(requestedMonth);
  const [year, monthNum] = month.split("-").map(Number);

  // @db.Date oralig'i
  const monthStartDate = new Date(Date.UTC(year, monthNum - 1, 1));
  const nextMonthStartDate = new Date(Date.UTC(year, monthNum, 1));

  // Asia/Tashkent (UTC+5) uchun createdAt oralig'i
  const offsetMs = 5 * 60 * 60 * 1000;
  const monthStartUtc = new Date(monthStartDate.getTime() - offsetMs);
  const nextMonthStartUtc = new Date(nextMonthStartDate.getTime() - offsetMs);

  const teachers = await prisma.user.findMany({
    where: {
      ...withTenant(tenantId),
      role: "TEACHER",
      isActive: true,
      ...(viewer.role === "TEACHER"
        ? { id: viewer.id }
        : {
            OR: [
              { branchId: branch.id },
              { branchId: null },
              {
                groups: {
                  some: {
                    branchId: branch.id,
                    ...withTenant(tenantId),
                    isActive: true,
                  },
                },
              },
            ],
          }),
    },
    select: {
      id: true,
      fullName: true,
      phone: true,
      salaryPercent: true,
      fixedSalary: true,
    },
    orderBy: { fullName: "asc" },
  });

  const teacherIds = teachers.map((t) => t.id);
  if (teacherIds.length === 0) {
    return {
      branchId: branch.id,
      branchName: branch.name,
      month,
      rows: [],
      totals: {
        lessonsRevenue: 0,
        totalSalary: 0,
        paidAmount: 0,
        remainingDebt: 0,
      },
    };
  }

  const [groups, attendances, salaryTxs] = await Promise.all([
    prisma.group.findMany({
      where: {
        ...withTenant(tenantId),
        branchId: branch.id,
        isActive: true,
        teacherId: { in: teacherIds },
      },
      select: { id: true, teacherId: true },
    }),
    prisma.attendance.findMany({
      where: {
        ...withTenant(tenantId),
        date: { gte: monthStartDate, lt: nextMonthStartDate },
        status: { in: ["PRESENT", "ABSENT"] },
        group: {
          ...withTenant(tenantId),
          branchId: branch.id,
          teacherId: { in: teacherIds },
        },
      },
      select: {
        groupId: true,
        studentId: true,
        group: {
          select: {
            teacherId: true,
            course: {
              select: { price: true, lessonsPerMonth: true },
            },
          },
        },
      },
    }),
    prisma.transaction.findMany({
      where: {
        ...withTenant(tenantId),
        branchId: branch.id,
        type: "SALARY",
        userId: { in: teacherIds },
        createdAt: { gte: monthStartUtc, lt: nextMonthStartUtc },
      },
      select: { userId: true, amount: true },
    }),
  ]);

  const attGroupIds = Array.from(new Set(attendances.map((a) => a.groupId)));
  const enrollments =
    attGroupIds.length > 0
      ? await prisma.enrollment.findMany({
          where: {
            ...withTenant(tenantId),
            groupId: { in: attGroupIds },
          },
          select: { groupId: true, studentId: true, discountPercent: true },
        })
      : [];

  const discountMap = new Map<string, number>();
  for (const e of enrollments) {
    discountMap.set(`${e.groupId}:${e.studentId}`, e.discountPercent);
  }

  const groupCounts = new Map<string, number>();
  for (const g of groups) {
    groupCounts.set(g.teacherId, (groupCounts.get(g.teacherId) ?? 0) + 1);
  }

  const revenueByTeacher = new Map<string, Prisma.Decimal>();
  const lessonsCountByTeacher = new Map<string, number>();
  for (const att of attendances) {
    const tId = att.group.teacherId;
    const discount = discountMap.get(`${att.groupId}:${att.studentId}`) ?? 0;
    const lessonAmount = calculateLessonCharge(
      att.group.course.price,
      att.group.course.lessonsPerMonth,
      discount
    );
    const currentRev = revenueByTeacher.get(tId) ?? new Prisma.Decimal(0);
    revenueByTeacher.set(tId, currentRev.add(lessonAmount));
    lessonsCountByTeacher.set(tId, (lessonsCountByTeacher.get(tId) ?? 0) + 1);
  }

  const paidByTeacher = new Map<string, Prisma.Decimal>();
  for (const tx of salaryTxs) {
    if (!tx.userId) continue;
    const cur = paidByTeacher.get(tx.userId) ?? new Prisma.Decimal(0);
    paidByTeacher.set(tx.userId, cur.add(tx.amount));
  }

  let sumLessonsRev = new Prisma.Decimal(0);
  let sumTotalSalary = new Prisma.Decimal(0);
  let sumPaid = new Prisma.Decimal(0);
  let sumRemaining = new Prisma.Decimal(0);

  const rows: TeacherSalaryRow[] = teachers.map((t) => {
    const lessonsRevDec = (
      revenueByTeacher.get(t.id) ?? new Prisma.Decimal(0)
    ).toDecimalPlaces(2);
    const pct = t.salaryPercent ?? 0;
    const percentEarnedDec = lessonsRevDec
      .mul(pct)
      .div(100)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const fixedDec = new Prisma.Decimal(t.fixedSalary ?? 0).toDecimalPlaces(2);
    const totalSalaryDec = percentEarnedDec.add(fixedDec).toDecimalPlaces(2);
    const paidDec = (
      paidByTeacher.get(t.id) ?? new Prisma.Decimal(0)
    ).toDecimalPlaces(2);
    const remainingDec = totalSalaryDec.sub(paidDec).toDecimalPlaces(2);

    sumLessonsRev = sumLessonsRev.add(lessonsRevDec);
    sumTotalSalary = sumTotalSalary.add(totalSalaryDec);
    sumPaid = sumPaid.add(paidDec);
    sumRemaining = sumRemaining.add(remainingDec);

    return {
      teacherId: t.id,
      fullName: t.fullName,
      phone: t.phone,
      groupsCount: groupCounts.get(t.id) ?? 0,
      attendedLessonsCount: lessonsCountByTeacher.get(t.id) ?? 0,
      lessonsRevenue: Number(lessonsRevDec),
      salaryPercent: pct,
      percentEarned: Number(percentEarnedDec),
      fixedSalary: Number(fixedDec),
      totalSalary: Number(totalSalaryDec),
      paidAmount: Number(paidDec),
      remainingDebt: Number(remainingDec),
    };
  });

  return {
    branchId: branch.id,
    branchName: branch.name,
    month,
    rows,
    totals: {
      lessonsRevenue: Number(sumLessonsRev.toDecimalPlaces(2)),
      totalSalary: Number(sumTotalSalary.toDecimalPlaces(2)),
      paidAmount: Number(sumPaid.toDecimalPlaces(2)),
      remainingDebt: Number(sumRemaining.toDecimalPlaces(2)),
    },
  };
}
