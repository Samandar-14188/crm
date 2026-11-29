import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  DAY_FULL_MAP,
  TIME_PATTERN,
  timeToMinutes,
  timesOverlap,
} from "@/lib/schedule";

export async function GET(request: Request) {
  try {
    const [tenant, user] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
    ]);
    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId");

    const groups = await prisma.group.findMany({
      where: {
        ...withTenant(tenant.id),
        isActive: true,
        ...(branchId ? { branchId } : {}),
        ...(user.role === "TEACHER" ? { teacherId: user.id } : {}),
      },
      include: {
        branch: { select: { id: true, name: true } },
        course: { select: { id: true, name: true, price: true } },
        teacher: { select: { id: true, fullName: true } },
        room: { select: { id: true, name: true, capacity: true } },
        _count: {
          select: {
            enrollments: {
              where: { isActive: true, ...withTenant(tenant.id) },
            },
          },
        },
      },
      orderBy: [{ startTime: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ groups });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Groups GET error:", error);
    return NextResponse.json(
      { error: "Guruhlarni yuklashda xatolik" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const [tenant, user] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    if (user.role === "TEACHER") {
      return NextResponse.json(
        { error: "Yangi guruh qo'shish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
    const courseId = typeof body?.courseId === "string" ? body.courseId.trim() : "";
    const teacherId = typeof body?.teacherId === "string" ? body.teacherId.trim() : "";
    const roomId = typeof body?.roomId === "string" ? body.roomId.trim() : "";
    const startTime = typeof body?.startTime === "string" ? body.startTime.trim() : "";
    const endTime = typeof body?.endTime === "string" ? body.endTime.trim() : "";
    const rawDays: unknown[] = Array.isArray(body?.daysOfWeek) ? body.daysOfWeek : [];

    const daysOfWeek = Array.from(
      new Set(
        rawDays
          .map((d) => Number(d))
          .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
      )
    ).sort((a, b) => a - b);

    if (!name || !branchId || !courseId || !teacherId || !roomId) {
      return NextResponse.json(
        { error: "Barcha majburiy maydonlar to'ldirilishi shart" },
        { status: 400 }
      );
    }

    if (daysOfWeek.length === 0) {
      return NextResponse.json(
        { error: "Kamida bitta hafta kuni tanlanishi shart" },
        { status: 400 }
      );
    }

    if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) {
      return NextResponse.json(
        { error: "Vaqt formati noto'g'ri (masalan: 09:00)" },
        { status: 400 }
      );
    }

    const startMins = timeToMinutes(startTime);
    const endMins = timeToMinutes(endTime);

    if (endMins <= startMins) {
      return NextResponse.json(
        { error: "Tugash vaqti boshlanish vaqtidan katta bo'lishi kerak" },
        { status: 400 }
      );
    }

    // 1. Barcha bog'langan yozuvlar shu tenantId ga tegishliligini qat'iy tekshirish
    const [branch, course, room, teacher] = await Promise.all([
      prisma.branch.findFirst({
        where: { id: branchId, ...withTenant(tenant.id) },
      }),
      prisma.course.findFirst({
        where: { id: courseId, branchId, ...withTenant(tenant.id) },
      }),
      prisma.room.findFirst({
        where: { id: roomId, branchId, ...withTenant(tenant.id) },
      }),
      prisma.user.findFirst({
        where: {
          id: teacherId,
          isActive: true,
          ...withTenant(tenant.id),
        },
      }),
    ]);

    if (!branch) {
      return NextResponse.json(
        { error: "Filial topilmadi yoki ruxsat yo'q" },
        { status: 404 }
      );
    }

    if (!course) {
      return NextResponse.json(
        { error: "Tanlangan kurs ushbu filialda topilmadi" },
        { status: 404 }
      );
    }

    if (!room) {
      return NextResponse.json(
        { error: "Tanlangan xona ushbu filialda topilmadi" },
        { status: 404 }
      );
    }

    if (!teacher) {
      return NextResponse.json(
        { error: "Tanlangan o'qituvchi topilmadi" },
        { status: 404 }
      );
    }

    // Filial ish vaqti chegarasi
    const workStartMins = branch.workStartHour * 60;
    const workEndMins = branch.workEndHour * 60;
    if (startMins < workStartMins || endMins > workEndMins) {
      return NextResponse.json(
        {
          error: `Dars vaqti filial ish vaqti (${String(branch.workStartHour).padStart(2, "0")}:00–${String(branch.workEndHour).padStart(2, "0")}:00) ichida bo'lishi kerak`,
        },
        { status: 400 }
      );
    }

    // 2. Majburiy konflikt tekshiruvi (Xona va O'qituvchi)
    // O'qituvchi konflikti butun tenant bo'yicha (barcha filiallarda) tekshiriladi.
    const potentialConflicts = await prisma.group.findMany({
      where: {
        ...withTenant(tenant.id),
        isActive: true,
        daysOfWeek: { hasSome: daysOfWeek },
        OR: [{ roomId }, { teacherId }],
      },
      include: {
        room: { select: { name: true } },
        teacher: { select: { fullName: true } },
        branch: { select: { name: true } },
      },
    });

    const conflicts: string[] = [];

    for (const existing of potentialConflicts) {
      if (!timesOverlap(startTime, endTime, existing.startTime, existing.endTime)) {
        continue;
      }

      const commonDays = existing.daysOfWeek
        .filter((d) => daysOfWeek.includes(d))
        .map((d) => DAY_FULL_MAP[d] ?? String(d))
        .join(", ");

      if (existing.roomId === roomId) {
        conflicts.push(
          `Xona band: ${existing.room.name} (${commonDays}) ${existing.startTime}–${existing.endTime} vaqtida "${existing.name}" guruhi bilan band.`
        );
      }

      if (existing.teacherId === teacherId) {
        conflicts.push(
          `O'qituvchi band: ${existing.teacher.fullName} (${commonDays}) ${existing.startTime}–${existing.endTime} vaqtida "${existing.name}" (${existing.branch.name}) guruhida band.`
        );
      }
    }

    if (conflicts.length > 0) {
      return NextResponse.json(
        {
          error: conflicts[0],
          conflicts,
        },
        { status: 409 }
      );
    }

    // 3. Guruhni yaratish
    const created = await prisma.group.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        courseId: course.id,
        teacherId: teacher.id,
        roomId: room.id,
        name,
        daysOfWeek,
        startTime,
        endTime,
        isActive: true,
      },
      include: {
        course: { select: { id: true, name: true, price: true } },
        teacher: { select: { id: true, fullName: true } },
        room: { select: { id: true, name: true, capacity: true } },
      },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: branch.id,
      userId: user.id,
      action: "GROUP_CREATE",
      entityType: "Group",
      entityId: created.id,
      details: `${created.name} (${created.course.name})`,
    });

    return NextResponse.json(
      {
        success: true,
        group: {
          id: created.id,
          name: created.name,
          branchId: created.branchId,
          courseId: created.courseId,
          courseName: created.course.name,
          coursePrice: Number(created.course.price),
          teacherId: created.teacherId,
          teacherName: created.teacher.fullName,
          roomId: created.roomId,
          roomName: created.room.name,
          daysOfWeek: created.daysOfWeek,
          startTime: created.startTime,
          endTime: created.endTime,
          studentsCount: 0,
          roomCapacity: created.room.capacity,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Group POST error:", error);
    return NextResponse.json(
      { error: "Guruh yaratishda ichki server xatosi" },
      { status: 500 }
    );
  }
}
