"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, Calendar, Loader2, Users } from "lucide-react";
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
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SalariesPayload, TeacherSalaryRow } from "@/lib/salaries";

interface SalariesViewProps {
  initialData: SalariesPayload;
  userRole: string;
}

export function SalariesView({ initialData, userRole }: SalariesViewProps) {
  const router = useRouter();
  const [data, setData] = useState<SalariesPayload>(initialData);
  const [month, setMonth] = useState(initialData.month);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [payTeacher, setPayTeacher] = useState<TeacherSalaryRow | null>(null);

  const canPay = userRole === "OWNER" || userRole === "ADMIN";

  const reloadMonth = async (nextMonth: string) => {
    setLoadingMonth(true);
    try {
      const res = await fetch(
        `/api/salaries?branchId=${encodeURIComponent(data.branchId)}&month=${encodeURIComponent(nextMonth)}`
      );
      if (res.ok) {
        const next = await res.json();
        setData(next);
        setMonth(next.month);
      }
    } finally {
      setLoadingMonth(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="border-b border-border pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base text-[#0B2545] dark:text-white">
                <Users className="h-4 w-4 text-[#F5B800] dark:text-[#60A5FA]" />
                <span>O&apos;qituvchilar oyligi ({data.rows.length})</span>
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Davomatda &ldquo;Keldi / Kelmadi&rdquo; bo&apos;yicha yechilgan
                darslar summasidan foiz ulushi + fiks oylik asosida hisoblanadi.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <Input
                type="month"
                value={month}
                disabled={loadingMonth}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) {
                    setMonth(val);
                    reloadMonth(val);
                  }
                }}
                className="h-9 w-[165px]"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loadingMonth ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Hisoblanmoqda...</span>
            </div>
          ) : data.rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="O'qituvchilar topilmadi"
                description="Ushbu filialda oylik hisoblash uchun faol o'qituvchilar mavjud emas."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-wider text-[#0B2545]/80 dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-slate-300">
                    <th className="px-4 py-3">O&apos;qituvchi</th>
                    <th className="px-4 py-3 text-center">Guruhlar</th>
                    <th className="px-4 py-3 text-right">Darslar tushumi</th>
                    <th className="px-4 py-3 text-right">Ulush % + Fiks</th>
                    <th className="px-4 py-3 text-right">Jami oylik</th>
                    <th className="px-4 py-3 text-right">To&apos;langan</th>
                    <th className="px-4 py-3 text-right">Qoldiq qarz</th>
                    {canPay && <th className="px-4 py-3 text-right">Amal</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.rows.map((row) => (
                    <tr
                      key={row.teacherId}
                      className="odd:bg-white even:bg-[#F8FAFC] transition-colors hover:bg-[#EEF2F8] dark:odd:bg-[#131C31] dark:even:bg-[#162038] dark:hover:bg-[#1B2845]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <InitialsAvatar name={row.fullName} size="sm" />
                          <div>
                            <p className="font-medium">{row.fullName}</p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {row.phone}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <Badge variant="secondary">
                          {row.groupsCount} ta ({row.attendedLessonsCount} dars)
                        </Badge>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap font-mono text-xs tabular-nums">
                        {formatMoney(row.lessonsRevenue)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap text-xs tabular-nums">
                        <span className="font-medium">{row.salaryPercent}%</span>{" "}
                        <span className="text-muted-foreground">
                          ({formatMoney(row.percentEarned)})
                        </span>
                        {row.fixedSalary > 0 && (
                          <div className="text-[11px] text-muted-foreground">
                            + {formatMoney(row.fixedSalary)} fiks
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap font-mono text-xs font-semibold tabular-nums">
                        {formatMoney(row.totalSalary)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap font-mono text-xs text-emerald-600 tabular-nums dark:text-emerald-400">
                        {formatMoney(row.paidAmount)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={cn(
                            "font-mono text-xs font-bold tabular-nums",
                            row.remainingDebt > 0
                              ? "text-destructive"
                              : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {formatMoney(row.remainingDebt)}
                        </span>
                      </td>

                      {canPay && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <Button
                            size="sm"
                            onClick={() => setPayTeacher(row)}
                            className="h-7 gap-1 rounded-full px-3 text-xs font-semibold"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            <span>To&apos;lov qilish</span>
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-muted/30 font-semibold text-xs">
                    <td className="px-4 py-3" colSpan={2}>
                      Jami ({data.month})
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatMoney(data.totals.lessonsRevenue)}
                    </td>
                    <td className="px-4 py-3" />
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatMoney(data.totals.totalSalary)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatMoney(data.totals.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-destructive tabular-nums">
                      {formatMoney(data.totals.remainingDebt)}
                    </td>
                    {canPay && <td />}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <PaySalaryModal
        teacher={payTeacher}
        branchId={data.branchId}
        month={month}
        onOpenChange={(open) => !open && setPayTeacher(null)}
        onPaid={() => {
          reloadMonth(month);
          router.refresh();
        }}
      />
    </div>
  );
}

function PaySalaryModal({
  teacher,
  branchId,
  month,
  onOpenChange,
  onPaid,
}: {
  teacher: TeacherSalaryRow | null;
  branchId: string;
  month: string;
  onOpenChange: (open: boolean) => void;
  onPaid: () => void;
}) {
  return (
    <Dialog open={Boolean(teacher)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Oylik to&apos;lash</DialogTitle>
          <DialogDescription>
            {teacher
              ? `${teacher.fullName} • ${month} oyi uchun (Qoldiq: ${formatMoney(teacher.remainingDebt)})`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {teacher && (
          <PaySalaryForm
            teacher={teacher}
            branchId={branchId}
            month={month}
            onClose={() => onOpenChange(false)}
            onPaid={onPaid}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaySalaryForm({
  teacher,
  branchId,
  month,
  onClose,
  onPaid,
}: {
  teacher: TeacherSalaryRow;
  branchId: string;
  month: string;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [amount, setAmount] = useState(
    teacher.remainingDebt > 0 ? String(teacher.remainingDebt) : ""
  );
  const [method, setMethod] = useState<"CASH" | "CARD" | "TRANSFER">("CASH");
  const [description, setDescription] = useState(`${month} oyi uchun oylik`);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Summa 0 dan katta bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/salaries/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          teacherId: teacher.teacherId,
          month,
          amount: num,
          method,
          description: description.trim() || `${month} oyi uchun oylik`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Xatolik yuz berdi";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("Oylik to'lovi muvaffaqiyatli amalga oshirildi");
      onClose();
      onPaid();
    } catch {
      setError("Server bilan aloqa uzildi");
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sal-amt">Summa (so&apos;m)</Label>
          <Input
            id="sal-amt"
            type="number"
            min={1}
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>To&apos;lov usuli</Label>
          <Select
            items={[
              { value: "CASH", label: "Naqd (CASH)" },
              { value: "CARD", label: "Karta (CARD)" },
              { value: "TRANSFER", label: "O'tkazma (TRANSFER)" },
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
              <SelectItem value="CASH">Naqd (CASH)</SelectItem>
              <SelectItem value="CARD">Karta (CARD)</SelectItem>
              <SelectItem value="TRANSFER">O&apos;tkazma (TRANSFER)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="sal-desc">Izoh</Label>
        <Input
          id="sal-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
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
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>To&apos;lovni tasdiqlash</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
