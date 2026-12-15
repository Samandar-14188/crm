"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SCHEDULE_DAYS,
  minutesToTime,
  timeToMinutes,
  type ScheduleCourseItem,
  type ScheduleRoomItem,
  type ScheduleTeacherItem,
} from "@/lib/schedule-utils";
import { cn } from "@/lib/utils";

export interface GroupModalInitialValues {
  daysOfWeek?: number[];
  startTime?: string;
  roomId?: string;
  teacherId?: string;
}

export interface GroupModalEditData {
  id: string;
  name: string;
  courseId: string;
  teacherId: string;
  roomId: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
}

interface CreateGroupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  branchName: string;
  workStartHour: number;
  workEndHour: number;
  courses: ScheduleCourseItem[];
  teachers: ScheduleTeacherItem[];
  rooms: ScheduleRoomItem[];
  initialValues?: GroupModalInitialValues;
  group?: GroupModalEditData | null;
  onCreated: () => void;
}

function generateQuarterHourOptions(startHour: number, endHour: number): string[] {
  const result: string[] = [];
  for (let mins = startHour * 60; mins <= endHour * 60; mins += 15) {
    result.push(minutesToTime(mins));
  }
  return result;
}

export function CreateGroupModal(props: CreateGroupModalProps) {
  const { open, onOpenChange, branchName, group } = props;
  const isEdit = Boolean(group);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Guruhni tahrirlash" : "Yangi guruh qo'shish"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? `${group?.name} guruhi ma'lumotlarini yangilang. Xona va o'qituvchi bandligi avtomatik tekshiriladi.`
              : `${branchName} uchun yangi guruh jadvalini yarating. Xona va o'qituvchi bandligi avtomatik tekshiriladi.`}
          </DialogDescription>
        </DialogHeader>

        {open && <CreateGroupForm key={group?.id ?? "new"} {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function CreateGroupForm({
  onOpenChange,
  branchId,
  workStartHour,
  workEndHour,
  courses,
  teachers,
  rooms,
  initialValues,
  group,
  onCreated,
}: CreateGroupModalProps) {
  const isEdit = Boolean(group);
  const defaultCourse = courses[0];
  const defaultStart =
    group?.startTime ||
    initialValues?.startTime ||
    minutesToTime(Math.max(workStartHour * 60, 9 * 60));
  const defaultEnd =
    group?.endTime ||
    minutesToTime(
      Math.min(
        workEndHour * 60,
        timeToMinutes(defaultStart) + (defaultCourse?.durationMinutes ?? 90)
      )
    );

  const [name, setName] = useState(group?.name ?? "");
  const [courseId, setCourseId] = useState(
    group?.courseId || defaultCourse?.id || ""
  );
  const [teacherId, setTeacherId] = useState(
    group?.teacherId || initialValues?.teacherId || teachers[0]?.id || ""
  );
  const [roomId, setRoomId] = useState(
    group?.roomId || initialValues?.roomId || rooms[0]?.id || ""
  );
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    group?.daysOfWeek && group.daysOfWeek.length > 0
      ? group.daysOfWeek
      : initialValues?.daysOfWeek && initialValues.daysOfWeek.length > 0
        ? initialValues.daysOfWeek
        : [1, 3, 5]
  );
  const [startTime, setStartTime] = useState(defaultStart);
  const [endTime, setEndTime] = useState(defaultEnd);
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const timeOptions = useMemo(
    () => generateQuarterHourOptions(workStartHour, workEndHour),
    [workStartHour, workEndHour]
  );

  const startOptions = useMemo(
    () => timeOptions.slice(0, Math.max(1, timeOptions.length - 1)),
    [timeOptions]
  );

  const courseItems = useMemo(
    () =>
      courses.map((c) => ({
        value: c.id,
        label: `${c.name} (${c.durationMinutes} daq)`,
      })),
    [courses]
  );

  const teacherItems = useMemo(
    () =>
      teachers.map((t) => ({
        value: t.id,
        label: t.fullName,
      })),
    [teachers]
  );

  const roomItems = useMemo(
    () =>
      rooms.map((r) => ({
        value: r.id,
        label: `${r.name} (${r.capacity} o'rin)`,
      })),
    [rooms]
  );

  const handleCourseChange = (newCourseId: string | null) => {
    if (!newCourseId) return;
    setCourseId(newCourseId);
    const course = courses.find((c) => c.id === newCourseId);
    if (course) {
      const nextEnd = Math.min(
        workEndHour * 60,
        timeToMinutes(startTime) + course.durationMinutes
      );
      if (nextEnd > timeToMinutes(startTime)) {
        setEndTime(minutesToTime(nextEnd));
      }
    }
  };

  const handleStartTimeChange = (newStart: string | null) => {
    if (!newStart) return;
    setStartTime(newStart);
    const course = courses.find((c) => c.id === courseId);
    const duration = course?.durationMinutes ?? 90;
    const nextEnd = Math.min(workEndHour * 60, timeToMinutes(newStart) + duration);
    if (nextEnd > timeToMinutes(newStart)) {
      setEndTime(minutesToTime(nextEnd));
    }
  };

  const toggleDay = (dayValue: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConflicts([]);

    if (!name.trim()) {
      setError("Guruh nomini kiriting");
      return;
    }
    if (!courseId || !teacherId || !roomId) {
      setError("Kurs, o'qituvchi va xonani tanlang");
      return;
    }
    if (daysOfWeek.length === 0) {
      setError("Kamida bitta hafta kunini tanlang");
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setError("Tugash vaqti boshlanish vaqtidan keyin bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(isEdit ? `/api/groups/${group!.id}` : "/api/groups", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          ...(isEdit ? {} : { branchId }),
          courseId,
          teacherId,
          roomId,
          daysOfWeek,
          startTime,
          endTime,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg =
          data.error ||
          (isEdit
            ? "Guruhni tahrirlashda xatolik yuz berdi"
            : "Guruh yaratishda xatolik yuz berdi");
        setError(msg);
        toast.error(msg);
        if (Array.isArray(data.conflicts)) {
          setConflicts(data.conflicts);
        }
        return;
      }

      toast.success(
        isEdit
          ? "Guruh ma'lumotlari yangilandi"
          : "Yangi guruh muvaffaqiyatli yaratildi"
      );
      onOpenChange(false);
      onCreated();
    } catch {
      setError("Server bilan aloqa uzildi");
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="group-name">Guruh nomi</Label>
          <Input
            id="group-name"
            placeholder="Masalan: IELTS-02"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1">
          <Label>Kurs</Label>
          <Select
            items={courseItems}
            value={courseId}
            onValueChange={handleCourseChange}
          >
            <SelectTrigger className="w-full h-9">
              <SelectValue placeholder="Kursni tanlang" />
            </SelectTrigger>
            <SelectContent>
              {courses.map((course) => (
                <SelectItem key={course.id} value={course.id}>
                  {course.name} ({course.durationMinutes} daq)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label>Xona</Label>
          <Select
            items={roomItems}
            value={roomId}
            onValueChange={(v) => v && setRoomId(v)}
          >
            <SelectTrigger className="w-full h-9">
              <SelectValue placeholder="Xonani tanlang" />
            </SelectTrigger>
            <SelectContent>
              {rooms.map((room) => (
                <SelectItem key={room.id} value={room.id}>
                  {room.name} ({room.capacity} o&apos;rin)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label>O&apos;qituvchi</Label>
          <Select
            items={teacherItems}
            value={teacherId}
            onValueChange={(v) => v && setTeacherId(v)}
          >
            <SelectTrigger className="w-full h-9">
              <SelectValue placeholder="O'qituvchini tanlang" />
            </SelectTrigger>
            <SelectContent>
              {teachers.map((teacher) => (
                <SelectItem key={teacher.id} value={teacher.id}>
                  {teacher.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label>Hafta kunlari</Label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDaysOfWeek([1, 3, 5])}
              className="text-[11px] font-medium text-[#0B2545] hover:underline dark:text-[#60A5FA]"
            >
              Toq kunlar
            </button>
            <span className="text-muted-foreground text-xs">•</span>
            <button
              type="button"
              onClick={() => setDaysOfWeek([2, 4, 6])}
              className="text-[11px] font-medium text-[#0B2545] hover:underline dark:text-[#60A5FA]"
            >
              Juft kunlar
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {SCHEDULE_DAYS.map((day) => {
            const selected = daysOfWeek.includes(day.value);
            return (
              <button
                key={day.value}
                type="button"
                onClick={() => toggleDay(day.value)}
                className={cn(
                  "h-8 rounded-lg border text-xs font-medium transition-colors",
                  selected
                    ? "border-[#0B2545] bg-[#0B2545] text-white dark:border-[#2563EB] dark:bg-[#2563EB]"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {day.short}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2">
        <div className="space-y-1">
          <Label>Boshlanish vaqti</Label>
          <Select value={startTime} onValueChange={handleStartTimeChange}>
            <SelectTrigger className="w-full h-9">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <SelectValue placeholder="Vaqt" />
              </div>
            </SelectTrigger>
            <SelectContent>
              {startOptions.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label>Tugash vaqti</Label>
          <Select value={endTime} onValueChange={(v) => v && setEndTime(v)}>
            <SelectTrigger className="w-full h-9">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <SelectValue placeholder="Vaqt" />
              </div>
            </SelectTrigger>
            <SelectContent>
              {timeOptions.slice(1).map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">{error}</p>
              {conflicts.length > 1 && (
                <ul className="list-disc pl-4 space-y-0.5">
                  {conflicts.slice(1).map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={() => onOpenChange(false)}
          disabled={submitting}
        >
          Bekor qilish
        </Button>
        <Button
          type="submit"
          className="w-full sm:w-auto font-semibold"
          disabled={
            submitting ||
            courses.length === 0 ||
            rooms.length === 0 ||
            teachers.length === 0
          }
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Tekshirilmoqda...</span>
            </>
          ) : (
            "Saqlash"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
