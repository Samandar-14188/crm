"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Banknote,
  CalendarDays,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Send,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { MoneyInput } from "@/components/ui/money-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { InitialsAvatar } from "@/components/initials-avatar";
import {
  EditEnrollmentDialog,
  type EditableEnrollmentTarget,
} from "@/components/students/enrollment-pricing-picker";
import {
  formatDateTimeTashkent,
  formatMoney,
  formatTransactionDescription,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StudentRow } from "@/lib/students";

interface StudentProfileDetail {
  id: string;
  branchId: string;
  fullName: string;
  phone: string;
  parentPhone: string | null;
  birthDate: string | null;
  hasTelegram: boolean;
  balance: number;
  status: "ACTIVE" | "FROZEN" | "ARCHIVED";
  enrollments: {
    id: string;
    discountPercent: number;
    customMonthlyPrice: number | null;
    groupId: string;
    groupName: string;
    courseName: string;
    coursePrice: number;
    lessonsPerMonth: number;
    teacherName: string;
    time: string;
  }[];
  attendances: {
    id: string;
    date: string;
    status: "PRESENT" | "ABSENT" | "EXCUSED";
    groupName: string;
  }[];
  transactions: {
    id: string;
    type: "INCOME" | "CHARGE" | "EXPENSE" | "SALARY";
    method: "CASH" | "CARD" | "TRANSFER" | "PAYME" | "CLICK";
    amount: number;
    description: string | null;
    createdAt: string;
  }[];
}

const STATUS_LABELS: Record<StudentRow["status"], string> = {
  ACTIVE: "Faol",
  FROZEN: "Muzlatilgan",
  ARCHIVED: "Arxiv",
};

const ATTENDANCE_LABELS: Record<
  "PRESENT" | "ABSENT" | "EXCUSED",
  { label: string; className: string }
> = {
  PRESENT: {
    label: "Keldi",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  ABSENT: {
    label: "Kelmadi",
    className: "bg-destructive/15 text-destructive",
  },
  EXCUSED: {
    label: "Sababli",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
};

const METHOD_LABELS: Record<string, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  TRANSFER: "O'tkazma",
  PAYME: "Payme",
  CLICK: "Click",
};

interface StudentProfileDrawerProps {
  student: StudentRow | null;
  branchId: string;
  canManage: boolean;
  onClose: () => void;
  onOpenEnrollModal?: (student: StudentRow) => void;
}

export function StudentProfileDrawer({
  student,
  branchId,
  canManage,
  onClose,
  onOpenEnrollModal,
}: StudentProfileDrawerProps) {
  const router = useRouter();
  const [detail, setDetail] = useState<StudentProfileDetail | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [payOpen, setPayOpen] = useState(false);
  const [editingEnrollment, setEditingEnrollment] =
    useState<EditableEnrollmentTarget | null>(null);
  const [removingEnrollmentId, setRemovingEnrollmentId] = useState<
    string | null
  >(null);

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
      setRefreshTick((t) => t + 1);
      router.refresh();
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setRemovingEnrollmentId(null);
    }
  };

  const studentId = student?.id ?? null;

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    fetch(`/api/students/${studentId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!cancelled && d?.student) {
          setDetail(d.student);
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("O'quvchi ma'lumotlarini yuklashda xatolik");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, refreshTick]);

  const currentDetail =
    student && detail?.id === student.id ? detail : null;
  const loading = Boolean(student && !currentDetail);

  const activeData = currentDetail ?? (student ? {
    id: student.id,
    branchId,
    fullName: student.fullName,
    phone: student.phone,
    parentPhone: student.parentPhone,
    birthDate: student.birthDate,
    hasTelegram: student.hasTelegram,
    balance: student.balance,
    status: student.status,
    enrollments: [],
    attendances: [],
    transactions: [],
  } : null);

  return (
    <>
      <Sheet open={Boolean(student)} onOpenChange={(o) => !o && onClose()}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-md overflow-y-auto p-0"
        >
          {activeData && (
            <div className="flex flex-col h-full">
              <SheetHeader className="border-b border-border bg-muted/30 p-5">
                <div className="flex items-start gap-3 pr-6">
                  <InitialsAvatar name={activeData.fullName} size="md" />
                  <div className="min-w-0 flex-1">
                    <SheetTitle className="text-lg font-bold text-[#0B2545] dark:text-white truncate">
                      {activeData.fullName}
                    </SheetTitle>
                    <SheetDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant="outline">
                        {STATUS_LABELS[activeData.status]}
                      </Badge>
                      {activeData.hasTelegram && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <Send className="h-3 w-3" />
                          TG ulangan
                        </span>
                      )}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 space-y-5 p-5">
                {/* Balance & Quick Pay */}
                <div className="rounded-xl border border-border bg-card p-4 shadow-2xs">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Joriy balans
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 text-xl font-bold tabular-nums",
                          activeData.balance < 0
                            ? "text-destructive"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      >
                        {formatMoney(activeData.balance)}
                      </p>
                    </div>
                    {canManage && (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setPayOpen(true)}
                      >
                        <Banknote className="h-4 w-4" />
                        <span>To&apos;lov qabul qilish</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Contact Info */}
                <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      Telefon
                    </span>
                    <span className="font-mono text-xs font-medium tabular-nums">
                      {activeData.phone}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Ota-ona telefoni
                    </span>
                    <span className="font-mono text-xs font-medium tabular-nums">
                      {activeData.parentPhone || "Kiritilmagan"}
                    </span>
                  </div>
                  {activeData.birthDate && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" />
                        Tug&apos;ilgan sana
                      </span>
                      <span className="text-xs font-medium tabular-nums">
                        {activeData.birthDate}
                      </span>
                    </div>
                  )}
                </div>

                {loading ? (
                  <div className="flex items-center justify-center py-8 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    <span className="text-xs">Tarix yuklanmoqda...</span>
                  </div>
                ) : (
                  <>
                    {/* Groups */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <GraduationCap className="h-3.5 w-3.5" />
                          Guruhlari ({currentDetail?.enrollments.length ?? 0})
                        </h4>
                        {canManage && onOpenEnrollModal && student && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-xs"
                            onClick={() => onOpenEnrollModal(student)}
                          >
                            <Plus className="h-3 w-3" />
                            <span>Guruhga biriktirish</span>
                          </Button>
                        )}
                      </div>
                      {!currentDetail?.enrollments.length ? (
                        <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                          Hozircha faol guruhga biriktirilmagan.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {currentDetail.enrollments.map((enr) => (
                            <div
                              key={enr.id}
                              className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card p-3 text-xs"
                            >
                              <div className="min-w-0 space-y-1">
                                <p className="font-semibold text-foreground">
                                  {enr.groupName}
                                </p>
                                <p className="text-muted-foreground">
                                  {enr.courseName} • {enr.teacherName}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                                    <Clock className="h-3 w-3" />
                                    {enr.time}
                                  </span>
                                  {enr.customMonthlyPrice !== null &&
                                  enr.customMonthlyPrice > 0 ? (
                                    <Badge
                                      variant="outline"
                                      className="border-amber-500/40 bg-amber-500/15 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                                    >
                                      Maxsus: {formatMoney(enr.customMonthlyPrice)}
                                    </Badge>
                                  ) : enr.discountPercent > 0 ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      -{enr.discountPercent}%
                                    </Badge>
                                  ) : null}
                                </div>
                              </div>
                              {canManage && (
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
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Recent Attendance */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Oxirgi davomat tarixi
                      </h4>
                      {!currentDetail?.attendances.length ? (
                        <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                          Davomat yozuvlari topilmadi.
                        </p>
                      ) : (
                        <div className="divide-y divide-border rounded-lg border border-border bg-card">
                          {currentDetail.attendances.map((att) => {
                            const meta = ATTENDANCE_LABELS[att.status];
                            return (
                              <div
                                key={att.id}
                                className="flex items-center justify-between px-3 py-2 text-xs"
                              >
                                <div>
                                  <span className="font-medium tabular-nums">
                                    {att.date}
                                  </span>
                                  <span className="ml-2 text-muted-foreground">
                                    {att.groupName}
                                  </span>
                                </div>
                                <span
                                  className={cn(
                                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                    meta.className
                                  )}
                                >
                                  {meta.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Recent Transactions */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Wallet className="h-3.5 w-3.5" />
                        Oxirgi to&apos;lovlar va yechimlar
                      </h4>
                      {!currentDetail?.transactions.length ? (
                        <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                          Tranzaksiyalar tarixi bo&apos;sh.
                        </p>
                      ) : (
                        <div className="divide-y divide-border rounded-lg border border-border bg-card">
                          {currentDetail.transactions.map((tx) => {
                            const isIncome = tx.type === "INCOME";
                            return (
                              <div
                                key={tx.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium">
                                    {isIncome
                                      ? `To'lov (${METHOD_LABELS[tx.method] ?? tx.method})`
                                      : formatTransactionDescription(
                                          tx.description
                                        )}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground tabular-nums">
                                    {formatDateTimeTashkent(tx.createdAt)}
                                  </p>
                                </div>
                                <span
                                  className={cn(
                                    "shrink-0 font-semibold tabular-nums",
                                    isIncome
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-destructive"
                                  )}
                                >
                                  {isIncome ? "+" : "-"}
                                  {formatMoney(tx.amount)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Quick Payment Modal */}
      {activeData && (
        <QuickPaymentDialog
          open={payOpen}
          onClose={() => setPayOpen(false)}
          studentId={activeData.id}
          studentName={activeData.fullName}
          branchId={activeData.branchId || branchId}
          onSuccess={() => {
            setPayOpen(false);
            setRefreshTick((t) => t + 1);
            router.refresh();
          }}
        />
      )}

      <EditEnrollmentDialog
        target={editingEnrollment}
        onClose={() => setEditingEnrollment(null)}
        onSaved={() => {
          setRefreshTick((t) => t + 1);
          router.refresh();
        }}
      />
    </>
  );
}

function QuickPaymentDialog({
  open,
  onClose,
  studentId,
  studentName,
  branchId,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  branchId: string;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "CARD" | "TRANSFER">("CASH");
  const [description, setDescription] = useState("Oylik to'lov");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error("To'lov summasi 0 dan katta bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          studentId,
          type: "INCOME",
          amount: numeric,
          method,
          description: description.trim() || "Oylik to'lov",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "To'lovni saqlashda xatolik");
        return;
      }
      toast.success("To'lov muvaffaqiyatli qabul qilindi");
      setAmount("");
      onSuccess();
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>To&apos;lov qabul qilish</DialogTitle>
          <DialogDescription>{studentName}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="qp-amount">Summa (so&apos;m)</Label>
            <MoneyInput
              id="qp-amount"
              placeholder="500 000"
              value={amount}
              onChange={setAmount}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>To&apos;lov usuli</Label>
            <Select
              items={[
                { value: "CASH", label: "Naqd" },
                { value: "CARD", label: "Karta" },
                { value: "TRANSFER", label: "O'tkazma" },
              ]}
              value={method}
              onValueChange={(v) =>
                v && setMethod(v as "CASH" | "CARD" | "TRANSFER")
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">Naqd</SelectItem>
                <SelectItem value="CARD">Karta</SelectItem>
                <SelectItem value="TRANSFER">O&apos;tkazma</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qp-desc">Izoh</Label>
            <Input
              id="qp-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              Bekor qilish
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Saqlanmoqda...
                </>
              ) : (
                "Saqlash"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
