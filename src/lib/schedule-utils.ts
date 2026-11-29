/**
 * Client va Server uchun umumiy dars jadvali tiplari va sof yordamchi funksiyalar.
 * Bu fayl DB yoki next/headers ga bog'liq emas.
 */

export const SCHEDULE_DAYS = [
  { value: 7, short: "Yak", full: "Yakshanba" },
  { value: 1, short: "Du", full: "Dushanba" },
  { value: 2, short: "Se", full: "Seshanba" },
  { value: 3, short: "Chor", full: "Chorshanba" },
  { value: 4, short: "Pa", full: "Payshanba" },
  { value: 5, short: "Ju", full: "Juma" },
  { value: 6, short: "Sha", full: "Shanba" },
] as const;

export const DAY_SHORT_MAP: Record<number, string> = {
  1: "Du",
  2: "Se",
  3: "Chor",
  4: "Pa",
  5: "Ju",
  6: "Sha",
  7: "Yak",
};

export const DAY_FULL_MAP: Record<number, string> = {
  1: "Dushanba",
  2: "Seshanba",
  3: "Chorshanba",
  4: "Payshanba",
  5: "Juma",
  6: "Shanba",
  7: "Yakshanba",
};

export const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return (
    timeToMinutes(startA) < timeToMinutes(endB) &&
    timeToMinutes(endA) > timeToMinutes(startB)
  );
}

export interface TimeSlot {
  start: string;
  end: string;
  label: string;
  startMinutes: number;
}

export function generateTimeSlots(startHour = 8, endHour = 22): TimeSlot[] {
  const slots: TimeSlot[] = [];
  for (let mins = startHour * 60; mins < endHour * 60; mins += 30) {
    const start = minutesToTime(mins);
    const end = minutesToTime(mins + 30);
    slots.push({
      start,
      end,
      label: `${start} - ${end}`,
      startMinutes: mins,
    });
  }
  return slots;
}

export function generateTimeOptions(startHour = 8, endHour = 22): string[] {
  const options: string[] = [];
  for (let mins = startHour * 60; mins <= endHour * 60; mins += 30) {
    options.push(minutesToTime(mins));
  }
  return options;
}

/**
 * JS Date.getDay() (0=Yak..6=Sha) -> Schema formati (1=Du..7=Yak)
 */
export function getTodayDayNumber(): number {
  const jsDay = new Date().getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export interface ScheduleGroupItem {
  id: string;
  name: string;
  branchId: string;
  courseId: string;
  courseName: string;
  coursePrice: number;
  teacherId: string;
  teacherName: string;
  roomId: string;
  roomName: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  studentsCount: number;
  roomCapacity: number;
}

export interface ScheduleRoomItem {
  id: string;
  name: string;
  capacity: number;
}

export interface ScheduleTeacherItem {
  id: string;
  fullName: string;
  phone: string;
}

export interface ScheduleCourseItem {
  id: string;
  name: string;
  price: number;
  lessonsPerMonth: number;
  durationMinutes: number;
}

export interface SchedulePayload {
  branchId: string;
  branchName: string;
  workStartHour: number;
  workEndHour: number;
  rooms: ScheduleRoomItem[];
  teachers: ScheduleTeacherItem[];
  courses: ScheduleCourseItem[];
  groups: ScheduleGroupItem[];
}
