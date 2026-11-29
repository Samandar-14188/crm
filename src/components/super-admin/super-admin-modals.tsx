"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalendarPlus, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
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
import type { SuperAdminTenantItem } from "@/lib/super-admin";

export const PLAN_LIMITS: Record<string, number> = {
  START: 50,
  STANDARD: 200,
  PRO: 500,
  VIP: 9999,
};

function addDaysToDateStr(baseDateStr: string, days: number): string {
  const todayStr = new Date().toISOString().slice(0, 10);
  const startStr =
    baseDateStr && baseDateStr >= todayStr ? baseDateStr : todayStr;
  const [y, m, d] = startStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/* ---------------- Edit Tenant Modal ---------------- */
export function EditTenantModal({
  tenant,
  onClose,
  onSaved,
}: {
  tenant: SuperAdminTenantItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={Boolean(tenant)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Markaz tarifi va obunasini tahrirlash</DialogTitle>
          <DialogDescription>
            {tenant ? `${tenant.name} (${tenant.subdomain})` : ""}
          </DialogDescription>
        </DialogHeader>
        {tenant && (
          <EditTenantForm
            key={tenant.id}
            tenant={tenant}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditTenantForm({
  tenant,
  onClose,
  onSaved,
}: {
  tenant: SuperAdminTenantItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [plan, setPlan] = useState(tenant.plan.toUpperCase());
  const [maxStudents, setMaxStudents] = useState(String(tenant.maxStudents));
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState(
    tenant.subscriptionEndsAt ? tenant.subscriptionEndsAt.slice(0, 10) : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePlanChange = (nextPlan: string | null) => {
    if (!nextPlan) return;
    setPlan(nextPlan);
    if (PLAN_LIMITS[nextPlan]) {
      setMaxStudents(String(PLAN_LIMITS[nextPlan]));
    }
  };

  const handleExtendDays = (days: number) => {
    setSubscriptionEndsAt((prev) => addDaysToDateStr(prev, days));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/super-admin/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          maxStudents: Number(maxStudents),
          subscriptionEndsAt: subscriptionEndsAt || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      toast.success(`"${tenant.name}" tarifi va obunasi yangilandi`);
      onClose();
      onSaved();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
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

        <div className="space-y-1.5">
          <Label htmlFor="edit-max-students">Max o&apos;quvchilar</Label>
          <Input
            id="edit-max-students"
            type="number"
            min={1}
            value={maxStudents}
            onChange={(e) => setMaxStudents(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="edit-sub-end">Obuna tugash sanasi</Label>
        <Input
          id="edit-sub-end"
          type="date"
          value={subscriptionEndsAt}
          onChange={(e) => setSubscriptionEndsAt(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleExtendDays(30)}
            className="h-8 gap-1.5 text-xs"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>+1 oy (+30 kun)</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleExtendDays(365)}
            className="h-8 gap-1.5 text-xs"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>+1 yil (+365 kun)</span>
          </Button>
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
          onClick={onClose}
          disabled={submitting}
        >
          Bekor qilish
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Saqlash</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ---------------- Reset Owner Password Modal ---------------- */
export function ResetOwnerPasswordModal({
  tenant,
  onClose,
}: {
  tenant: SuperAdminTenantItem | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(tenant)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            <span>Direktor (OWNER) parolini tiklash</span>
          </DialogTitle>
          <DialogDescription>
            {tenant ? `${tenant.name} markazi direktori uchun yangi parol belgilang.` : ""}
          </DialogDescription>
        </DialogHeader>
        {tenant && (
          <ResetOwnerPasswordForm
            key={tenant.id}
            tenant={tenant}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResetOwnerPasswordForm({
  tenant,
  onClose,
}: {
  tenant: SuperAdminTenantItem;
  onClose: () => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError("Parol kamida 6 ta belgidan iborat bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/super-admin/tenants/${tenant.id}/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Parolni tiklashda xatolik");
        return;
      }
      toast.success(
        `${tenant.owner?.fullName ?? "Direktor"} paroli muvaffaqiyatli yangilandi`
      );
      onClose();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm space-y-1">
        <p className="font-semibold">
          {tenant.owner?.fullName ?? "OWNER topilmadi"}
        </p>
        <p className="text-xs text-muted-foreground font-mono">
          {tenant.owner?.phone ?? "Telefon kiritilmagan"}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reset-owner-pass">Yangi parol (kamida 6 belgi)</Label>
        <div className="relative">
          <Input
            id="reset-owner-pass"
            type={showPassword ? "text" : "password"}
            minLength={6}
            placeholder="••••••"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="pr-10"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={showPassword ? "Yashirish" : "Ko'rsatish"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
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
          onClick={onClose}
          disabled={submitting}
        >
          Bekor qilish
        </Button>
        <Button type="submit" disabled={submitting || !tenant.owner}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Parolni saqlash</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
