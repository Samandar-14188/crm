import { prisma } from "./prisma";
import { withTenant } from "./auth";
import type { SchedulePayload } from "./schedule-utils";

export * from "./schedule-utils";

/**
 * Tanlangan tenant va filial uchun Dars jadvali ma'lumotlarini yuklaydi.
 * Barcha DB so'rovlarda tenantId qat'iy tekshiriladi.
 */
export async function getScheduleData(
  tenantId: string,
  branchId: string
): Promise<SchedulePayload | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, ...withTenant(tenantId) },
    select: {
      id: true,
      name: true,
      workStartHour: true,
      workEndHour: true,
    },
  });

  if (!branch) return null;

  const [rooms, teachers, courses, groups] = await Promise.all([
    prisma.room.findMany({
      where: { ...withTenant(tenantId), branchId: branch.id },
      select: { id: true, name: true, capacity: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: {
        ...withTenant(tenantId),
        role: "TEACHER",
        isActive: true,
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
      },
      select: { id: true, fullName: true, phone: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.course.findMany({
      where: { ...withTenant(tenantId), branchId: branch.id },
      select: {
        id: true,
        name: true,
        price: true,
        lessonsPerMonth: true,
        durationMinutes: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.group.findMany({
      where: { ...withTenant(tenantId), branchId: branch.id, isActive: true },
      select: {
        id: true,
        name: true,
        branchId: true,
        courseId: true,
        teacherId: true,
        roomId: true,
        daysOfWeek: true,
        startTime: true,
        endTime: true,
        course: { select: { id: true, name: true, price: true } },
        teacher: { select: { id: true, fullName: true } },
        room: { select: { id: true, name: true, capacity: true } },
        _count: {
          select: {
            enrollments: {
              where: { isActive: true, ...withTenant(tenantId) },
            },
          },
        },
      },
      orderBy: [{ startTime: "asc" }, { name: "asc" }],
    }),
  ]);

  return {
    branchId: branch.id,
    branchName: branch.name,
    workStartHour: branch.workStartHour,
    workEndHour: branch.workEndHour,
    rooms,
    teachers,
    courses: courses.map((c) => ({
      ...c,
      price: Number(c.price),
    })),
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      branchId: g.branchId,
      courseId: g.courseId,
      courseName: g.course.name,
      coursePrice: Number(g.course.price),
      teacherId: g.teacherId,
      teacherName: g.teacher.fullName,
      roomId: g.roomId,
      roomName: g.room.name,
      daysOfWeek: g.daysOfWeek,
      startTime: g.startTime,
      endTime: g.endTime,
      studentsCount: g._count.enrollments,
      roomCapacity: g.room.capacity,
    })),
  };
}
