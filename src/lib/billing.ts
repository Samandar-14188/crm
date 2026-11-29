import { Prisma } from "@prisma/client";

/**
 * 1 ta dars narxini Decimal aniqligida hisoblaydi:
 * (coursePrice / lessonsPerMonth) * (100 - discountPercent) / 100
 */
export function calculateLessonCharge(
  coursePrice: Prisma.Decimal | number | string,
  lessonsPerMonth: number,
  discountPercent: number
): Prisma.Decimal {
  const price = new Prisma.Decimal(coursePrice);
  const lessons = lessonsPerMonth > 0 ? lessonsPerMonth : 1;
  const clampedDiscount = Math.min(100, Math.max(0, Math.trunc(discountPercent)));

  return price
    .div(lessons)
    .mul(new Prisma.Decimal(100 - clampedDiscount))
    .div(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

/**
 * Davomat yozuvi uchun deterministik izoh teg'i (bir sana uchun 2 marta yechmaslik uchun).
 */
export function buildAttendanceChargeRef(groupId: string, dateStr: string): string {
  return `[att:${groupId}:${dateStr}]`;
}
