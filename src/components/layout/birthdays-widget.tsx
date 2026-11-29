"use client";

import { useCallback, useEffect, useState } from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Cake, Check, Copy, Loader2, Phone, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/initials-avatar";
import { cn } from "@/lib/utils";
import type { BirthdayPerson, BirthdaysPayload } from "@/lib/birthdays";

interface BirthdaysWidgetProps {
  activeBranchId: string;
}

function buildGreetingText(person: BirthdayPerson): string {
  if (person.type === "STAFF") {
    return (
      `Assalomu alaykum, ${person.fullName}! 🎉 ` +
      `Tug'ilgan kuningiz bilan jamoamiz nomidan samimiy muborakbod etamiz! ` +
      `${person.turningAge} yoshingiz qutlug' bo'lsin, ishlaringizda ulkan omad va sog'lik-salomatlik tilaymiz!`
    );
  }
  return (
    `Assalomu alaykum, ${person.fullName}! 🎉 ` +
    `Tug'ilgan kuningiz bilan chin qalbimizdan tabriklaymiz! ` +
    `${person.turningAge} yoshingiz muborak bo'lsin! O'qishlaringizda ulkan zafarlar va baxt-saodat tilaymiz!`
  );
}

export function BirthdaysWidget({ activeBranchId }: BirthdaysWidgetProps) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<BirthdaysPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchBirthdays = useCallback(async () => {
    if (!activeBranchId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/birthdays?branchId=${encodeURIComponent(activeBranchId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json: BirthdaysPayload = await res.json();
      setData(json);
    } catch {
      // Silent fail on background header widget
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    if (!activeBranchId) return;
    let cancelled = false;
    fetch(`/api/birthdays?branchId=${encodeURIComponent(activeBranchId)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: BirthdaysPayload | null) => {
        if (!cancelled && json) {
          setData(json);
        }
      })
      .catch(() => {
        // Silent fail on background header widget
      });
    return () => {
      cancelled = true;
    };
  }, [activeBranchId]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      fetchBirthdays();
    }
  };

  const handleCopy = async (person: BirthdayPerson) => {
    try {
      await navigator.clipboard.writeText(buildGreetingText(person));
      setCopiedId(person.id);
      toast.success(`${person.fullName} uchun tabrik matni nusxalandi`);
      setTimeout(() => {
        setCopiedId((prev) => (prev === person.id ? null : prev));
      }, 2000);
    } catch {
      toast.error("Nusxalashda xatolik yuz berdi");
    }
  };

  const totalToday = data?.totalToday ?? 0;
  const totalUpcoming = data?.totalUpcoming ?? 0;
  const hasAny = totalToday > 0 || totalUpcoming > 0;

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="relative"
            aria-label="Tug'ilgan kunlar"
            title="Tug'ilgan kunlar"
          />
        }
      >
        <Cake
          className={cn(
            "h-[1.15rem] w-[1.15rem] transition-colors",
            totalToday > 0
              ? "text-amber-600 dark:text-amber-400"
              : "text-foreground"
          )}
        />
        {totalToday > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-[#0F172A]">
            {totalToday > 9 ? "9+" : totalToday}
          </span>
        )}
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          align="end"
          side="bottom"
          sideOffset={8}
          className="isolate z-50 outline-none"
        >
          <PopoverPrimitive.Popup className="w-[340px] sm:w-[400px] origin-(--transform-origin) overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl ring-1 ring-foreground/5 duration-150 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3 dark:bg-slate-900/60">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:bg-amber-400/15 dark:text-amber-400">
                  <Cake className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Tug&apos;ilgan kunlar
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Xodimlar va o&apos;quvchilar
                  </p>
                </div>
              </div>

              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <div className="flex items-center gap-1.5 text-[11px] font-medium">
                  {totalToday > 0 && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                      Bugun: {totalToday}
                    </span>
                  )}
                  {totalUpcoming > 0 && (
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground">
                      Yaqin: {totalUpcoming}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Content */}
            <div className="max-h-[420px] overflow-y-auto">
              {!loading && !hasAny ? (
                <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                  <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Cake className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    Tug&apos;ilgan kunlar topilmadi
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Bugun va yaqin 7 kun ichida tug&apos;ilgan kuni bo&apos;lgan
                    xodim yoki o&apos;quvchilar yo&apos;q.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {data && data.today.length > 0 && (
                    <div className="p-3 space-y-2.5 bg-amber-500/[0.04] dark:bg-amber-500/[0.05]">
                      <div className="flex items-center gap-1.5 px-1">
                        <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                          Bugun ({data.today.length})
                        </span>
                      </div>
                      <div className="space-y-2">
                        {data.today.map((person) => (
                          <BirthdayCard
                            key={person.id}
                            person={person}
                            isToday
                            copied={copiedId === person.id}
                            onCopy={() => handleCopy(person)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {data && data.upcoming.length > 0 && (
                    <div className="p-3 space-y-2.5">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Yaqin 7 kunda ({data.upcoming.length})
                        </span>
                      </div>
                      <div className="space-y-2">
                        {data.upcoming.map((person) => (
                          <BirthdayCard
                            key={person.id}
                            person={person}
                            isToday={false}
                            copied={copiedId === person.id}
                            onCopy={() => handleCopy(person)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

function BirthdayCard({
  person,
  isToday,
  copied,
  onCopy,
}: {
  person: BirthdayPerson;
  isToday: boolean;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-2.5 transition-colors",
        isToday
          ? "border-amber-500/30 bg-background shadow-2xs dark:border-amber-400/25 dark:bg-slate-900/80"
          : "border-border bg-card/70 hover:bg-muted/40 dark:bg-slate-900/40"
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <InitialsAvatar name={person.fullName} size="sm" />
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-foreground">
                {person.fullName}
              </p>
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                  person.type === "STAFF"
                    ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                )}
              >
                {person.type === "STAFF" ? "Xodim" : "O'quvchi"}
              </span>
            </div>

            <p className="truncate text-xs text-muted-foreground">
              {person.roleOrGroup}
            </p>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-0.5 text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground/90">
                {person.turningAge} yoshga{" "}
                {isToday ? "to'ldi" : "kiradi"}
              </span>
              {!isToday && (
                <span>
                  • {person.dateLabel} ({person.daysUntil} kundan keyin)
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-mono">
                <Phone className="h-3 w-3" />
                {person.phone}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2 flex justify-end">
        <Button
          type="button"
          variant={copied ? "secondary" : "outline"}
          size="sm"
          onClick={onCopy}
          className={cn(
            "h-7 gap-1.5 rounded-md px-2.5 text-xs font-medium",
            isToday &&
              !copied &&
              "border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:border-amber-400/35 dark:text-amber-300 dark:hover:bg-amber-400/10"
          )}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Nusxalandi</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Tabrikni nusxalash</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
