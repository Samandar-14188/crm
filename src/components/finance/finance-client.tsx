"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Loader2,
  MinusCircle,
  Plus,
  Printer,
  Receipt,
  Send,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InitialsAvatar } from "@/components/initials-avatar";
import { SalariesView } from "@/components/salaries/salaries-view";
import { formatMoney, formatTransactionDescription } from "@/lib/format";
import { exportToExcel } from "@/lib/excel";
import { cn } from "@/lib/utils";
import type {
  FinancePagePayload,
  FinanceStudentOption,
  FinanceTransactionItem,
} from "@/lib/finance";
import type { SalariesPayload } from "@/lib/salaries";

interface FinanceClientProps {
  data: FinancePagePayload | null;
  salaries: SalariesPayload;
  tenantName: string;
  userRole: string;
}

const TX_TYPE_META: Record<
  FinanceTransactionItem["type"],
  { label: string; badgeClass: string; sign: "+" | "-" }
> = {
  INCOME: {
    label: "To'lov (Kirim)",
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
    sign: "+",
  },
  CHARGE: {
    label: "Dars yechimi",
    badgeClass:
      "bg-blue-500/15 text-blue-700 border-blue-500/30 dark:text-blue-300",
    sign: "-",
  },
  EXPENSE: {
    label: "Xarajat",
    badgeClass:
      "bg-destructive/15 text-destructive border-destructive/30",
    sign: "-",
  },
  SALARY: {
    label: "Oylik",
    badgeClass:
      "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
    sign: "-",
  },
};

const METHOD_LABELS: Record<FinanceTransactionItem["method"], string> = {
  CASH: "Naqd",
  CARD: "Karta",
  TRANSFER: "O'tkazma",
  PAYME: "Payme",
  CLICK: "Click",
};

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("uz-UZ", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function FinanceClient({
  data,
  salaries,
  tenantName,
  userRole,
}: FinanceClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "transactions" | "debtors" | "salaries"
  >(userRole === "TEACHER" ? "salaries" : "transactions");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [preselectedStudentId, setPreselectedStudentId] = useState<string>("");
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [receiptTx, setReceiptTx] = useState<FinanceTransactionItem | null>(null);
  const [sendingTelegramId, setSendingTelegramId] = useState<string | null>(null);
  const [sendingDebtReminders, setSendingDebtReminders] = useState(false);

  const canManageCash = userRole !== "TEACHER";

  const filteredTransactions = useMemo(() => {
    if (!data) return [];
    if (typeFilter === "ALL") return data.transactions;
    return data.transactions.filter((t) => t.type === typeFilter);
  }, [data, typeFilter]);

  const openPaymentModal = (studentId?: string) => {
    setPreselectedStudentId(studentId || data?.students[0]?.id || "");
    setIncomeOpen(true);
  };

  const handleSendDebtReminders = async () => {
    if (!data) return;
    setSendingDebtReminders(true);
    try {
      const res = await fetch("/api/finance/remind-debtors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId: data.branchId }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Eslatma yuborishda xatolik");
        return;
      }
      if (result.totalDebtorsWithTelegram === 0) {
        toast.info("Telegram ulangan qarzdor o'quvchilar topilmadi");
      } else {
        toast.success(
          `${result.sentStudentsCount} ta qarzdor o'quvchi/ota-onaga Telegram eslatma yuborildi`
        );
      }
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSendingDebtReminders(false);
    }
  };

  const handleExportTransactionsExcel = () => {
    if (!data || filteredTransactions.length === 0) {
      toast.warning("Eksport qilish uchun tranzaksiyalar topilmadi");
      return;
    }
    const rows = filteredTransactions.map((tx) => ({
      Sana: formatDateTime(tx.createdAt),
      Turi: TX_TYPE_META[tx.type].label,
      "O'quvchi / Izoh": tx.studentName
        ? `${tx.studentName} — ${formatTransactionDescription(tx.description)}`
        : formatTransactionDescription(tx.description),
      "To'lov usuli": tx.type === "CHARGE" ? "Balansdan" : METHOD_LABELS[tx.method],
      "Summa (so'm)":
        TX_TYPE_META[tx.type].sign === "+" ? tx.amount : -tx.amount,
      Xodim: tx.staffName || "—",
    }));
    exportToExcel(rows, "Tranzaksiyalar", `tranzaksiyalar-${data.branchName}`);
    toast.success("Tranzaksiyalar Excel fayli yuklab olindi");
  };

  const handleExportDebtorsExcel = () => {
    if (!data || data.debtors.length === 0) {
      toast.warning("Eksport qilish uchun qarzdorlar yo'q");
      return;
    }
    const rows = data.debtors.map((d) => ({
      "Ism-familiya": d.fullName,
      Telefon: d.phone,
      "Ota-ona telefoni": d.parentPhone || "—",
      Guruhlar: d.groups.join(", ") || "Guruhsiz",
      "Balans / Qarzdorlik (so'm)": d.balance,
    }));
    exportToExcel(rows, "Qarzdorlar", `qarzdorlar-${data.branchName}`);
    toast.success("Qarzdorlar Excel fayli yuklab olindi");
  };

  const handleSendTelegramReceipt = async (txId: string) => {
    setSendingTelegramId(txId);
    try {
      const res = await fetch(`/api/finance/transactions/${txId}/telegram-receipt`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Telegram chek yuborishda xatolik");
        return;
      }
      if (json.ok) {
        toast.success("Elektron chek Telegram orqali yuborildi");
      } else {
        toast.warning(json.warning || "Telegram chek yuborilmadi");
      }
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSendingTelegramId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title={canManageCash ? "Moliya va Kassa" : "Mening oyligim"}
        description={
          canManageCash
            ? "Kassa tushumlari, xarajatlar va o'quvchilar qarzdorligi nazorati"
            : "Oylik maosh hisob-kitobi va to'lovlar tarixi"
        }
        badge={
          <Badge variant="secondary">
            {data?.branchName ?? salaries.branchName}
          </Badge>
        }
        actions={
          canManageCash ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={handleExportTransactionsExcel}
                className="h-9 gap-1.5 rounded-full bg-emerald-600 px-4 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Excel</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setExpenseOpen(true)}
                className="h-9 gap-1.5 rounded-full border-destructive/40 px-4 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <MinusCircle className="h-4 w-4" />
                <span>Xarajat qo&apos;shish</span>
              </Button>
              <Button
                onClick={() => openPaymentModal()}
                className="h-9 gap-1.5 rounded-full px-4"
              >
                <Plus className="h-4 w-4" />
                <span>To&apos;lov qabul qilish</span>
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Tabs: Tranzaksiyalar | Qarzdorlar | O'qituvchi oyligi (faqat admin/owner uchun) */}
      {canManageCash && data && (
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 text-sm shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("transactions")}
            className={cn(
              "relative rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors",
              activeTab === "transactions"
                ? "text-white"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {activeTab === "transactions" && (
              <motion.span
                layoutId="finance-tab-pill"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[#0B2545] shadow-xs dark:bg-[#2563EB]"
              />
            )}
            <span className="relative z-10">Tranzaksiyalar</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("debtors")}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors",
              activeTab === "debtors"
                ? "text-white"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {activeTab === "debtors" && (
              <motion.span
                layoutId="finance-tab-pill"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[#0B2545] shadow-xs dark:bg-[#2563EB]"
              />
            )}
            <span className="relative z-10">
              Qarzdorlar ({data.debtors.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("salaries")}
            className={cn(
              "relative rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors",
              activeTab === "salaries"
                ? "text-white"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {activeTab === "salaries" && (
              <motion.span
                layoutId="finance-tab-pill"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[#0B2545] shadow-xs dark:bg-[#2563EB]"
              />
            )}
            <span className="relative z-10">O&apos;qituvchi oyligi</span>
          </button>
        </div>
      )}

      {!canManageCash || activeTab === "salaries" || !data ? (
        <SalariesView
          key={`${salaries.branchId}-${salaries.month}`}
          initialData={salaries}
          userRole={userRole}
        />
      ) : activeTab === "debtors" ? (
        /* Qarzdorlar ro'yxati — 100% kenglikda */
        <Card>
          <CardHeader className="border-b pb-3">
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                <span>Qarzdorlar ro&apos;yxati ({data.debtors.length})</span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSendDebtReminders}
                  disabled={sendingDebtReminders || data.debtors.length === 0}
                  className="h-8 gap-1.5 rounded-full border-sky-500/40 px-3.5 text-xs text-sky-700 hover:bg-sky-500/10 dark:border-sky-400/35 dark:text-sky-300 dark:hover:bg-sky-400/10"
                >
                  {sendingDebtReminders ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Qarzdorlarga Telegram eslatma</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleExportDebtorsExcel}
                  className="h-8 gap-1.5 rounded-full bg-emerald-600 px-3.5 text-xs text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Excel</span>
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {data.debtors.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={CheckCircle2}
                  title="Qarzdorlar yo'q"
                  description="Barcha o'quvchilarning balansi ijobiy holatda."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-wider text-[#0B2545]/80 dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-slate-300">
                      <th className="px-4 py-3">O&apos;quvchi</th>
                      <th className="px-4 py-3">Telefon</th>
                      <th className="px-4 py-3">Guruhlar</th>
                      <th className="px-4 py-3 text-right">Qarzdorlik</th>
                      {canManageCash && (
                        <th className="px-4 py-3 text-right">Amal</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.debtors.map((debtor) => (
                      <tr
                        key={debtor.id}
                        className="odd:bg-white even:bg-[#F8FAFC] transition-colors hover:bg-[#EEF2F8] active:scale-[0.995] dark:odd:bg-[#131C31] dark:even:bg-[#162038] dark:hover:bg-[#1B2845]"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <InitialsAvatar name={debtor.fullName} size="sm" />
                            <span className="font-semibold text-[#0B2545] dark:text-white">
                              {debtor.fullName}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs tabular-nums">
                          <div>{debtor.phone}</div>
                          {debtor.parentPhone && (
                            <div className="text-[11px] text-muted-foreground">
                              Ota-ona: {debtor.parentPhone}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {debtor.groups.length > 0
                            ? debtor.groups.join(", ")
                            : "Guruhsiz"}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-mono text-xs font-bold text-destructive tabular-nums">
                          {formatMoney(debtor.balance)}
                        </td>
                        {canManageCash && (
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <Button
                              size="sm"
                              onClick={() => openPaymentModal(debtor.id)}
                              className="h-7 rounded-full px-3 text-xs font-semibold"
                            >
                              To&apos;lov qilish
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Bugungi tushum
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Banknote className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
              {formatMoney(data.kpis.todayIncome)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Bugungi qabul qilingan to&apos;lovlar
            </p>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Shu oylik tushum
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                <CalendarDays className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {formatMoney(data.kpis.monthIncome)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Joriy kalendar oyi bo&apos;yicha
            </p>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Umumiy qarzdorlik
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-destructive tabular-nums">
              {formatMoney(data.kpis.totalDebt)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {data.kpis.debtorsCount} ta qarzdor o&apos;quvchi
            </p>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Sof qoldiq
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary dark:bg-blue-500/15 dark:text-blue-400">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <p
              className={cn(
                "mt-2 text-2xl font-bold tracking-tight tabular-nums",
                data.kpis.netBalance < 0
                  ? "text-destructive"
                  : "text-foreground"
              )}
            >
              {formatMoney(data.kpis.netBalance)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Kirim ({formatMoney(data.kpis.totalIncome)}) − Xarajat (
              {formatMoney(data.kpis.totalExpense)})
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tranzaksiyalar jadvali — 100% kenglikda */}
      <Card>
          <CardHeader className="border-b border-border pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base text-[#0B2545] dark:text-white">
                <TrendingUp className="h-4 w-4 text-[#F5B800] dark:text-[#60A5FA]" />
                <span>Tranzaksiyalar ({filteredTransactions.length})</span>
              </CardTitle>

              <div className="inline-flex flex-wrap rounded-lg border border-border bg-[#F4F7FB] p-0.5 text-xs dark:bg-[#0B1120]">
                {(
                  [
                    { id: "ALL", label: "Barchasi" },
                    { id: "INCOME", label: "To'lovlar" },
                    { id: "CHARGE", label: "Dars yechimlari" },
                    { id: "EXPENSE", label: "Xarajatlar" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id)}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-medium transition-colors",
                      typeFilter === tab.id
                        ? "bg-[#0B2545] text-white shadow-xs dark:bg-[#2563EB]"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredTransactions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Receipt}
                  title="Tranzaksiyalar topilmadi"
                  description="Tanlangan filtr bo'yicha hech qanday moliyaviy operatsiya mavjud emas."
                  actionLabel={canManageCash ? "To'lov qabul qilish" : undefined}
                  onAction={canManageCash ? () => openPaymentModal() : undefined}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-wider text-[#0B2545]/80 dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-slate-300">
                      <th className="px-4 py-3">Sana</th>
                      <th className="px-4 py-3">Turi</th>
                      <th className="px-4 py-3">O&apos;quvchi / Izoh</th>
                      <th className="px-4 py-3">Usul</th>
                      <th className="px-4 py-3 text-right">Summa</th>
                      <th className="px-4 py-3 text-right">Amallar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredTransactions.map((tx) => {
                      const meta = TX_TYPE_META[tx.type];
                      const isIncome = tx.type === "INCOME";

                      return (
                        <tr
                          key={tx.id}
                          className="odd:bg-white even:bg-[#F8FAFC] transition-colors hover:bg-[#EEF2F8] active:scale-[0.995] dark:odd:bg-[#131C31] dark:even:bg-[#162038] dark:hover:bg-[#1B2845]"
                        >
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground font-mono tabular-nums">
                            {formatDateTime(tx.createdAt)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <Badge variant="outline" className={meta.badgeClass}>
                              {isIncome ? (
                                <ArrowDownLeft className="h-3 w-3 mr-1" />
                              ) : (
                                <ArrowUpRight className="h-3 w-3 mr-1" />
                              )}
                              {meta.label}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 min-w-[200px]">
                            {tx.studentName ? (
                              <div>
                                <p className="font-medium leading-tight">
                                  {tx.studentName}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {formatTransactionDescription(tx.description)}
                                </p>
                              </div>
                            ) : (
                              <div>
                                <p className="font-medium leading-tight">
                                  {formatTransactionDescription(tx.description)}
                                </p>
                                {tx.staffName && (
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    Xodim: {tx.staffName}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {tx.type === "CHARGE" ? (
                              <span className="text-xs text-muted-foreground">
                                Balansdan
                              </span>
                            ) : (
                              <Badge variant="secondary" className="text-[11px]">
                                <CreditCard className="h-3 w-3 mr-1" />
                                {METHOD_LABELS[tx.method]}
                              </Badge>
                            )}
                          </td>
                          <td
                            className={cn(
                              "px-4 py-3 text-right whitespace-nowrap font-mono text-xs font-semibold tabular-nums",
                              isIncome
                                ? "text-emerald-600 dark:text-emerald-400"
                                : tx.type === "EXPENSE" || tx.type === "SALARY"
                                  ? "text-destructive"
                                  : "text-foreground"
                            )}
                          >
                            {meta.sign}
                            {formatMoney(tx.amount)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {isIncome ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 gap-1 rounded-md px-2 text-xs"
                                  onClick={() => setReceiptTx(tx)}
                                  title="To'lov chekini chop etish"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>Chek</span>
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 gap-1 rounded-md border-sky-500/40 px-2 text-xs text-sky-700 hover:bg-sky-500/10 dark:border-sky-400/35 dark:text-sky-300 dark:hover:bg-sky-400/10"
                                  onClick={() => handleSendTelegramReceipt(tx.id)}
                                  disabled={sendingTelegramId === tx.id}
                                  title="Ota-ona / o'quvchiga Telegram chek yuborish"
                                >
                                  {sendingTelegramId === tx.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Send className="h-3.5 w-3.5" />
                                  )}
                                  <span>Telegram</span>
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
        </>
      )}

      {canManageCash && data && (
        <>
          {/* + To'lov qabul qilish modali */}
          <PaymentModal
            open={incomeOpen}
            onOpenChange={setIncomeOpen}
            branchId={data.branchId}
            branchName={data.branchName}
            students={data.students}
            initialStudentId={preselectedStudentId}
            onSuccess={() => router.refresh()}
          />

          {/* + Xarajat qo'shish modali */}
          <ExpenseModal
            open={expenseOpen}
            onOpenChange={setExpenseOpen}
            branchId={data.branchId}
            branchName={data.branchName}
            onSuccess={() => router.refresh()}
          />

          {/* To'lov cheki (Print) modali */}
          <ReceiptModal
            transaction={receiptTx}
            tenantName={tenantName}
            branchName={data.branchName}
            onClose={() => setReceiptTx(null)}
          />
        </>
      )}
    </div>
  );
}

function ReceiptModal({
  transaction,
  tenantName,
  branchName,
  onClose,
}: {
  transaction: FinanceTransactionItem | null;
  tenantName: string;
  branchName: string;
  onClose: () => void;
}) {
  if (!transaction) return null;

  const receiptNo = transaction.id.slice(-8).toUpperCase();

  return (
    <Dialog open={Boolean(transaction)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="print-hidden">
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-4 w-4 text-[#0B2545] dark:text-[#60A5FA]" />
            <span>To&apos;lov cheki</span>
          </DialogTitle>
          <DialogDescription>
            Kvitansiyani chop etish uchun &ldquo;Chop etish&rdquo; tugmasini bosing.
          </DialogDescription>
        </DialogHeader>

        <div
          id="payment-receipt-print"
          className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-xs space-y-3 dark:bg-slate-900/50"
        >
          <div className="border-b border-dashed border-border pb-2.5 text-center space-y-0.5">
            <p className="text-sm font-bold tracking-tight text-foreground">
              {tenantName}
            </p>
            <p className="text-[11px] text-muted-foreground">{branchName}</p>
            <p className="pt-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              TO&apos;LOV KVITANSIYASI
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Chek raqami:</span>
              <span className="font-mono font-semibold text-foreground">
                #{receiptNo}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Sana:</span>
              <span className="font-mono text-foreground">
                {formatDateTime(transaction.createdAt)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">O&apos;quvchi:</span>
              <span className="font-semibold text-foreground text-right">
                {transaction.studentName || "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">To&apos;lov usuli:</span>
              <span className="font-medium text-foreground">
                {METHOD_LABELS[transaction.method]}
              </span>
            </div>
          </div>

          <div className="border-y border-dashed border-border py-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              <span>To&apos;lov summasi:</span>
              <span className="font-mono tabular-nums">
                {formatMoney(transaction.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Qoldiq balans:</span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {transaction.studentBalance !== null
                  ? formatMoney(transaction.studentBalance)
                  : "—"}
              </span>
            </div>
          </div>

          <p className="text-center text-[10px] text-muted-foreground">
            To&apos;lovingiz uchun rahmat!
          </p>
        </div>

        <DialogFooter className="print-hidden">
          <Button type="button" variant="outline" onClick={onClose}>
            Yopish
          </Button>
          <Button
            type="button"
            className="gap-1.5"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            <span>Chop etish</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentModal({
  open,
  onOpenChange,
  branchId,
  branchName,
  students,
  initialStudentId,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  branchName: string;
  students: FinanceStudentOption[];
  initialStudentId: string;
  onSuccess: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>To&apos;lov qabul qilish</DialogTitle>
          <DialogDescription>
            {branchName} — o&apos;quvchi balansiga kirim qo&apos;shish
          </DialogDescription>
        </DialogHeader>
        {open && (
          <PaymentForm
            branchId={branchId}
            students={students}
            initialStudentId={initialStudentId}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({
  branchId,
  students,
  initialStudentId,
  onClose,
  onSuccess,
}: {
  branchId: string;
  students: FinanceStudentOption[];
  initialStudentId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [studentId, setStudentId] = useState(
    initialStudentId || students[0]?.id || ""
  );
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "CARD" | "TRANSFER">("CASH");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const studentItems = useMemo(
    () =>
      students.map((s) => ({
        value: s.id,
        label: `${s.fullName} (${formatMoney(s.balance)})`,
      })),
    [students]
  );

  const selectedStudent = students.find((s) => s.id === studentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!studentId) {
      setError("O'quvchini tanlang");
      return;
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Summa 0 dan katta bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          type: "INCOME",
          studentId,
          method,
          amount: numAmount,
          description: description.trim() || "O'quvchi to'lovi",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "To'lovni saqlashda xatolik";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("To'lov muvaffaqiyatli qabul qilindi");
      onClose();
      onSuccess();
    } catch {
      setError("Server bilan aloqa uzildi");
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  if (students.length === 0) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          Ushbu filialda faol o&apos;quvchilar topilmadi.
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
        {selectedStudent && (
          <p className="text-xs text-muted-foreground">
            Joriy balans:{" "}
            <strong
              className={
                selectedStudent.balance < 0
                  ? "text-destructive"
                  : "text-emerald-600 dark:text-emerald-400"
              }
            >
              {formatMoney(selectedStudent.balance)}
            </strong>
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pay-amount">Summa (so&apos;m)</Label>
          <MoneyInput
            id="pay-amount"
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
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pay-desc">Izoh (ixtiyoriy)</Label>
        <Input
          id="pay-desc"
          placeholder="Masalan: Noyabr oyi uchun to'lov"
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
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saqlanmoqda...</span>
            </>
          ) : (
            "To'lovni tasdiqlash"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

function ExpenseModal({
  open,
  onOpenChange,
  branchId,
  branchName,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  branchName: string;
  onSuccess: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Xarajat qo&apos;shish</DialogTitle>
          <DialogDescription>
            {branchName} kassasi uchun chiqim yozish
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ExpenseForm
            branchId={branchId}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ExpenseForm({
  branchId,
  onClose,
  onSuccess,
}: {
  branchId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "CARD" | "TRANSFER">("CASH");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Summa 0 dan katta bo'lishi kerak");
      return;
    }

    if (!description.trim()) {
      setError("Xarajat sababini kiriting");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          type: "EXPENSE",
          method,
          amount: numAmount,
          description: description.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Xarajatni saqlashda xatolik";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("Xarajat muvaffaqiyatli saqlandi");
      onClose();
      onSuccess();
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
          <Label htmlFor="exp-amount">Summa (so&apos;m)</Label>
          <MoneyInput
            id="exp-amount"
            placeholder="150 000"
            value={amount}
            onChange={setAmount}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label>Usul</Label>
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
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="exp-desc">Xarajat sababi</Label>
        <Input
          id="exp-desc"
          placeholder="Masalan: Kanselyariya mollari yoki ijara"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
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
          variant="destructive"
          className="w-full sm:w-auto font-semibold"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saqlanmoqda...</span>
            </>
          ) : (
            "Xarajatni saqlash"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
