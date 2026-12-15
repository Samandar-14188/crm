import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { getGroupDetailData } from "@/lib/group-detail";
import { prisma } from "@/lib/prisma";
import {
  DAY_FULL_MAP,
  TIME_PATTERN,
  timeToMinutes,
  timesOverlap,
} from "@/lib/schedule";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id }] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
      context.params,
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");

    const group = await getGroupDetailData(tenant.id, id, date);
    if (!group) {
      return NextResponse.json(
        { error: "Guruh topilmadi yoki ruxsat yo'q" },
        { status: 404 }
      );
    }

    if (user.role === "TEACHER" && group.teacherId !== user.id) {
      return NextResponse.json(
        { error: "Faqat o'zingizning guruhingizni ko'ra olasiz" },
        { status: 403 }
      );
    }

    return NextResponse.json({ group });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Group detail GET error:", error);
    return NextResponse.json(
      { error: "Guruh ma'lumotlarini yuklashda xatolik" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id }] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
      context.params,
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    if (user.role === "TEACHER") {
      return NextResponse.json(
        { error: "Guruhni tahrirlash uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existingGroup = await prisma.group.findFirst({
      where: { id, ...withTenant(tenant.id) },
      include: {
        branch: {
          select: { id: true, workStartHour: true, workEndHour: true },
        },
      },
    });

    if (!existingGroup) {
      return NextResponse.json(
        { error: "Guruh topilmadi" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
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

    if (!name || !courseId || !teacherId || !roomId) {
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

    const workStartMins = existingGroup.branch.workStartHour * 60;
    const workEndMins = existingGroup.branch.workEndHour * 60;
    if (startMins < workStartMins || endMins > workEndMins) {
      return NextResponse.json(
        {
          error: `Dars vaqti filial ish vaqti (${String(existingGroup.branch.workStartHour).padStart(2, "0")}:00–${String(existingGroup.branch.workEndHour).padStart(2, "0")}:00) ichida bo'lishi kerak`,
        },
        { status: 400 }
      );
    }

    const [course, room, teacher] = await Promise.all([
      prisma.course.findFirst({
        where: { id: courseId, branchId: existingGroup.branchId, ...withTenant(tenant.id) },
      }),
      prisma.room.findFirst({
        where: { id: roomId, branchId: existingGroup.branchId, ...withTenant(tenant.id) },
      }),
      prisma.user.findFirst({
        where: { id: teacherId, isActive: true, ...withTenant(tenant.id) },
      }),
    ]);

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

    const potentialConflicts = await prisma.group.findMany({
      where: {
        ...withTenant(tenant.id),
        id: { not: existingGroup.id },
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
        { error: conflicts[0], conflicts },
        { status: 409 }
      );
    }

    const updated = await prisma.group.update({
      where: { id: existingGroup.id },
      data: {
        name,
        courseId: course.id,
        teacherId: teacher.id,
        roomId: room.id,
        daysOfWeek,
        startTime,
        endTime,
      },
      include: {
        course: { select: { id: true, name: true, price: true } },
        teacher: { select: { id: true, fullName: true } },
        room: { select: { id: true, name: true, capacity: true } },
      },
    });

    await createAuditLog({
      tenantId: tenant.id,
      branchId: existingGroup.branchId,
      userId: user.id,
      action: "GROUP_UPDATE",
      entityType: "Group",
      entityId: updated.id,
      details: `${updated.name} (${updated.course.name})`,
    });

    return NextResponse.json({
      success: true,
      group: {
        id: updated.id,
        name: updated.name,
        courseId: updated.courseId,
        courseName: updated.course.name,
        coursePrice: Number(updated.course.price),
        teacherId: updated.teacherId,
        teacherName: updated.teacher.fullName,
        roomId: updated.roomId,
        roomName: updated.room.name,
        daysOfWeek: updated.daysOfWeek,
        startTime: updated.startTime,
        endTime: updated.endTime,
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Group PATCH error:", error);
    return NextResponse.json(
      { error: "Guruhni tahrirlashda xatolik" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id }] = await Promise.all([
      getCurrentTenant(request),
      getCurrentUser(request),
      context.params,
    ]);

    if (!tenant || !user) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    if (user.role === "TEACHER") {
      return NextResponse.json(
        { error: "Guruhni o'chirish uchun admin huquqi kerak" },
        { status: 403 }
      );
    }

    const existingGroup = await prisma.group.findFirst({
      where: { id, ...withTenant(tenant.id) },
      select: { id: true, branchId: true, name: true },
    });

    if (!existingGroup) {
      return NextResponse.json(
        { error: "Guruh topilmadi" },
        { status: 404 }
      );
    }

    const [attendanceCount, txCount] = await Promise.all([
      prisma.attendance.count({
        where: { groupId: existingGroup.id, ...withTenant(tenant.id) },
      }),
      prisma.transaction.count({
        where: {
          ...withTenant(tenant.id),
          description: { contains: `[att:${existingGroup.id}:` },
        },
      }),
    ]);

    if (attendanceCount === 0 && txCount === 0) {
      await prisma.group.delete({
        where: { id: existingGroup.id },
      });

      await createAuditLog({
        tenantId: tenant.id,
        branchId: existingGroup.branchId,
        userId: user.id,
        action: "GROUP_DELETE",
        entityType: "Group",
        entityId: existingGroup.id,
        details: `${existingGroup.name} bazadan o'chirildi`,
      });

      return NextResponse.json({
        success: true,
        archived: false,
        message: "Guruh bazadan o'chirildi",
      });
    }

    await prisma.$transaction([
      prisma.group.update({
        where: { id: existingGroup.id },
        data: { isActive: false },
      }),
      prisma.enrollment.updateMany({
        where: { groupId: existingGroup.id, ...withTenant(tenant.id) },
        data: { isActive: false },
      }),
    ]);

    await createAuditLog({
      tenantId: tenant.id,
      branchId: existingGroup.branchId,
      userId: user.id,
      action: "GROUP_ARCHIVE",
      entityType: "Group",
      entityId: existingGroup.id,
      details: `${existingGroup.name} arxivlandi`,
    });

    return NextResponse.json({
      success: true,
      archived: true,
      message: "Guruhda davomat/to'lov tarixi mavjudligi sababli arxivlandi",
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Group DELETE error:", error);
    return NextResponse.json(
      { error: "Guruhni o'chirishda xatolik" },
      { status: 500 }
    );
  }
}
