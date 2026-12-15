"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  PauseCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusPill, type StatusTone } from "@/components/ui/status-pill";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Label } from "@/components/ui/label";
import { StudentProfileDrawer } from "@/components/students/student-profile-drawer";
import {
  EditEnrollmentDialog,
  EnrollmentPricingPicker,
  type EditableEnrollmentTarget,
  type PricingMode,
} from "@/components/students/enrollment-pricing-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InitialsAvatar } from "@/components/initials-avatar";
import { formatMoney } from "@/lib/format";
import { exportToExcel } from "@/lib/excel";
import { cn } from "@/lib/utils";
import type {
  StudentGroupOption,
  StudentRow,
  StudentsPagePayload,
} from "@/lib/students";

interface StudentsClientProps {
  data: StudentsPagePayload;
  initialQuery: string;
  userRole: string;
}

const STATUS_META: Record<
  StudentRow["status"],
  { label: string; tone: StatusTone; badgeClass: string }
> = {
  ACTIVE: {
    label: "Faol",
    tone: "emerald",
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  },
  FROZEN: {
    label: "Muzlatilgan",
    tone: "amber",
    badgeClass:
      "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
  },
  ARCHIVED: {
    label: "Arxiv",
    tone: "slate",
    badgeClass:
      "bg-slate-500/15 text-slate-600 border-slate-500/30 dark:text-slate-300",
  },
};

export function StudentsClient({
  data,
  initialQuery,
  userRole,
}: StudentsClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState(initialQuery);
  const [debtorsOnly, setDebtorsOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<StudentRow | null>(null);
  const [enrollStudent, setEnrollStudent] = useState<StudentRow | null>(null);
  const [drawerStudent, setDrawerStudent] = useState<StudentRow | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const canManage = userRole !== "TEACHER";

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.students.filter((s) => {
      if (debtorsOnly && s.balance >= 0) return false;
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.parentPhone?.toLowerCase().includes(q) ?? false) ||
        s.enrollments.some((e) => e.groupName.toLowerCase().includes(q))
      );
    });
  }, [data.students, search, debtorsOnly, statusFilter]);

  const handleStatusChange = async (
    studentId: string,
    newStatus: StudentRow["status"]
  ) => {
    if (!canManage) return;
    setUpdatingStatusId(studentId);
    try {
      const res = await fetch(`/api/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(`O'quvchi holati "${STATUS_META[newStatus].label}" ga o'zgartirildi`);
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Holatni o'zgartirishda xatolik");
      }
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const activeCount = useMemo(
    () => data.students.filter((s) => s.status === "ACTIVE").length,
    [data.students]
  );
  const frozenCount = useMemo(
    () => data.students.filter((s) => s.status === "FROZEN").length,
    [data.students]
  );
  const telegramCount = useMemo(
    () => data.students.filter((s) => s.hasTelegram).length,
    [data.students]
  );

  const handleExportExcel = () => {
    if (filteredStudents.length === 0) {
      toast.warning("Eksport qilish uchun o'quvchilar topilmadi");
      return;
    }
    const rows = filteredStudents.map((s) => ({
      "Ism-familiya": s.fullName,
      Telefon: s.phone,
      "Ota-ona telefoni": s.parentPhone || "—",
      "Tug'ilgan sana": s.birthDate || "—",
      Guruhlar:
        s.enrollments.map((e) => e.groupName).join(", ") || "Guruhsiz",
      "Balans (so'm)": s.balance,
      Holat: STATUS_META[s.status].label,
    }));
    const suffix = debtorsOnly ? "qarzdorlar" : "oquvchilar";
    exportToExcel(rows, "O'quvchilar", `${suffix}-${data.branchName}`);
    toast.success("Excel fayl yuklab olindi");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="O'quvchilar"
        description={`Jami ${data.students.length} ta o'quvchi • ${data.debtorsCount} ta qarzdor`}
        badge={<Badge variant="secondary">{data.branchName}</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={handleExportExcel}
              className="h-9 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Excel</span>
            </Button>
            {canManage && (
              <Button onClick={() => setCreateOpen(true)} className="h-9 gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Yangi o&apos;quvchi</span>
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Card
          onClick={() => {
            setStatusFilter("ALL");
            setDebtorsOnly(false);
          }}
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            statusFilter === "ALL" && !debtorsOnly && "ring-2 ring-primary/40 border-primary/50"
          )}
        >
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Jami o&apos;quvchilar
              </p>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
              {data.students.length}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground tabular-nums truncate">
              {telegramCount} tasida Telegram ulangan
            </p>
          </CardContent>
        </Card>

        <Card
          onClick={() => {
            setStatusFilter("ACTIVE");
            setDebtorsOnly(false);
          }}
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            statusFilter === "ACTIVE" && !debtorsOnly && "ring-2 ring-emerald-500/40 border-emerald-500/50"
          )}
        >
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Faol o&apos;quvchilar
              </p>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
              {activeCount}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground truncate">
              Darslarga qatnayotganlar
            </p>
          </CardContent>
        </Card>

        <Card
          onClick={() => {
            setStatusFilter("ALL");
            setDebtorsOnly(true);
          }}
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            debtorsOnly && "ring-2 ring-destructive/40 border-destructive/50"
          )}
        >
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Qarzdor o&apos;quvchilar
              </p>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                <AlertCircle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-destructive tabular-nums">
              {data.debtorsCount}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground truncate">
              Balansi manfiy holatdagilar
            </p>
          </CardContent>
        </Card>

        <Card
          onClick={() => {
            setStatusFilter("FROZEN");
            setDebtorsOnly(false);
          }}
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            statusFilter === "FROZEN" && !debtorsOnly && "ring-2 ring-amber-500/40 border-amber-500/50"
          )}
        >
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Muzlatilgan
              </p>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <PauseCircle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-amber-600 tabular-nums dark:text-amber-400">
              {frozenCount}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground truncate">
              Vaqtincha to&apos;xtatilganlar
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-sm">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism, telefon yoki guruh bo'yicha qidirish..."
            className="h-9 pl-9 pr-8"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Qidiruvni tozalash"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <div className="inline-flex rounded-lg border border-border bg-[#F4F7FB] p-0.5 text-xs dark:bg-[#0B1120]">
            {(["ALL", "ACTIVE", "FROZEN", "ARCHIVED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "rounded-md px-2.5 py-1.5 font-medium transition-colors",
                  statusFilter === st
                    ? "bg-[#0B2545] text-white shadow-xs dark:bg-[#2563EB]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {st === "ALL" ? "Barchasi" : STATUS_META[st].label}
              </button>
            ))}
          </div>

          {/* Faqat qarzdorlar */}
          <button
            type="button"
            onClick={() => setDebtorsOnly((prev) => !prev)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
              debtorsOnly
                ? "border-destructive bg-destructive text-white shadow-xs"
                : "border-border bg-card text-foreground hover:bg-muted"
            )}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Faqat qarzdorlar</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                debtorsOnly
                  ? "bg-white/20 text-white"
                  : "bg-destructive/10 text-destructive"
              )}
            >
              {data.debtorsCount}
            </span>
          </button>
        </div>
      </div>

      {/* Students Table */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base text-[#0B2545] dark:text-white">
            O&apos;quvchilar jadvali ({filteredStudents.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filteredStudents.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={GraduationCap}
                title="O'quvchilar topilmadi"
                description="Qidiruv yoki filtr shartlariga mos o'quvchi mavjud emas."
                actionLabel={canManage ? "Yangi o'quvchi" : undefined}
                onAction={canManage ? () => setCreateOpen(true) : undefined}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-wider text-[#0B2545]/80 dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-slate-300">
                    <th className="px-3 py-3">O&apos;quvchi</th>
                    <th className="px-3 py-3">Guruhlari</th>
                    <th className="px-3 py-3 text-right">Balans</th>
                    <th className="px-3 py-3">Holat</th>
                    {canManage && <th className="px-3 py-3 text-right">Amallar</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((student) => {
                    const isDebtor = student.balance < 0;
                    const statusMeta = STATUS_META[student.status];

                    return (
                      <tr
                        key={student.id}
                        className="odd:bg-white even:bg-[#F8FAFC] transition-colors hover:bg-[#EEF2F8] active:scale-[0.995] dark:odd:bg-[#131C31] dark:even:bg-[#162038] dark:hover:bg-[#1B2845]"
                      >
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <InitialsAvatar name={student.fullName} size="sm" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDrawerStudent(student)}
                                  className="font-medium truncate text-left text-[#0B2545] hover:text-primary hover:underline underline-offset-2 dark:text-white"
                                >
                                  {student.fullName}
                                </button>
                                {student.hasTelegram && (
                                  <span
                                    title="Telegram bot ulangan"
                                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400"
                                  >
                                    <Send className="h-2.5 w-2.5" />
                                    <span>TG ulangan</span>
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground font-mono tabular-nums">
                                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                  <Phone className="h-2.5 w-2.5" />
                                  {student.phone}
                                </span>
                                {student.parentPhone && (
                                  <span className="whitespace-nowrap opacity-80">
                                    • Ota-ona: {student.parentPhone}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          {student.enrollments.length === 0 ? (
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              Guruhsiz
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {student.enrollments.map((enr) => (
                                <Link
                                  key={enr.id}
                                  href={`/groups/${enr.groupId}`}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border bg-secondary/70 px-2 py-0.5 text-[11px] font-medium hover:bg-secondary"
                                >
                                  <span>{enr.groupName}</span>
                                  {enr.customMonthlyPrice !== null &&
                                  enr.customMonthlyPrice > 0 ? (
                                    <span className="rounded border border-amber-500/30 bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                      {formatMoney(enr.customMonthlyPrice)}
                                    </span>
                                  ) : enr.discountPercent > 0 ? (
                                    <span className="rounded bg-primary/15 px-1 text-[10px] text-primary">
                                      -{enr.discountPercent}%
                                    </span>
                                  ) : null}
                                </Link>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
                                isDebtor
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                              )}
                            >
                              {formatMoney(student.balance)}
                            </span>
                            {isDebtor && (
                              <StatusPill
                                label="Qarzdor"
                                tone="rose"
                                className="text-[10px] py-0 px-2"
                              />
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          {canManage ? (
                            <Select
                              items={[
                                { value: "ACTIVE", label: "● Faol" },
                                { value: "FROZEN", label: "● Muzlatilgan" },
                                { value: "ARCHIVED", label: "● Arxiv" },
                              ]}
                              value={student.status}
                              disabled={updatingStatusId === student.id}
                              onValueChange={(val) => {
                                if (val && val !== student.status) {
                                  handleStatusChange(
                                    student.id,
                                    val as StudentRow["status"]
                                  );
                                }
                              }}
                            >
                              <SelectTrigger
                                size="sm"
                                className={cn(
                                  "h-7 w-[116px] rounded-full text-[11px] font-semibold",
                                  statusMeta.badgeClass
                                )}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="ACTIVE">● Faol</SelectItem>
                                <SelectItem value="FROZEN">● Muzlatilgan</SelectItem>
                                <SelectItem value="ARCHIVED">● Arxiv</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <StatusPill
                              label={statusMeta.label}
                              tone={statusMeta.tone}
                            />
                          )}
                        </td>

                        {canManage && (
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="icon-sm"
                                className="h-7 w-7 rounded-full border-border text-muted-foreground hover:text-foreground"
                                onClick={() => setEditStudent(student)}
                                title="Tahrirlash"
                                aria-label="O'quvchini tahrirlash"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 rounded-full border-[#0B2545]/30 px-2.5 text-xs font-semibold text-[#0B2545] hover:bg-[#0B2545] hover:text-white dark:border-blue-400/35 dark:text-blue-300 dark:hover:bg-[#2563EB] dark:hover:text-white"
                                onClick={() => setEnrollStudent(student)}
                                title="Guruhga biriktirish"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Guruh</span>
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Yangi o'quvchi qo'shish modali */}
      <CreateStudentModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        branchId={data.branchId}
        branchName={data.branchName}
        groups={data.groups}
        onCreated={() => router.refresh()}
      />

      {/* Mavjud o'quvchini tahrirlash modali */}
      <EditStudentModal
        student={editStudent}
        onOpenChange={(open) => !open && setEditStudent(null)}
        onOpenEnroll={(st) => {
          setEditStudent(null);
          setEnrollStudent(st);
        }}
        onUpdated={() => router.refresh()}
      />

      {/* Mavjud o'quvchini guruhga biriktirish modali */}
      <EnrollStudentModal
        student={enrollStudent}
        onOpenChange={(open) => !open && setEnrollStudent(null)}
        groups={data.groups}
        onEnrolled={() => router.refresh()}
      />

      {/* O'quvchi profili Drawer */}
      <StudentProfileDrawer
        student={drawerStudent}
        branchId={data.branchId}
        canManage={canManage}
        onClose={() => setDrawerStudent(null)}
        onOpenEnrollModal={(st) => {
          setDrawerStudent(null);
          setEnrollStudent(st);
        }}
      />
    </div>
  );
}

interface CreateStudentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  branchName: string;
  groups: StudentGroupOption[];
  onCreated: () => void;
}

function CreateStudentModal({
  open,
  onOpenChange,
  branchId,
  branchName,
  groups,
  onCreated,
}: CreateStudentModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#0B2545] dark:text-[#60A5FA]" />
            <span>Yangi o&apos;quvchi qo&apos;shish</span>
          </DialogTitle>
          <DialogDescription>
            {branchName} filialiga yangi o&apos;quvchi qo&apos;shing va
            xohlasangiz guruhga biriktiring.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CreateStudentForm
            branchId={branchId}
            groups={groups}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreateStudentForm({
  branchId,
  groups,
  onClose,
  onCreated,
}: {
  branchId: string;
  groups: StudentGroupOption[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+998");
  const [parentPhone, setParentPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "FROZEN" | "ARCHIVED">("ACTIVE");
  const [groupId, setGroupId] = useState<string>("none");
  const [pricingMode, setPricingMode] = useState<PricingMode>("standard");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [customMonthlyPrice, setCustomMonthlyPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const groupItems = useMemo(
    () => [
      { value: "none", label: "Guruhsiz (keyin biriktirish)" },
      ...groups.map((g) => ({
        value: g.id,
        label: `${g.name} — ${g.courseName}`,
      })),
    ],
    [groups]
  );

  const selectedGroup = groups.find((g) => g.id === groupId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !phone.trim()) {
      setError("Ism-familiya va telefon raqami majburiy");
      return;
    }

    const discount = Number(discountPercent);
    if (
      groupId !== "none" &&
      pricingMode === "discount" &&
      (!Number.isFinite(discount) || discount < 0 || discount > 100)
    ) {
      setError("Chegirma 0% dan 100% gacha bo'lishi kerak");
      return;
    }

    const customPriceNum = Number(customMonthlyPrice);
    if (
      groupId !== "none" &&
      pricingMode === "custom" &&
      (!Number.isFinite(customPriceNum) || customPriceNum <= 0)
    ) {
      setError("Maxsus oylik narx 0 dan katta bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          fullName: fullName.trim(),
          phone: phone.trim(),
          parentPhone: parentPhone.trim() || null,
          birthDate: birthDate || null,
          status,
          groupId: groupId === "none" ? undefined : groupId,
          discountPercent:
            groupId !== "none" && pricingMode === "discount"
              ? Math.trunc(discount)
              : 0,
          customMonthlyPrice:
            groupId !== "none" && pricingMode === "custom"
              ? customPriceNum
              : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Xatolik yuz berdi";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("Yangi o'quvchi qo'shildi");
      onClose();
      onCreated();
    } catch {
      setError("Server bilan aloqa uzildi");
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="st-name">Ism-familiya</Label>
        <Input
          id="st-name"
          placeholder="Masalan: Jasur Alimov"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="st-phone">Telefon</Label>
          <PhoneInput
            id="st-phone"
            value={phone}
            onChange={setPhone}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="st-parent-phone">Ota-ona telefoni</Label>
          <PhoneInput
            id="st-parent-phone"
            value={parentPhone}
            onChange={setParentPhone}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="st-birth">Tug&apos;ilgan sana (ixtiyoriy)</Label>
        <Input
          id="st-birth"
          type="date"
          value={birthDate}
          onChange={(e) => setBirthDate(e.target.value)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Holat</Label>
          <Select
            items={[
              { value: "ACTIVE", label: "Faol" },
              { value: "FROZEN", label: "Muzlatilgan" },
              { value: "ARCHIVED", label: "Arxiv" },
            ]}
            value={status}
            onValueChange={(v) =>
              v && setStatus(v as "ACTIVE" | "FROZEN" | "ARCHIVED")
            }
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">Faol</SelectItem>
              <SelectItem value="FROZEN">Muzlatilgan</SelectItem>
              <SelectItem value="ARCHIVED">Arxiv</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Guruh (ixtiyoriy)</Label>
          <Select
            items={groupItems}
            value={groupId}
            onValueChange={(v) => v && setGroupId(v)}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder="Guruhni tanlang" />
            </SelectTrigger>
            <SelectContent>
              {groupItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {groupId !== "none" && selectedGroup && (
        <EnrollmentPricingPicker
          coursePrice={selectedGroup.coursePrice}
          lessonsPerMonth={selectedGroup.lessonsPerMonth}
          mode={pricingMode}
          onModeChange={setPricingMode}
          discountPercent={discountPercent}
          onDiscountChange={setDiscountPercent}
          customMonthlyPrice={
            customMonthlyPrice || String(selectedGroup.coursePrice)
          }
          onCustomMonthlyPriceChange={setCustomMonthlyPrice}
        />
      )}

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
              <span>Saqlanmoqda...</span>
            </>
          ) : (
            "Saqlash"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

function EditStudentModal({
  student,
  onOpenChange,
  onOpenEnroll,
  onUpdated,
}: {
  student: StudentRow | null;
  onOpenChange: (open: boolean) => void;
  onOpenEnroll: (student: StudentRow) => void;
  onUpdated: () => void;
}) {
  return (
    <Dialog open={Boolean(student)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-[#0B2545] dark:text-[#60A5FA]" />
            <span>O&apos;quvchini tahrirlash</span>
          </DialogTitle>
          <DialogDescription>
            {student ? `${student.fullName} ma'lumotlarini yangilang.` : ""}
          </DialogDescription>
        </DialogHeader>
        {student && (
          <EditStudentForm
            key={student.id}
            student={student}
            onClose={() => onOpenChange(false)}
            onOpenEnroll={() => onOpenEnroll(student)}
            onUpdated={onUpdated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditStudentForm({
  student,
  onClose,
  onOpenEnroll,
  onUpdated,
}: {
  student: StudentRow;
  onClose: () => void;
  onOpenEnroll: () => void;
  onUpdated: () => void;
}) {
  const [fullName, setFullName] = useState(student.fullName);
  const [phone, setPhone] = useState(student.phone);
  const [parentPhone, setParentPhone] = useState(student.parentPhone ?? "");
  const [birthDate, setBirthDate] = useState(student.birthDate ?? "");
  const [status, setStatus] = useState<StudentRow["status"]>(student.status);
  const [editingEnrollment, setEditingEnrollment] =
    useState<EditableEnrollmentTarget | null>(null);
  const [removingEnrollmentId, setRemovingEnrollmentId] = useState<
    string | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRemoveEnrollment = async (enrollmentId: string) => {
    setRemovingEnrollmentId(enrollmentId);
    try {
      const res = await fetch(`/api/enrollments/${enrollmentId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Guruhdan chiqarishda xatolik");
        return;
      }
      toast.success(data.message || "O'quvchi guruhdan chiqarildi");
      onUpdated();
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setRemovingEnrollmentId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !phone.trim()) {
      setError("Ism-familiya va telefon raqami majburiy");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          parentPhone: parentPhone.trim() || null,
          birthDate: birthDate || null,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Yangilashda xatolik";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("O'quvchi ma'lumotlari yangilandi");
      onClose();
      onUpdated();
    } catch {
      setError("Server bilan aloqa uzildi");
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="edit-st-name">Ism-familiya</Label>
        <Input
          id="edit-st-name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="edit-st-phone">Telefon</Label>
          <PhoneInput
            id="edit-st-phone"
            value={phone}
            onChange={setPhone}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-st-parent-phone">Ota-ona telefoni</Label>
          <PhoneInput
            id="edit-st-parent-phone"
            value={parentPhone}
            onChange={setParentPhone}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="edit-st-birth">Tug&apos;ilgan sana (ixtiyoriy)</Label>
          <Input
            id="edit-st-birth"
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Holat</Label>
          <Select
            items={[
              { value: "ACTIVE", label: "Faol" },
              { value: "FROZEN", label: "Muzlatilgan" },
              { value: "ARCHIVED", label: "Arxiv" },
            ]}
            value={status}
            onValueChange={(v) =>
              v && setStatus(v as StudentRow["status"])
            }
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">Faol</SelectItem>
              <SelectItem value="FROZEN">Muzlatilgan</SelectItem>
              <SelectItem value="ARCHIVED">Arxiv</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-semibold">
            A&apos;zo bo&apos;lgan guruhlari ({student.enrollments.length})
          </Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            onClick={onOpenEnroll}
          >
            <Plus className="h-3 w-3" />
            <span>Yangi guruhga biriktirish</span>
          </Button>
        </div>
        {student.enrollments.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Hozircha birorta guruhga biriktirilmagan.
          </p>
        ) : (
          <div className="space-y-1.5">
            {student.enrollments.map((enr) => (
              <div
                key={enr.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold truncate">{enr.groupName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {enr.customMonthlyPrice !== null
                      ? `Maxsus narx: ${formatMoney(enr.customMonthlyPrice)}`
                      : enr.discountPercent > 0
                        ? `Chegirma: ${enr.discountPercent}%`
                        : `Standart: ${formatMoney(enr.coursePrice)}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="h-7 w-7"
                    title="Tarifni tahrirlash"
                    onClick={() =>
                      setEditingEnrollment({
                        id: enr.id,
                        groupName: enr.groupName,
                        coursePrice: enr.coursePrice,
                        lessonsPerMonth: enr.lessonsPerMonth,
                        discountPercent: enr.discountPercent,
                        customMonthlyPrice: enr.customMonthlyPrice,
                      })
                    }
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    title="Guruhdan chiqarish"
                    disabled={removingEnrollmentId === enr.id}
                    onClick={() => handleRemoveEnrollment(enr.id)}
                  >
                    {removingEnrollmentId === enr.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <EditEnrollmentDialog
        target={editingEnrollment}
        onClose={() => setEditingEnrollment(null)}
        onSaved={onUpdated}
      />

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
              <span>Saqlanmoqda...</span>
            </>
          ) : (
            "Saqlash"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface EnrollStudentModalProps {
  student: StudentRow | null;
  onOpenChange: (open: boolean) => void;
  groups: StudentGroupOption[];
  onEnrolled: () => void;
}

function EnrollStudentModal({
  student,
  onOpenChange,
  groups,
  onEnrolled,
}: EnrollStudentModalProps) {
  return (
    <Dialog open={Boolean(student)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Guruhga biriktirish</DialogTitle>
          <DialogDescription>
            {student
              ? `${student.fullName} uchun guruh va chegirma foizini tanlang.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {student && (
          <EnrollStudentForm
            student={student}
            groups={groups}
            onClose={() => onOpenChange(false)}
            onEnrolled={onEnrolled}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EnrollStudentForm({
  student,
  groups,
  onClose,
  onEnrolled,
}: {
  student: StudentRow;
  groups: StudentGroupOption[];
  onClose: () => void;
  onEnrolled: () => void;
}) {
  const enrolledIds = new Set(student.enrollments.map((e) => e.groupId));
  const availableGroups = groups.filter((g) => !enrolledIds.has(g.id));

  const [groupId, setGroupId] = useState(availableGroups[0]?.id || "");
  const [pricingMode, setPricingMode] = useState<PricingMode>("standard");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [customMonthlyPrice, setCustomMonthlyPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const groupItems = useMemo(
    () =>
      availableGroups.map((g) => ({
        value: g.id,
        label: `${g.name} (${g.courseName} • ${g.studentsCount}/${g.roomCapacity})`,
      })),
    [availableGroups]
  );

  const selectedGroup = availableGroups.find((g) => g.id === groupId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!groupId) {
      setError("Guruh tanlanishi shart");
      return;
    }

    const discount = Number(discountPercent);
    if (
      pricingMode === "discount" &&
      (!Number.isFinite(discount) || discount < 0 || discount > 100)
    ) {
      setError("Chegirma 0% dan 100% gacha bo'lishi kerak");
      return;
    }

    const customPriceNum = Number(customMonthlyPrice);
    if (
      pricingMode === "custom" &&
      (!Number.isFinite(customPriceNum) || customPriceNum <= 0)
    ) {
      setError("Maxsus oylik narx 0 dan katta bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/students/${student.id}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          discountPercent:
            pricingMode === "discount" ? Math.trunc(discount) : 0,
          customMonthlyPrice:
            pricingMode === "custom" ? customPriceNum : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Biriktirishda xatolik";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("O'quvchi guruhga biriktirildi");
      onClose();
      onEnrolled();
    } catch {
      setError("Server bilan aloqa uzildi");
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  if (availableGroups.length === 0) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          Ushbu o&apos;quvchi filialdagi barcha faol guruhlarga allaqachon
          biriktirilgan.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Yopish
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Guruh</Label>
        <Select
          items={groupItems}
          value={groupId}
          onValueChange={(v) => v && setGroupId(v)}
        >
          <SelectTrigger className="h-9 w-full">
            <SelectValue placeholder="Guruhni tanlang" />
          </SelectTrigger>
          <SelectContent>
            {groupItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedGroup && (
        <EnrollmentPricingPicker
          coursePrice={selectedGroup.coursePrice}
          lessonsPerMonth={selectedGroup.lessonsPerMonth}
          mode={pricingMode}
          onModeChange={setPricingMode}
          discountPercent={discountPercent}
          onDiscountChange={setDiscountPercent}
          customMonthlyPrice={
            customMonthlyPrice || String(selectedGroup.coursePrice)
          }
          onCustomMonthlyPriceChange={setCustomMonthlyPrice}
        />
      )}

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
              <span>Biriktirilmoqda...</span>
            </>
          ) : (
            "Biriktirish"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
