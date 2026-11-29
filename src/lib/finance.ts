import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { withTenant } from "./auth";
import { getTashkentDateRanges } from "./format";

export interface FinanceKpis {
  todayIncome: number;
  monthIncome: number;
  totalDebt: number;
  debtorsCount: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}

export interface FinanceTransactionItem {
  id: string;
  type: "INCOME" | "CHARGE" | "EXPENSE" | "SALARY";
  method: "CASH" | "CARD" | "TRANSFER" | "PAYME" | "CLICK";
  amount: number;
  description: string | null;
  createdAt: string;
  studentId: string | null;
  studentName: string | null;
  studentPhone: string | null;
  studentBalance: number | null;
  staffName: string | null;
}

export interface FinanceDebtorItem {
  id: string;
  fullName: string;
  phone: string;
  parentPhone: string | null;
  balance: number;
  groups: string[];
}

export interface FinanceStudentOption {
  id: string;
  fullName: string;
  phone: string;
  balance: number;
}

export interface FinancePagePayload {
  branchId: string;
  branchName: string;
  kpis: FinanceKpis;
  transactions: FinanceTransactionItem[];
  debtors: FinanceDebtorItem[];
  students: FinanceStudentOption[];
}

export async function getFinancePageData(
  tenantId: string,
  branchId: string
): Promise<FinancePagePayload | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, ...withTenant(tenantId) },
    select: { id: true, name: true },
  });

  if (!branch) return null;

  const {
    todayStartUtc,
    tomorrowStartUtc,
    monthStartUtc,
    nextMonthStartUtc,
  } = getTashkentDateRanges();

  const branchWhere = {
    ...withTenant(tenantId),
    branchId: branch.id,
  };

  const [
    todayIncomeAgg,
    monthIncomeAgg,
    totalIncomeAgg,
    totalExpenseAgg,
    debtAgg,
    transactions,
    debtors,
    students,
  ] = await Promise.all([
    prisma.transaction.aggregate({
      where: {
        ...branchWhere,
        type: "INCOME",
        createdAt: { gte: todayStartUtc, lt: tomorrowStartUtc },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        ...branchWhere,
        type: "INCOME",
        createdAt: { gte: monthStartUtc, lt: nextMonthStartUtc },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { ...branchWhere, type: "INCOME" },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { ...branchWhere, type: { in: ["EXPENSE", "SALARY"] } },
      _sum: { amount: true },
    }),
    prisma.student.aggregate({
      where: { ...branchWhere, balance: { lt: 0 } },
      _sum: { balance: true },
      _count: { id: true },
    }),
    prisma.transaction.findMany({
      where: branchWhere,
      select: {
        id: true,
        type: true,
        method: true,
        amount: true,
        description: true,
        createdAt: true,
        student: { select: { id: true, fullName: true, phone: true, balance: true } },
        user: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    prisma.student.findMany({
      where: { ...branchWhere, balance: { lt: 0 } },
      select: {
        id: true,
        fullName: true,
        phone: true,
        parentPhone: true,
        balance: true,
        enrollments: {
          where: { isActive: true, ...withTenant(tenantId) },
          select: { group: { select: { name: true } } },
        },
      },
      orderBy: { balance: "asc" },
    }),
    prisma.student.findMany({
      where: { ...branchWhere, status: { not: "ARCHIVED" } },
      select: { id: true, fullName: true, phone: true, balance: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const totalIncomeDec = new Prisma.Decimal(totalIncomeAgg._sum.amount ?? 0);
  const totalExpenseDec = new Prisma.Decimal(totalExpenseAgg._sum.amount ?? 0);
  const netBalanceDec = totalIncomeDec.sub(totalExpenseDec);
  const debtSumDec = new Prisma.Decimal(debtAgg._sum.balance ?? 0).abs();

  return {
    branchId: branch.id,
    branchName: branch.name,
    kpis: {
      todayIncome: Number(todayIncomeAgg._sum.amount ?? 0),
      monthIncome: Number(monthIncomeAgg._sum.amount ?? 0),
      totalDebt: Number(debtSumDec),
      debtorsCount: debtAgg._count.id,
      totalIncome: Number(totalIncomeDec),
      totalExpense: Number(totalExpenseDec),
      netBalance: Number(netBalanceDec),
    },
    transactions: transactions.map((t) => ({
      id: t.id,
      type: t.type,
      method: t.method,
      amount: Number(t.amount),
      description: t.description,
      createdAt: t.createdAt.toISOString(),
      studentId: t.student?.id ?? null,
      studentName: t.student?.fullName ?? null,
      studentPhone: t.student?.phone ?? null,
      studentBalance:
        t.student?.balance !== undefined ? Number(t.student.balance) : null,
      staffName: t.user?.fullName ?? null,
    })),
    debtors: debtors.map((d) => ({
      id: d.id,
      fullName: d.fullName,
      phone: d.phone,
      parentPhone: d.parentPhone,
      balance: Number(d.balance),
      groups: d.enrollments.map((e) => e.group.name),
    })),
    students: students.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      phone: s.phone,
      balance: Number(s.balance),
    })),
  };
}
