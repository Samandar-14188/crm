import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { AttendanceStatus, Prisma } from "@prisma/client";
import { getCurrentTenant, getCurrentUser, withTenant } from "@/lib/auth";
import {
  buildAttendanceChargeRef,
  calculateLessonCharge,
} from "@/lib/billing";
import { parseDateOnly } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/lib/telegram";
import { createAuditLog } from "@/lib/audit";

const VALID_ATTENDANCE: AttendanceStatus[] = ["PRESENT", "ABSENT", "EXCUSED"];

interface AttendanceInputRecord {
  studentId: string;
  status: AttendanceStatus;
  note?: string | null;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant, user, { id: groupId }] = await Promise.all([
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

    const body = await request.json();
    const dateStr = typeof body?.date === "string" ? body.date.trim() : "";
    const parsedDate = parseDateOnly(dateStr);

    if (!parsedDate) {
      return NextResponse.json(
        { error: "Sana formati noto'g'ri (YYYY-MM-DD kutilmoqda)" },
        { status: 400 }
      );
    }

    // Yagona yozuv yoki massivni bir xil formatga keltirish
    const rawRecords: unknown[] = Array.isArray(body?.records)
      ? body.records
      : body?.studentId
        ? [
            {
              studentId: body.studentId,
              status: body.status,
              note: body.note,
            },
          ]
        : [];

    if (rawRecords.length === 0) {
      return NextResponse.json(
        { error: "Kamida bitta o'quvchi davomati yuborilishi shart" },
        { status: 400 }
      );
    }

    const recordsMap = new Map<string, AttendanceInputRecord>();
    for (const item of rawRecords) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const studentId =
        typeof rec.studentId === "string" ? rec.studentId.trim() : "";
      const status =
        typeof rec.status === "string" ? rec.status.trim() : "";
      const note =
        typeof rec.note === "string" && rec.note.trim()
          ? rec.note.trim()
          : null;

      if (!studentId || !VALID_ATTENDANCE.includes(status as AttendanceStatus)) {
        return NextResponse.json(
          { error: "Davomat ma'lumotlari noto'g'ri" },
          { status: 400 }
        );
      }

      recordsMap.set(studentId, {
        studentId,
        status: status as AttendanceStatus,
        note,
      });
    }

    const records = Array.from(recordsMap.values());
    const studentIds = records.map((r) => r.studentId);
    const chargeRef = buildAttendanceChargeRef(groupId, dateStr);

    const result = await prisma.$transaction(
      async (tx) => {
        const [group, enrollments, existingAttendances, existingChargeTxs] =
          await Promise.all([
            tx.group.findFirst({
              where: {
                id: groupId,
                isActive: true,
                ...withTenant(tenant.id),
              },
              include: {
                course: {
                  select: {
                    id: true,
                    name: true,
                    price: true,
                    lessonsPerMonth: true,
                  },
                },
              },
            }),
            tx.enrollment.findMany({
              where: {
                ...withTenant(tenant.id),
                groupId,
                isActive: true,
                studentId: { in: studentIds },
                student: { ...withTenant(tenant.id) },
              },
              select: {
                studentId: true,
                discountPercent: true,
                customMonthlyPrice: true,
                student: {
                  select: {
                    fullName: true,
                    status: true,
                    telegramChatId: true,
                    parentTelegramChatId: true,
                  },
                },
              },
            }),
            tx.attendance.findMany({
              where: {
                groupId,
                date: parsedDate,
                studentId: { in: studentIds },
              },
              select: {
                id: true,
                studentId: true,
                status: true,
              },
            }),
            tx.transaction.findMany({
              where: {
                ...withTenant(tenant.id),
                studentId: { in: studentIds },
                type: "CHARGE",
                description: { contains: chargeRef },
              },
              select: { studentId: true },
            }),
          ]);

        if (!group) {
          return { error: "Guruh topilmadi", status: 404 as const };
        }

        if (user.role === "TEACHER" && group.teacherId !== user.id) {
          return {
            error: "Faqat o'zingizning guruhingiz davomatini belgilay olasiz",
            status: 403 as const,
          };
        }

        const enrollmentMap = new Map(
          enrollments.map((e) => [e.studentId, e])
        );
        const existingAttMap = new Map(
          existingAttendances.map((a) => [a.studentId, a])
        );
        const alreadyChargedStudentIds = new Set(
          existingChargeTxs
            .map((t) => t.studentId)
            .filter((id): id is string => Boolean(id))
        );

        for (const rec of records) {
          if (!enrollmentMap.has(rec.studentId)) {
            return {
              error: "Ro'yxatda bu guruhga tegishli bo'lmagan o'quvchi bor",
              status: 400 as const,
            };
          }
        }

        const attendancesToCreate: Prisma.AttendanceCreateManyInput[] = [];
        const attendancesToUpdate: {
          id: string;
          status: AttendanceStatus;
          note: string | null;
        }[] = [];
        const chargesToApply: {
          studentId: string;
          amount: Prisma.Decimal;
        }[] = [];

        let chargedCount = 0;
        let totalCharged = new Prisma.Decimal(0);

        for (const rec of records) {
          const enrollment = enrollmentMap.get(rec.studentId)!;
          const existingAtt = existingAttMap.get(rec.studentId);

          if (existingAtt) {
            attendancesToUpdate.push({
              id: existingAtt.id,
              status: rec.status,
              note: rec.note ?? null,
            });
          } else {
            attendancesToCreate.push({
              tenantId: tenant.id,
              groupId: group.id,
              studentId: rec.studentId,
              date: parsedDate,
              status: rec.status,
              note: rec.note ?? null,
            });
          }

          // Faqat ACTIVE o'quvchilardan dars puli yechiladi (FROZEN / ARCHIVED himoyasi)
          if (enrollment.student.status !== "ACTIVE") {
            continue;
          }

          const shouldChargeStatus =
            rec.status === "PRESENT" || rec.status === "ABSENT";
          if (!shouldChargeStatus) {
            continue;
          }

          const wasChargedStatus =
            existingAtt?.status === "PRESENT" ||
            existingAtt?.status === "ABSENT";
          if (wasChargedStatus || alreadyChargedStudentIds.has(rec.studentId)) {
            continue;
          }

          const chargeAmount = calculateLessonCharge(
            group.course.price,
            group.course.lessonsPerMonth,
            enrollment.discountPercent,
            enrollment.customMonthlyPrice
          );

          if (chargeAmount.gt(0)) {
            chargesToApply.push({
              studentId: rec.studentId,
              amount: chargeAmount,
            });
            chargedCount += 1;
            totalCharged = totalCharged.add(chargeAmount);
          }
        }

        await Promise.all([
          attendancesToCreate.length > 0
            ? tx.attendance.createMany({ data: attendancesToCreate })
            : Promise.resolve(),
          ...attendancesToUpdate.map((u) =>
            tx.attendance.update({
              where: { id: u.id },
              data: { status: u.status, note: u.note },
            })
          ),
          ...chargesToApply.map((c) =>
            tx.student.updateMany({
              where: { id: c.studentId, ...withTenant(tenant.id) },
              data: { balance: { decrement: c.amount } },
            })
          ),
          chargesToApply.length > 0
            ? tx.transaction.createMany({
                data: chargesToApply.map((c) => ({
                  tenantId: tenant.id,
                  branchId: group.branchId,
                  studentId: c.studentId,
                  userId: user.id,
                  type: "CHARGE",
                  method: "CASH",
                  amount: c.amount,
                  description: `Dars: ${group.name} (${dateStr}) ${chargeRef}`,
                })),
              })
            : Promise.resolve(),
        ]);

        return {
          status: 200 as const,
          groupId: group.id,
          groupName: group.name,
          branchId: group.branchId,
          savedCount: records.length,
          chargedCount,
          totalCharged: Number(totalCharged),
          notifications: records.flatMap((rec) => {
            const enr = enrollmentMap.get(rec.studentId);
            if (!enr) return [];
            if (rec.status !== "ABSENT" && rec.status !== "PRESENT") return [];
            const chatIds = Array.from(
              new Set(
                [
                  enr.student.telegramChatId,
                  enr.student.parentTelegramChatId,
                ].filter((id): id is string => Boolean(id))
              )
            );
            const msg =
              rec.status === "ABSENT"
                ? `Hurmatli ota-ona, ${enr.student.fullName} bugun ${dateStr} kuni ${group.name} darsiga kelmadi.`
                : `✅ ${enr.student.fullName} bugun ${dateStr} kuni ${group.name} darsiga keldi.`;
            return chatIds.map((chatId) => ({ chatId, text: msg }));
          }),
        };
      },
      { maxWait: 10000, timeout: 25000 }
    );

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    try {
      await createAuditLog({
        tenantId: tenant.id,
        branchId: result.branchId,
        userId: user.id,
        action: "ATTENDANCE_SAVE",
        entityType: "Group",
        entityId: result.groupId,
        details: `${result.groupName} (${dateStr}) — ${result.savedCount} ta davomat, ${result.chargedCount} ta yechim`,
      });
    } catch (auditErr) {
      console.error("[Attendance] AuditLog xatosi:", auditErr);
    }

    if (result.notifications.length > 0) {
      try {
        await Promise.allSettled(
          result.notifications.map((n) => sendTelegramMessage(n.chatId, n.text))
        );
      } catch (tgErr) {
        console.error("[Attendance] Telegram xabar yuborish xatosi:", tgErr);
      }
    }

    return NextResponse.json({
      success: true,
      savedCount: result.savedCount,
      chargedCount: result.chargedCount,
      totalCharged: result.totalCharged,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Attendance POST error:", error);
    return NextResponse.json(
      { error: "Davomatni saqlashda ichki server xatosi" },
      { status: 500 }
    );
  }
}
