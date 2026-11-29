import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrentTenant, withTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await getCurrentTenant(request);
    if (!tenant) {
      return NextResponse.json(
        { error: "Avtorizatsiya talab qilinadi" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim();
    const branchId = searchParams.get("branchId");

    const baseWhere = {
      ...withTenant(tenant.id),
      ...(branchId ? { branchId } : {}),
    };

    const [students, groups] = await Promise.all([
      prisma.student.findMany({
        where: {
          ...baseWhere,
          ...(query
            ? {
                OR: [
                  { fullName: { contains: query, mode: "insensitive" } },
                  { phone: { contains: query, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          fullName: true,
          phone: true,
          balance: true,
          status: true,
          branch: { select: { name: true } },
          enrollments: {
            where: { isActive: true, ...withTenant(tenant.id) },
            select: { group: { select: { name: true } } },
            take: 2,
          },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.group.findMany({
        where: {
          ...baseWhere,
          isActive: true,
          ...(query
            ? {
                OR: [
                  { name: { contains: query, mode: "insensitive" } },
                  { course: { name: { contains: query, mode: "insensitive" } } },
                  { teacher: { fullName: { contains: query, mode: "insensitive" } } },
                  { room: { name: { contains: query, mode: "insensitive" } } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          name: true,
          startTime: true,
          endTime: true,
          daysOfWeek: true,
          course: { select: { name: true } },
          teacher: { select: { fullName: true } },
          room: { select: { name: true } },
          _count: {
            select: {
              enrollments: {
                where: { isActive: true, ...withTenant(tenant.id) },
              },
            },
          },
        },
        orderBy: { name: "asc" },
        take: 8,
      }),
    ]);

    return NextResponse.json({
      students: students.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        phone: s.phone,
        balance: Number(s.balance),
        status: s.status,
        branchName: s.branch.name,
        groups: s.enrollments.map((e) => e.group.name),
      })),
      groups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        courseName: g.course.name,
        teacherName: g.teacher.fullName,
        roomName: g.room.name,
        startTime: g.startTime,
        endTime: g.endTime,
        daysOfWeek: g.daysOfWeek,
        studentsCount: g._count.enrollments,
      })),
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Search GET error:", error);
    return NextResponse.json(
      { error: "Qidiruvda xatolik yuz berdi" },
      { status: 500 }
    );
  }
}
