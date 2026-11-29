"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StaggerGrid, StaggerItem } from "@/components/ui/motion";
import {
  EditTenantModal,
  PLAN_LIMITS,
  ResetOwnerPasswordModal,
} from "@/components/super-admin/super-admin-modals";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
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
import type { SuperAdminTenantItem } from "@/lib/super-admin";

const PLAN_MONTHLY_PRICES: Record<string, number> = {
  START: 0,
  STANDARD: 290_000,
  PRO: 550_000,
  VIP: 1_200_000,
};

type TenantFilter = "ALL" | "ACTIVE" | "EXPIRING" | "BLOCKED";

function getDaysRemaining(iso: string | null): number | null {
  if (!iso) return null;
  const endMs = new Date(`${iso.slice(0, 10)}T23:59:59Z`).getTime();
  return Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24));
}

function isExpiringSoon(tenant: SuperAdminTenantItem): boolean {
  if (!tenant.isActive) return false;
  const days = getDaysRemaining(tenant.subscriptionEndsAt);
  return days !== null && days <= 7;
}

function formatDate(iso: string | null): string {
  if (!iso) return "Cheksiz";
  return new Intl.DateTimeFormat("uz-UZ", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

export function SuperAdminClient({
  tenants,
}: {
  tenants: SuperAdminTenantItem[];
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTenant, setEditingTenant] =
    useState<SuperAdminTenantItem | null>(null);
  const [resetPasswordTenant, setResetPasswordTenant] =
    useState<SuperAdminTenantItem | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<TenantFilter>("ALL");

  const activeCount = tenants.filter((t) => t.isActive).length;
  const blockedCount = tenants.length - activeCount;
  const expiringCount = tenants.filter(isExpiringSoon).length;
  const totalStudents = tenants.reduce((acc, t) => acc + t.studentsCount, 0);
  const estimatedMrr = tenants
    .filter((t) => t.isActive)
    .reduce(
      (acc, t) => acc + (PLAN_MONTHLY_PRICES[t.plan.toUpperCase()] ?? 0),
      0
    );

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenants.filter((t) => {
      if (filter === "ACTIVE" && !t.isActive) return false;
      if (filter === "BLOCKED" && t.isActive) return false;
      if (filter === "EXPIRING" && !isExpiringSoon(t)) return false;
      if (q) {
        const matchesName = t.name.toLowerCase().includes(q);
        const matchesSub = t.subdomain.toLowerCase().includes(q);
        if (!matchesName && !matchesSub) return false;
      }
      return true;
    });
  }, [tenants, filter, searchQuery]);

  const handleToggleActive = async (tenant: SuperAdminTenantItem) => {
    setTogglingId(tenant.id);
    try {
      const res = await fetch(`/api/super-admin/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !tenant.isActive }),
      });
      if (res.ok) {
        toast.success(
          tenant.isActive
            ? `"${tenant.name}" bloklandi`
            : `"${tenant.name}" faollashtirildi`
        );
        router.refresh();
      } else {
        toast.error("Holatni o'zgartirishda xatolik");
      }
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Super-Admin Paneli"
        description={`Jami ${tenants.length} ta o'quv markaz (${activeCount} ta faol) • ${totalStudents} ta o'quvchi`}
        badge={
          <Badge className="gap-1 bg-[#F5B800] text-[#0B2545] hover:bg-[#F5B800] dark:bg-[#2563EB]/20 dark:text-[#60A5FA]">
            <ShieldCheck className="h-3 w-3" />
            Platforma
          </Badge>
        }
        actions={
          <Button onClick={() => setCreateOpen(true)} className="h-9 gap-1.5">
            <Plus className="h-4 w-4" />
            <span>Yangi markaz ochish</span>
          </Button>
        }
      />

      {/* 4 Platform KPI Cards */}
      <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <Card className="h-full transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Jami markazlar
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                <Building2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {tenants.length}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {activeCount} faol • {blockedCount} bloklangan
            </p>
          </CardContent>
        </Card>
        </StaggerItem>

        <StaggerItem>
        <Card className="h-full transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Muddati yaqin
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-amber-600 tabular-nums dark:text-amber-400">
              {expiringCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              7 kun ichida obunasi tugaydigan
            </p>
          </CardContent>
        </Card>
        </StaggerItem>

        <StaggerItem>
        <Card className="h-full transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Jami faol o&apos;quvchilar
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {totalStudents}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Barcha markazlar bo&apos;yicha
            </p>
          </CardContent>
        </Card>
        </StaggerItem>

        <StaggerItem>
        <Card className="h-full transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Taxminiy oylik MRR
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {formatMoney(estimatedMrr)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Faol tariflar oylik yig&apos;indisi
            </p>
          </CardContent>
        </Card>
        </StaggerItem>
      </StaggerGrid>

      {/* Tenants Table */}
      <Card>
        <CardHeader className="border-b pb-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-primary" />
              <span>
                O&apos;quv markazlar ro&apos;yxati ({filteredTenants.length})
              </span>
            </CardTitle>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Markaz yoki subdomen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "ALL", label: "Barchasi", count: tenants.length },
                { id: "ACTIVE", label: "Faol", count: activeCount },
                { id: "EXPIRING", label: "Muddati yaqin", count: expiringCount },
                { id: "BLOCKED", label: "Bloklangan", count: blockedCount },
              ] as const
            ).map((btn) => {
              const active = filter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilter(btn.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "bg-[#0B2545] text-white dark:bg-[#2563EB]"
                      : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <span>{btn.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-semibold",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-background text-muted-foreground"
                    )}
                  >
                    {btn.count}
                  </span>
                </button>
              );
            })}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredTenants.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Building2}
                title="O'quv markazlar topilmadi"
                description={
                  tenants.length === 0
                    ? "Platformada hozircha bironta o'quv markaz ro'yxatdan o'tmagan."
                    : "Qidiruv yoki filtr shartlariga mos markaz topilmadi."
                }
                actionLabel={
                  tenants.length === 0 ? "Yangi markaz ochish" : undefined
                }
                onAction={
                  tenants.length === 0 ? () => setCreateOpen(true) : undefined
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-wider text-[#0B2545]/80 dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-slate-300">
                    <th className="px-4 py-3">Markaz</th>
                    <th className="px-4 py-3">Tarif</th>
                    <th className="px-4 py-3">O&apos;quvchilar / Limit</th>
                    <th className="px-4 py-3">Obuna muddati</th>
                    <th className="px-4 py-3">Holat</th>
                    <th className="px-4 py-3 text-right">Boshqaruv</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredTenants.map((t) => (
                    <tr
                      key={t.id}
                      className="odd:bg-white even:bg-[#F8FAFC] transition-colors hover:bg-[#EEF2F8] dark:odd:bg-[#131C31] dark:even:bg-[#162038] dark:hover:bg-[#1B2845]"
                    >
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-semibold">{t.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {t.subdomain} • {t.branchesCount} filial •{" "}
                            {t.usersCount} xodim
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge variant="secondary">{t.plan}</Badge>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
                          <Users className="h-3.5 w-3.5 text-muted-foreground" />
                          <strong>{t.studentsCount}</strong> / {t.maxStudents}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap font-mono text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                          {formatDate(t.subscriptionEndsAt)}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusPill
                          label={t.isActive ? "Faol" : "Bloklangan"}
                          tone={t.isActive ? "emerald" : "rose"}
                        />
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingTenant(t)}
                            className="h-7 gap-1 rounded-full px-2.5 text-xs"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Tahrirlash</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setResetPasswordTenant(t)}
                            className="h-7 gap-1 rounded-full px-2.5 text-xs"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>Parol</span>
                          </Button>
                          <Button
                            size="sm"
                            variant={t.isActive ? "destructive" : "outline"}
                            disabled={togglingId === t.id}
                            onClick={() => handleToggleActive(t)}
                            className="h-7 gap-1 rounded-full px-3 text-xs font-semibold"
                          >
                            {togglingId === t.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : t.isActive ? (
                              <Ban className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            <span>
                              {t.isActive ? "Bloklash" : "Faollashtirish"}
                            </span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <CreateTenantModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={() => router.refresh()}
      />

      <EditTenantModal
        tenant={editingTenant}
        onClose={() => setEditingTenant(null)}
        onSaved={() => router.refresh()}
      />

      <ResetOwnerPasswordModal
        tenant={resetPasswordTenant}
        onClose={() => setResetPasswordTenant(null)}
      />
    </div>
  );
}

function CreateTenantModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Yangi o&apos;quv markaz ochish</DialogTitle>
          <DialogDescription>
            1 ta forma orqali Tenant, 1-filial va direktor (OWNER) akkauntini
            birga yarating.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CreateTenantForm
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreateTenantForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [tenantName, setTenantName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [plan, setPlan] = useState("START");
  const [maxStudents, setMaxStudents] = useState("50");
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState("");
  const [branchName, setBranchName] = useState("Asosiy filial");
  const [branchAddress, setBranchAddress] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("+998");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePlanChange = (nextPlan: string | null) => {
    if (!nextPlan) return;
    setPlan(nextPlan);
    if (PLAN_LIMITS[nextPlan]) {
      setMaxStudents(String(PLAN_LIMITS[nextPlan]));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/super-admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantName: tenantName.trim(),
          subdomain: subdomain.trim(),
          plan,
          maxStudents: Number(maxStudents),
          subscriptionEndsAt: subscriptionEndsAt || null,
          branchName: branchName.trim(),
          branchAddress: branchAddress.trim() || null,
          ownerName: ownerName.trim(),
          ownerPhone: ownerPhone.trim(),
          ownerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      onClose();
      onCreated();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="tn-name">Markaz nomi</Label>
          <Input
            id="tn-name"
            placeholder="Masalan: Najot Ta'lim"
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tn-sub">Subdomain</Label>
          <Input
            id="tn-sub"
            placeholder="najot-talim"
            value={subdomain}
            onChange={(e) => setSubdomain(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label>Tarif</Label>
          <Select value={plan} onValueChange={handlePlanChange}>
            <SelectTrigger className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="START">START</SelectItem>
              <SelectItem value="STANDARD">STANDARD</SelectItem>
              <SelectItem value="PRO">PRO</SelectItem>
              <SelectItem value="VIP">VIP</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="tn-max">Max o&apos;quvchilar</Label>
          <Input
            id="tn-max"
            type="number"
            min={1}
            value={maxStudents}
            onChange={(e) => setMaxStudents(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tn-end">Obuna muddati</Label>
          <Input
            id="tn-end"
            type="date"
            value={subscriptionEndsAt}
            onChange={(e) => setSubscriptionEndsAt(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 border-t border-border pt-2.5">
        <div className="space-y-1">
          <Label htmlFor="tn-br">1-filial nomi</Label>
          <Input
            id="tn-br"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tn-addr">Filial manzili</Label>
          <Input
            id="tn-addr"
            placeholder="Toshkent..."
            value={branchAddress}
            onChange={(e) => setBranchAddress(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2.5 border-t border-border pt-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Direktor (OWNER) akkaunti
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="tn-own-name">Ism-familiya</Label>
            <Input
              id="tn-own-name"
              placeholder="Temurbek Adhamov"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tn-own-phone">Telefon</Label>
            <Input
              id="tn-own-phone"
              placeholder="+998901234567"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tn-own-pass">Parol (min 6)</Label>
            <Input
              id="tn-own-pass"
              type="password"
              placeholder="••••••"
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              required
            />
          </div>
        </div>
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
          <span>Markazni yaratish</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
