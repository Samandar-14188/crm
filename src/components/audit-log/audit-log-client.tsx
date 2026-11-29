"use client";

import { useMemo, useState } from "react";
import { Activity, Filter, Loader2, Search, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusPill, type StatusTone } from "@/components/ui/status-pill";
import { formatDateTimeTashkent } from "@/lib/format";
import type { AuditLogsPagePayload } from "@/lib/audit";

const ACTION_META: Record<string, { label: string; tone: StatusTone }> = {
  ATTENDANCE_SAVE: { label: "Davomat saqlandi", tone: "blue" },
  PAYMENT_INCOME: { label: "To'lov qabul qilindi", tone: "emerald" },
  PAYMENT_CREATE: { label: "To'lov qabul qilindi", tone: "emerald" },
  EXPENSE_CREATE: { label: "Xarajat kiritildi", tone: "rose" },
  SALARY_PAY: { label: "Oylik to'landi", tone: "amber" },
  STUDENT_CREATE: { label: "O'quvchi qo'shildi", tone: "blue" },
  STUDENT_UPDATE: { label: "O'quvchi tahrirlandi", tone: "slate" },
  STUDENT_STATUS_CHANGE: { label: "O'quvchi holati o'zgardi", tone: "amber" },
  GROUP_CREATE: { label: "Guruh yaratildi", tone: "blue" },
};

export function AuditLogClient({
  initialData,
}: {
  initialData: AuditLogsPagePayload;
}) {
  const [data, setData] = useState<AuditLogsPagePayload>(initialData);
  const [userId, setUserId] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const staffItems = useMemo(
    () => [
      { value: "ALL", label: "Barcha xodimlar" },
      ...data.staff.map((s) => ({
        value: s.id,
        label: `${s.fullName} (${s.role})`,
      })),
    ],
    [data.staff]
  );

  const fetchFiltered = async (
    nextUserId: string,
    nextFrom: string,
    nextTo: string
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextUserId && nextUserId !== "ALL") params.set("userId", nextUserId);
      if (nextFrom) params.set("dateFrom", nextFrom);
      if (nextTo) params.set("dateTo", nextTo);

      const res = await fetch(`/api/audit-log?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Ma'lumotlarni yuklashda xatolik");
        return;
      }
      setData(json);
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setUserId("ALL");
    setDateFrom("");
    setDateTo("");
    setSearch("");
    fetchFiltered("ALL", "", "");
  };

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.logs;
    return data.logs.filter(
      (l) =>
        l.userName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.details?.toLowerCase().includes(q) ?? false) ||
        (l.branchName?.toLowerCase().includes(q) ?? false)
    );
  }, [data.logs, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nazorat jurnali"
        description="Tizimdagi barcha muhim moliyaviy va boshqaruv harakatlari (faqat OWNER uchun)"
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
            <div className="space-y-1.5">
              <Label>Xodim</Label>
              <Select
                items={staffItems}
                value={userId}
                onValueChange={(v) => {
                  if (!v) return;
                  setUserId(v);
                  fetchFiltered(v, dateFrom, dateTo);
                }}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {staffItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-from">Boshlanish sanasi</Label>
              <Input
                id="audit-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  const val = e.target.value;
                  setDateFrom(val);
                  fetchFiltered(userId, val, dateTo);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-to">Tugash sanasi</Label>
              <Input
                id="audit-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  const val = e.target.value;
                  setDateTo(val);
                  fetchFiltered(userId, dateFrom, val);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-search">Qidirish</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="audit-search"
                  placeholder="Tafsilot, amal..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-full gap-1.5"
                onClick={handleReset}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <X className="h-4 w-4" />
                )}
                <span>Tozalash</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Audit Log Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4 text-[#0B2545] dark:text-[#60A5FA]" />
            <span>Harakatlar tarixi ({filteredLogs.length})</span>
          </CardTitle>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            Oxirgi 250 ta yozuv
          </span>
        </CardHeader>
        <CardContent className="p-0">
          {filteredLogs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ShieldAlert}
                title="Harakatlar topilmadi"
                description="Tanlangan filtrlar bo'yicha nazorat yozuvlari mavjud emas."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3 whitespace-nowrap">Vaqt</th>
                    <th className="px-4 py-3 whitespace-nowrap">Xodim</th>
                    <th className="px-4 py-3 whitespace-nowrap">Filial</th>
                    <th className="px-4 py-3 whitespace-nowrap">Amal</th>
                    <th className="px-4 py-3">Tafsilot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredLogs.map((log) => {
                    const meta = ACTION_META[log.action] ?? {
                      label: log.action,
                      tone: "slate" as StatusTone,
                    };
                    return (
                      <tr
                        key={log.id}
                        className="transition-colors hover:bg-muted/30"
                      >
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
                          {formatDateTimeTashkent(log.createdAt)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">
                              {log.userName}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {log.userRole}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                          {log.branchName || "Barcha filiallar"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusPill label={meta.label} tone={meta.tone} />
                        </td>
                        <td className="px-4 py-3 text-xs text-foreground/90 max-w-md">
                          {log.details || "—"}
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
    </div>
  );
}
