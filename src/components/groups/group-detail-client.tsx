"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  DoorOpen,
  Loader2,
  Plus,
  Save,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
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
import { InitialsAvatar } from "@/components/initials-avatar";
import { formatMoney, getTashkentTodayStr } from "@/lib/format";
import { DAY_FULL_MAP, DAY_SHORT_MAP } from "@/lib/schedule-utils";
import { cn } from "@/lib/utils";
import type {
  AttendanceStatusType,
  GroupDetailPayload,
} from "@/lib/group-detail";

interface GroupDetailClientProps {
  initialGroup: GroupDetailPayload;
  userRole: string;
}

const ATTENDANCE_OPTIONS: {
  value: AttendanceStatusType;
  label: string;
  activeClass: string;
}[] = [
  {
    value: "PRESENT",
    label: "Keldi",
    activeClass:
      "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-600/90",
  },
  {
    value: "ABSENT",
    label: "Kelmadi",
    activeClass:
      "border-destructive bg-destructive text-white hover:bg-destructive/90",
  },
  {
    value: "EXCUSED",
    label: "Sababli",
    activeClass:
      "border-amber-500 bg-amber-500 text-white hover:bg-amber-500/90",
  },
];

function buildDraftMap(group: GroupDetailPayload) {
  const map: Record<
    string,
    { status: AttendanceStatusType | null; note: string }
  > = {};
  for (const s of group.students) {
    map[s.studentId] = {
      status: s.attendanceStatus,
      note: s.attendanceNote || "",
    };
  }
  return map;
}

export function GroupDetailClient({
  initialGroup,
  userRole,
}: GroupDetailClientProps) {
  const router = useRouter();
  const [group, setGroup] = useState<GroupDetailPayload>(initialGroup);
  const [selectedDate, setSelectedDate] = useState(initialGroup.date);
  const [drafts, setDrafts] = useState(() => buildDraftMap(initialGroup));
  const [loadingDate, setLoadingDate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [addStudentOpen, setAddStudentOpen] = useState(false);

  const canManageStudents = userRole !== "TEACHER";
  const todayStr = getTashkentTodayStr();

  const reloadForDate = async (dateStr: string) => {
    setLoadingDate(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/groups/${group.id}?date=${encodeURIComponent(dateStr)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.group) {
          setGroup(data.group);
          setSelectedDate(data.group.date);
          setDrafts(buildDraftMap(data.group));
        }
      }
    } finally {
      setLoadingDate(false);
    }
  };

  const handleDateChange = (newDate: string) => {
    if (!newDate) return;
    setSelectedDate(newDate);
    reloadForDate(newDate);
  };

  const setStudentStatus = (
    studentId: string,
    status: AttendanceStatusType
  ) => {
    setFeedback(null);
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        status,
        note: prev[studentId]?.note ?? "",
      },
    }));
  };

  const markAllPresent = () => {
    setFeedback(null);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of group.students) {
        next[s.studentId] = {
          status: "PRESENT",
          note: prev[s.studentId]?.note ?? "",
        };
      }
      return next;
    });
  };

  const selectedRecords = useMemo(() => {
    return group.students
      .map((s) => {
        const d = drafts[s.studentId];
        if (!d?.status) return null;
        return {
          studentId: s.studentId,
          status: d.status,
          note: d.note.trim() || null,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [group.students, drafts]);

  const handleSaveAttendance = async () => {
    if (selectedRecords.length === 0) {
      const msg = "Kamida bitta o'quvchi uchun Keldi, Kelmadi yoki Sababli tanlang.";
      setFeedback({ type: "error", text: msg });
      toast.error(msg);
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/groups/${group.id}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          records: selectedRecords,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || "Davomatni saqlashda xatolik yuz berdi";
        setFeedback({ type: "error", text: msg });
        toast.error(msg);
        return;
      }

      await reloadForDate(selectedDate);
      router.refresh();

      if (data.chargedCount > 0) {
        const msg = `Davomat saqlandi (${data.savedCount} ta). ${data.chargedCount} ta o'quvchi balansidan jami ${formatMoney(data.totalCharged)} yechildi.`;
        setFeedback({ type: "success", text: msg });
        toast.success(msg);
      } else {
        const msg = `Davomat saqlandi (${data.savedCount} ta). Qo'shimcha dars puli yechilmadi.`;
        setFeedback({ type: "success", text: msg });
        toast.success(msg);
      }
    } catch {
      const msg = "Server bilan aloqa uzildi";
      setFeedback({ type: "error", text: msg });
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top navigation & title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link
              href="/groups"
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Guruhlar</span>
            </Link>
            <span>/</span>
            <Link href="/schedule" className="hover:text-foreground">
              Dars jadvali
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#0B2545] dark:text-white">
              {group.name}
            </h1>
            <Badge variant="secondary">{group.courseName}</Badge>
            <Badge variant="outline">{group.branchName}</Badge>
          </div>
        </div>

        {canManageStudents && (
          <Button
            onClick={() => setAddStudentOpen(true)}
            variant="outline"
            className="h-9 gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>Guruhga o&apos;quvchi qo&apos;shish</span>
          </Button>
        )}
      </div>

      {/* Group info cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <InitialsAvatar name={group.teacherName} size="md" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">O&apos;qituvchi</p>
              <p className="truncate font-semibold">{group.teacherName}</p>
              <p className="text-xs text-muted-foreground font-mono">
                {group.teacherPhone}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>Dars vaqti</span>
            </p>
            <p className="font-semibold font-mono">
              {group.startTime} – {group.endTime}
            </p>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {group.daysOfWeek.map((d) => (
                <Badge key={d} variant="secondary" className="text-[10px]">
                  {DAY_SHORT_MAP[d] ?? DAY_FULL_MAP[d]}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <DoorOpen className="h-3.5 w-3.5" />
              <span>Xona va sig&apos;im</span>
            </p>
            <p className="font-semibold">{group.roomName}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              <span>
                {group.students.length} / {group.roomCapacity} nafar o&apos;quvchi
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-muted-foreground">Kurs va 1 dars narxi</p>
            <p className="font-semibold">{formatMoney(group.coursePrice)}</p>
            <p className="text-xs text-muted-foreground">
              {group.lessonsPerMonth} dars/oy • 1 dars:{" "}
              <span className="font-medium text-foreground">
                {formatMoney(group.baseLessonPrice)}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Davomat bo'limi */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg text-[#0B2545] dark:text-white">
                <Calendar className="h-5 w-5 text-[#F5B800] dark:text-[#60A5FA]" />
                <span>Davomat</span>
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                &ldquo;Keldi&rdquo; yoki &ldquo;Kelmadi&rdquo; belgilanganda
                o&apos;quvchi balansidan 1 ta dars narxi (chegirma bilan)
                avtomatik yechiladi. Bir sana uchun 2 marta yechilmaydi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="h-9 w-[160px]"
                  disabled={loadingDate}
                />
                {selectedDate !== todayStr && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDateChange(todayStr)}
                    disabled={loadingDate}
                  >
                    Bugun
                  </Button>
                )}
              </div>

              {group.students.length > 0 && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={markAllPresent}
                    disabled={loadingDate || saving}
                  >
                    <Check className="h-3.5 w-3.5 mr-1" />
                    Barchasi keldi
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSaveAttendance}
                    disabled={loadingDate || saving || selectedRecords.length === 0}
                    className="h-9 gap-1.5"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saqlanmoqda...</span>
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        <span>Davomatni saqlash</span>
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {feedback && (
            <div
              className={cn(
                "mx-4 mt-4 flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm",
                feedback.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              )}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Yopish"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loadingDate ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Davomat yuklanmoqda...</span>
            </div>
          ) : group.students.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="Guruhda o'quvchilar yo'q"
                description="Ushbu guruhga hali bironta o'quvchi biriktirilmagan."
                actionLabel={canManageStudents ? "O'quvchi qo'shish" : undefined}
                onAction={canManageStudents ? () => setAddStudentOpen(true) : undefined}
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {group.students.map((student) => {
                const draft = drafts[student.studentId] ?? {
                  status: null,
                  note: "",
                };
                const isDebtor = student.balance < 0;

                return (
                  <div
                    key={student.studentId}
                    className="flex flex-col gap-3 p-4 odd:bg-white even:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between dark:odd:bg-[#131C31] dark:even:bg-[#162038]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <InitialsAvatar name={student.fullName} size="md" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium truncate">
                            {student.fullName}
                          </p>
                          {student.discountPercent > 0 && (
                            <Badge variant="secondary" className="text-[10px]">
                              Chegirma -{student.discountPercent}%
                            </Badge>
                          )}
                          {student.isChargedForDate && (
                            <Badge
                              variant="outline"
                              className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px]"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Yechilgan
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                          <span className="font-mono">{student.phone}</span>
                          <span>•</span>
                          <span>
                            1 dars:{" "}
                            <strong className="text-foreground">
                              {formatMoney(student.lessonPrice)}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>
                            Balans:{" "}
                            <strong
                              className={cn(
                                "font-mono",
                                isDebtor
                                  ? "text-destructive"
                                  : "text-emerald-600 dark:text-emerald-400"
                              )}
                            >
                              {formatMoney(student.balance)}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        role="group"
                        aria-label={`${student.fullName} davomati`}
                        className="inline-flex rounded-lg border bg-muted/40 p-1 gap-1"
                      >
                        {ATTENDANCE_OPTIONS.map((opt) => {
                          const isActive = draft.status === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                setStudentStatus(student.studentId, opt.value)
                              }
                              className={cn(
                                "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                                isActive
                                  ? opt.activeClass
                                  : "border-transparent bg-transparent text-muted-foreground hover:bg-background hover:text-foreground"
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Guruhga mavjud o'quvchini qo'shish modali */}
      <AddStudentToGroupModal
        open={addStudentOpen}
        onOpenChange={setAddStudentOpen}
        group={group}
        onAdded={() => reloadForDate(selectedDate)}
      />
    </div>
  );
}

function AddStudentToGroupModal({
  open,
  onOpenChange,
  group,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: GroupDetailPayload;
  onAdded: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Guruhga o&apos;quvchi qo&apos;shish</DialogTitle>
          <DialogDescription>
            {group.name} guruhiga {group.branchName} o&apos;quvchilaridan birini
            biriktiring.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <AddStudentToGroupForm
            group={group}
            onClose={() => onOpenChange(false)}
            onAdded={onAdded}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AddStudentToGroupForm({
  group,
  onClose,
  onAdded,
}: {
  group: GroupDetailPayload;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [studentId, setStudentId] = useState(
    group.availableStudents[0]?.id || ""
  );
  const [discountPercent, setDiscountPercent] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const studentItems = useMemo(
    () =>
      group.availableStudents.map((s) => ({
        value: s.id,
        label: `${s.fullName} (${s.phone})`,
      })),
    [group.availableStudents]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!studentId) {
      setError("O'quvchini tanlang");
      return;
    }

    const discount = Number(discountPercent);
    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      setError("Chegirma 0% dan 100% gacha bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/students/${studentId}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: group.id,
          discountPercent: Math.trunc(discount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Xatolik yuz berdi";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("O'quvchi guruhga qo'shildi");
      onClose();
      onAdded();
    } catch {
      setError("Server bilan aloqa uzildi");
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  if (group.availableStudents.length === 0) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          Ushbu filialdagi barcha faol o&apos;quvchilar allaqachon bu guruhda
          mavjud. Yangi o&apos;quvchini &ldquo;O&apos;quvchilar&rdquo;
          sahifasidan qo&apos;shishingiz mumkin.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Yopish
          </Button>
          <Link
            href="/students"
            className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            O&apos;quvchilar sahifasi
          </Link>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>O&apos;quvchi</Label>
        <Select
          items={studentItems}
          value={studentId}
          onValueChange={(v) => v && setStudentId(v)}
        >
          <SelectTrigger className="h-9 w-full">
            <SelectValue placeholder="O'quvchini tanlang" />
          </SelectTrigger>
          <SelectContent>
            {studentItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="group-enroll-discount">Chegirma (%)</Label>
        <Input
          id="group-enroll-discount"
          type="number"
          min={0}
          max={100}
          value={discountPercent}
          onChange={(e) => setDiscountPercent(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          1 dars narxi:{" "}
          <strong className="text-foreground">
            {formatMoney(
              group.baseLessonPrice *
                ((100 -
                  Math.min(100, Math.max(0, Number(discountPercent) || 0))) /
                  100)
            )}
          </strong>
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={onClose}
          disabled={submitting}
        >
          Bekor qilish
        </Button>
        <Button
          type="submit"
          className="w-full sm:w-auto font-semibold"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Qo&apos;shilmoqda...</span>
            </>
          ) : (
            "Guruhga qo'shish"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
