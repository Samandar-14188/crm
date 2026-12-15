"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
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
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export type PricingMode = "standard" | "discount" | "custom";

interface EnrollmentPricingPickerProps {
  coursePrice: number;
  lessonsPerMonth: number;
  mode: PricingMode;
  onModeChange: (mode: PricingMode) => void;
  discountPercent: string;
  onDiscountChange: (val: string) => void;
  customMonthlyPrice: string;
  onCustomMonthlyPriceChange: (val: string) => void;
}

export function computeEffectiveMonthlyPrice(
  coursePrice: number,
  mode: PricingMode,
  discountPercent: string,
  customMonthlyPrice: string
): number {
  if (mode === "custom") {
    const val = Number(customMonthlyPrice);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }
  if (mode === "discount") {
    const d = Math.min(100, Math.max(0, Math.trunc(Number(discountPercent) || 0)));
    return Math.round((coursePrice * (100 - d)) / 100);
  }
  return coursePrice;
}

export function EnrollmentPricingPicker({
  coursePrice,
  lessonsPerMonth,
  mode,
  onModeChange,
  discountPercent,
  onDiscountChange,
  customMonthlyPrice,
  onCustomMonthlyPriceChange,
}: EnrollmentPricingPickerProps) {
  const effectiveMonthly = computeEffectiveMonthlyPrice(
    coursePrice,
    mode,
    discountPercent,
    customMonthlyPrice
  );
  const perLesson = effectiveMonthly / Math.max(1, lessonsPerMonth);

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3">
      <Label className="text-xs font-semibold">To&apos;lov tarifi</Label>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {(
          [
            { id: "standard", label: "Standart kurs narxi" },
            { id: "discount", label: "Foizda chegirma (%)" },
            { id: "custom", label: "Maxsus oylik narx (so'm)" },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onModeChange(opt.id)}
            className={cn(
              "rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors",
              mode === opt.id
                ? "border-[#0B2545] bg-[#0B2545] text-white dark:border-[#2563EB] dark:bg-[#2563EB]"
                : "border-border bg-card text-foreground hover:bg-muted"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {mode === "discount" && (
        <div className="space-y-1">
          <Label htmlFor="enr-discount" className="text-xs">
            Chegirma foizi (0–100%)
          </Label>
          <Input
            id="enr-discount"
            type="number"
            min={0}
            max={100}
            value={discountPercent}
            onChange={(e) => onDiscountChange(e.target.value)}
            className="h-9"
          />
        </div>
      )}

      {mode === "custom" && (
        <div className="space-y-1">
          <Label htmlFor="enr-custom-price" className="text-xs">
            Maxsus oylik narx (so&apos;m)
          </Label>
          <MoneyInput
            id="enr-custom-price"
            placeholder="400 000"
            value={customMonthlyPrice}
            onChange={onCustomMonthlyPriceChange}
            className="h-9"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-xs">
        <span className="text-muted-foreground">
          Oylik: <strong className="text-foreground tabular-nums">{formatMoney(effectiveMonthly)}</strong>
        </span>
        <span className="text-muted-foreground">
          1 ta dars:{" "}
          <strong className="text-[#0B2545] dark:text-[#60A5FA] tabular-nums">
            {formatMoney(perLesson)}
          </strong>
        </span>
      </div>
    </div>
  );
}

export interface EditableEnrollmentTarget {
  id: string;
  groupName: string;
  coursePrice: number;
  lessonsPerMonth: number;
  discountPercent: number;
  customMonthlyPrice: number | null;
}

export function EditEnrollmentDialog({
  target,
  onClose,
  onSaved,
}: {
  target: EditableEnrollmentTarget | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={Boolean(target)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Guruh tarifini tahrirlash</DialogTitle>
          <DialogDescription>
            {target ? `${target.groupName} guruhi uchun to'lov shartini tanlang.` : ""}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <EditEnrollmentForm
            key={target.id}
            target={target}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditEnrollmentForm({
  target,
  onClose,
  onSaved,
}: {
  target: EditableEnrollmentTarget;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initialMode: PricingMode =
    target.customMonthlyPrice !== null
      ? "custom"
      : target.discountPercent > 0
        ? "discount"
        : "standard";

  const [mode, setMode] = useState<PricingMode>(initialMode);
  const [discountPercent, setDiscountPercent] = useState(
    String(target.discountPercent ?? 0)
  );
  const [customMonthlyPrice, setCustomMonthlyPrice] = useState(
    target.customMonthlyPrice !== null
      ? String(target.customMonthlyPrice)
      : String(target.coursePrice)
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload =
      mode === "custom"
        ? { customMonthlyPrice: Number(customMonthlyPrice), discountPercent: 0 }
        : mode === "discount"
          ? { customMonthlyPrice: null, discountPercent: Number(discountPercent) }
          : { customMonthlyPrice: null, discountPercent: 0 };

    if (
      mode === "custom" &&
      (!Number.isFinite(payload.customMonthlyPrice) ||
        (payload.customMonthlyPrice ?? 0) <= 0)
    ) {
      toast.error("Maxsus oylik narx 0 dan katta bo'lishi kerak");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/enrollments/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Tarifni saqlashda xatolik");
        return;
      }
      toast.success("Guruh tarifi yangilandi");
      onClose();
      onSaved();
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <EnrollmentPricingPicker
        coursePrice={target.coursePrice}
        lessonsPerMonth={target.lessonsPerMonth}
        mode={mode}
        onModeChange={setMode}
        discountPercent={discountPercent}
        onDiscountChange={setDiscountPercent}
        customMonthlyPrice={customMonthlyPrice}
        onCustomMonthlyPriceChange={setCustomMonthlyPrice}
      />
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
  );
}
