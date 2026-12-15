import { prisma } from "./prisma";
import { withTenant } from "./auth";
import { buildAttendanceChargeRef, calculateLessonCharge } from "./billing";
import { getTashkentTodayStr, parseDateOnly } from "./format";

export type AttendanceStatusType = "PRESENT" | "ABSENT" | "EXCUSED";

export interface GroupDetailStudentItem {
  enrollmentId: string;
  studentId: string;
  fullName: string;
  phone: string;
  parentPhone: string | null;
  balance: number;
  studentStatus: "ACTIVE" | "FROZEN" | "ARCHIVED";
  discountPercent: number;
  customMonthlyPrice: number | null;
  lessonPrice: number;
  attendanceStatus: AttendanceStatusType | null;
  attendanceNote: string | null;
  isChargedForDate: boolean;
}

export interface GroupAvailableStudent {
  id: string;
  fullName: string;
  phone: string;
  balance: number;
}

export interface GroupDetailPayload {
  id: string;
  name: string;
  branchId: string;
  branchName: string;
  courseId: string;
  courseName: string;
  coursePrice: number;
  lessonsPerMonth: number;
  durationMinutes: number;
  baseLessonPrice: number;
  teacherId: string;
  teacherName: string;
  teacherPhone: string;
  roomId: string;
  roomName: string;
  roomCapacity: number;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  date: string;
  students: GroupDetailStudentItem[];
  availableStudents: GroupAvailableStudent[];
}

export async function getGroupDetailData(
  tenantId: string,
  groupId: string,
  requestedDate?: string | null
): Promise<GroupDetailPayload | null> {
  const todayStr = getTashkentTodayStr();
  const dateStr =
    requestedDate && parseDateOnly(requestedDate) ? requestedDate : todayStr;
  const dateObj = parseDateOnly(dateStr)!;

  const group = await prisma.group.findFirst({
    where: {
      id: groupId,
      ...withTenant(tenantId),
    },
    include: {
      branch: { select: { id: true, name: true } },
      course: {
        select: {
          id: true,
          name: true,
          price: true,
          lessonsPerMonth: true,
          durationMinutes: true,
        },
      },
      teacher: { select: { id: true, fullName: true, phone: true } },
      room: { select: { id: true, name: true, capacity: true } },
      enrollments: {
        where: { isActive: true, ...withTenant(tenantId) },
        include: {
          student: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              parentPhone: true,
              balance: true,
              status: true,
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
      attendances: {
        where: {
          ...withTenant(tenantId),
          date: dateObj,
        },
        select: {
          studentId: true,
          status: true,
          note: true,
        },
      },
    },
  });

  if (!group) return null;

  const enrolledIds = group.enrollments.map((e) => e.studentId);
  const chargeRef = buildAttendanceChargeRef(group.id, dateStr);

  const [chargedTxs, availableStudents] = await Promise.all([
    enrolledIds.length > 0
      ? prisma.transaction.findMany({
          where: {
            ...withTenant(tenantId),
            studentId: { in: enrolledIds },
            type: "CHARGE",
            description: { contains: chargeRef },
          },
          select: { studentId: true },
        })
      : Promise.resolve([]),
    prisma.student.findMany({
      where: {
        ...withTenant(tenantId),
        branchId: group.branchId,
        status: { not: "ARCHIVED" },
        ...(enrolledIds.length > 0 ? { id: { notIn: enrolledIds } } : {}),
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        balance: true,
      },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const attendanceMap = new Map(
    group.attendances.map((a) => [a.studentId, a])
  );
  const chargedSet = new Set(
    chargedTxs.map((t) => t.studentId).filter((id): id is string => Boolean(id))
  );

  const baseLessonPrice = Number(
    calculateLessonCharge(group.course.price, group.course.lessonsPerMonth, 0)
  );

  return {
    id: group.id,
    name: group.name,
    branchId: group.branch.id,
    branchName: group.branch.name,
    courseId: group.course.id,
    courseName: group.course.name,
    coursePrice: Number(group.course.price),
    lessonsPerMonth: group.course.lessonsPerMonth,
    durationMinutes: group.course.durationMinutes,
    baseLessonPrice,
    teacherId: group.teacher.id,
    teacherName: group.teacher.fullName,
    teacherPhone: group.teacher.phone,
    roomId: group.room.id,
    roomName: group.room.name,
    roomCapacity: group.room.capacity,
    daysOfWeek: group.daysOfWeek,
    startTime: group.startTime,
    endTime: group.endTime,
    date: dateStr,
    students: group.enrollments.map((e) => {
      const att = attendanceMap.get(e.studentId);
      const lessonPrice = Number(
        calculateLessonCharge(
          group.course.price,
          group.course.lessonsPerMonth,
          e.discountPercent,
          e.customMonthlyPrice
        )
      );

      return {
        enrollmentId: e.id,
        studentId: e.student.id,
        fullName: e.student.fullName,
        phone: e.student.phone,
        parentPhone: e.student.parentPhone,
        balance: Number(e.student.balance),
        studentStatus: e.student.status,
        discountPercent: e.discountPercent,
        customMonthlyPrice: e.customMonthlyPrice
          ? Number(e.customMonthlyPrice)
          : null,
        lessonPrice,
        attendanceStatus: att?.status ?? null,
        attendanceNote: att?.note ?? null,
        isChargedForDate:
          chargedSet.has(e.studentId) ||
          att?.status === "PRESENT" ||
          att?.status === "ABSENT",
      };
    }),
    availableStudents: availableStudents.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      phone: s.phone,
      balance: Number(s.balance),
    })),
  };
}
