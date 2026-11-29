import { prisma } from "./prisma";
import { withTenant } from "./auth";

export interface BirthdayPerson {
  id: string;
  type: "STUDENT" | "STAFF";
  fullName: string;
  phone: string;
  roleOrGroup: string;
  birthDate: string;
  turningAge: number;
  daysUntil: number;
  dateLabel: string;
}

export interface BirthdaysPayload {
  branchId: string;
  today: BirthdayPerson[];
  upcoming: BirthdayPerson[];
  totalToday: number;
  totalUpcoming: number;
}

const UZ_MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Platforma egasi",
  OWNER: "Direktor",
  ADMIN: "Administrator",
  TEACHER: "O'qituvchi",
};

/**
 * YYYY-MM-DD formatidagi tug'ilgan sana satrini UTC midnight Date ga o'giradi.
 * Bo'sh qiymat uchun null qaytaradi; noto'g'ri formatda Error tashlaydi.
 */
export function parseBirthDateInput(
  raw: unknown
): { value: Date | null; error?: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { value: null };
  }
  if (typeof raw !== "string") {
    return { value: null, error: "Tug'ilgan sana noto'g'ri formatda" };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { value: null, error: "Tug'ilgan sana YYYY-MM-DD formatida bo'lishi kerak" };
  }
  const date = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== trimmed) {
    return { value: null, error: "Tug'ilgan sana yaroqsiz" };
  }
  return { value: date };
}

function getTashkentTodayParts(): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value) - 1;
  const day = Number(parts.find((p) => p.type === "day")?.value);

  return { year, month, day };
}

function computeBirthdayMeta(
  birthDate: Date,
  todayParts: { year: number; month: number; day: number }
): { daysUntil: number; turningAge: number; dateLabel: string } {
  const bYear = birthDate.getUTCFullYear();
  const bMonth = birthDate.getUTCMonth();
  const bDay = birthDate.getUTCDate();

  const todayUtc = Date.UTC(todayParts.year, todayParts.month, todayParts.day);
  let targetYear = todayParts.year;
  let nextUtc = Date.UTC(targetYear, bMonth, bDay);
  let diffDays = Math.round((nextUtc - todayUtc) / 86_400_000);

  if (diffDays < 0) {
    targetYear += 1;
    nextUtc = Date.UTC(targetYear, bMonth, bDay);
    diffDays = Math.round((nextUtc - todayUtc) / 86_400_000);
  }

  return {
    daysUntil: diffDays,
    turningAge: targetYear - bYear,
    dateLabel: `${bDay}-${UZ_MONTHS[bMonth] ?? ""}`,
  };
}

export async function getUpcomingBirthdays(
  tenantId: string,
  branchId: string
): Promise<BirthdaysPayload> {
  const todayParts = getTashkentTodayParts();

  const [staffList, studentList] = await Promise.all([
    prisma.user.findMany({
      where: {
        ...withTenant(tenantId),
        isActive: true,
        role: { not: "SUPER_ADMIN" },
        birthDate: { not: null },
        OR: [{ branchId }, { branchId: null }],
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        role: true,
        birthDate: true,
      },
    }),
    prisma.student.findMany({
      where: {
        ...withTenant(tenantId),
        branchId,
        status: { not: "ARCHIVED" },
        birthDate: { not: null },
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        birthDate: true,
        enrollments: {
          where: { isActive: true, ...withTenant(tenantId) },
          select: {
            group: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const today: BirthdayPerson[] = [];
  const upcoming: BirthdayPerson[] = [];

  const pushIfInWindow = (person: BirthdayPerson) => {
    if (person.daysUntil === 0) {
      today.push(person);
    } else if (person.daysUntil >= 1 && person.daysUntil <= 7) {
      upcoming.push(person);
    }
  };

  for (const s of staffList) {
    if (!s.birthDate) continue;
    const meta = computeBirthdayMeta(s.birthDate, todayParts);
    pushIfInWindow({
      id: `staff-${s.id}`,
      type: "STAFF",
      fullName: s.fullName,
      phone: s.phone,
      roleOrGroup: ROLE_LABELS[s.role] ?? s.role,
      birthDate: s.birthDate.toISOString().slice(0, 10),
      turningAge: meta.turningAge,
      daysUntil: meta.daysUntil,
      dateLabel: meta.dateLabel,
    });
  }

  for (const st of studentList) {
    if (!st.birthDate) continue;
    const meta = computeBirthdayMeta(st.birthDate, todayParts);
    const groupNames = st.enrollments.map((e) => e.group.name).filter(Boolean);
    pushIfInWindow({
      id: `student-${st.id}`,
      type: "STUDENT",
      fullName: st.fullName,
      phone: st.phone,
      roleOrGroup:
        groupNames.length > 0 ? groupNames.join(", ") : "O'quvchi (guruhsiz)",
      birthDate: st.birthDate.toISOString().slice(0, 10),
      turningAge: meta.turningAge,
      daysUntil: meta.daysUntil,
      dateLabel: meta.dateLabel,
    });
  }

  today.sort((a, b) => a.fullName.localeCompare(b.fullName));
  upcoming.sort(
    (a, b) => a.daysUntil - b.daysUntil || a.fullName.localeCompare(b.fullName)
  );

  return {
    branchId,
    today,
    upcoming,
    totalToday: today.length,
    totalUpcoming: upcoming.length,
  };
}
