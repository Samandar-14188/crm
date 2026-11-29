"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  Check,
  Crown,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StaggerGrid, StaggerItem } from "@/components/ui/motion";
import { buildSupportTelegramUrl } from "@/lib/support";
import { cn } from "@/lib/utils";
import type { SettingsSubscriptionInfo } from "@/lib/settings";

type BillingCycle = "monthly" | "semiannual" | "annual";

interface BillingOption {
  id: BillingCycle;
  label: string;
  discountRate: number;
  months: number;
  badge?: string;
  badgeHighlight?: boolean;
  telegramLabel: string;
}

const BILLING_OPTIONS: BillingOption[] = [
  {
    id: "monthly",
    label: "Oylik",
    discountRate: 0,
    months: 1,
    telegramLabel: "Oylik",
  },
  {
    id: "semiannual",
    label: "6 oylik",
    discountRate: 0.15,
    months: 6,
    badge: "-15%",
    telegramLabel: "6 oylik -15%",
  },
  {
    id: "annual",
    label: "Yillik",
    discountRate: 0.2,
    months: 12,
    badge: "-20%",
    badgeHighlight: true,
    telegramLabel: "Yillik -20%",
  },
];

interface SubscriptionPlanDef {
  id: "START" | "STANDARD" | "PRO" | "VIP";
  title: string;
  monthlyPrice: number;
  periodLabel: string;
  priceSubnote?: string;
  featured?: boolean;
  features: string[];
}

const SUBSCRIPTION_PLANS: SubscriptionPlanDef[] = [
  {
    id: "START",
    title: "Start (Sinov)",
    monthlyPrice: 0,
    periodLabel: "30 kun",
    features: [
      "50 tagacha o'quvchi",
      "1 ta filial",
      "Barcha CRM modullari to'liq ochiq",
      "Bepul Telegram Bot",
    ],
  },
  {
    id: "STANDARD",
    title: "Standard",
    monthlyPrice: 290_000,
    periodLabel: "oy",
    priceSubnote: "~1 450 so'm / o'quvchi",
    features: [
      "200 tagacha o'quvchi",
      "1 ta filial",
      "Barcha CRM modullari to'liq ochiq",
      "Bepul baza ko'chirish",
    ],
  },
  {
    id: "PRO",
    title: "Pro",
    monthlyPrice: 550_000,
    periodLabel: "oy",
    priceSubnote: "~1 100 so'm / o'quvchi",
    featured: true,
    features: [
      "500 tagacha o'quvchi",
      "3 tagacha filial",
      "Barcha CRM modullari to'liq ochiq",
      "Ustuvor texnik yordam",
    ],
  },
  {
    id: "VIP",
    title: "Brend / VIP",
    monthlyPrice: 1_200_000,
    periodLabel: "oy",
    priceSubnote: "Cheksiz o'sish uchun",
    features: [
      "Cheksiz o'quvchi va filiallar",
      "Barcha CRM modullari to'liq ochiq",
      "Shaxsiy menejer va maxsus integratsiyalar",
    ],
  },
];

const TRUST_BENEFITS = [
  {
    icon: Bot,
    text: "Bepul Telegram Bot (SMS'dan oyiga ~250 000 so'm tejash)",
  },
  {
    icon: FileSpreadsheet,
    text: "Eski Excel bazani bepul ko'chirish",
  },
  {
    icon: GraduationCap,
    text: "Adminlarni bepul o'qitib berish",
  },
];

function formatSomNumber(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function SubscriptionTabSection({
  tenantName,
  subscription,
}: {
  tenantName: string;
  subscription: SettingsSubscriptionInfo;
}) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const selectedBilling =
    BILLING_OPTIONS.find((opt) => opt.id === billingCycle) ?? BILLING_OPTIONS[0];

  const currentPlanId = subscription.plan.toUpperCase();
  const currentPlanMeta = SUBSCRIPTION_PLANS.find((p) => p.id === currentPlanId);

  const usagePercent =
    subscription.maxStudents > 0
      ? Math.min(
          100,
          Math.round(
            (subscription.activeStudentsCount / subscription.maxStudents) * 100
          )
        )
      : 0;

  const isCriticalUsage = usagePercent >= 95;
  const isHighUsage = usagePercent >= 85;

  const daysRemaining = useMemo(() => {
    if (!subscription.subscriptionEndsAt) return null;
    const endUtc = new Date(`${subscription.subscriptionEndsAt}T23:59:59Z`);
    const now = new Date();
    const diffMs = endUtc.getTime() - now.getTime();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  }, [subscription.subscriptionEndsAt]);

  const showExpiryWarning = daysRemaining !== null && daysRemaining < 5;

  return (
    <div className="space-y-6">
      {/* Joriy obuna kartasi */}
      <Card>
        <CardHeader className="border-b pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B2545] text-[#F5B800] dark:bg-[#2563EB]/20 dark:text-[#60A5FA]">
                <Crown className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Joriy obuna holati</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {tenantName} markazi uchun faol tarif va limitlar
                </p>
              </div>
            </div>
            <Badge className="bg-[#0B2545] text-white dark:bg-[#2563EB]">
              {currentPlanMeta ? currentPlanMeta.title : currentPlanId}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Tarif va tugash sanasi */}
            <div className="rounded-xl bg-[#F9FAFB] p-4 space-y-2 dark:bg-[#18181B]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Obuna tugash sanasi
                </span>
                <CalendarClock className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-lg font-semibold tabular-nums">
                {subscription.subscriptionEndsAt ?? "Muddatsiz / belgilanmagan"}
              </p>
              {showExpiryWarning && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {daysRemaining <= 0
                      ? "Obuna muddati tugagan. Iltimos, tarifni yangilang."
                      : `Obuna tugashiga ${daysRemaining} kun qoldi.`}
                  </span>
                </div>
              )}
            </div>

            {/* Faol o'quvchilar limiti progress bari */}
            <div className="rounded-xl bg-[#F9FAFB] p-4 space-y-2.5 dark:bg-[#18181B]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Faol o&apos;quvchilar limiti
                </span>
                <span
                  className={cn(
                    "text-xs font-semibold tabular-nums",
                    isCriticalUsage
                      ? "text-red-600 dark:text-red-400"
                      : isHighUsage
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  {usagePercent}%
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    isCriticalUsage
                      ? "bg-red-500 dark:bg-red-400"
                      : isHighUsage
                        ? "bg-amber-500 dark:bg-amber-400"
                        : "bg-emerald-500 dark:bg-emerald-400"
                  )}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="font-medium tabular-nums">
                  {subscription.activeStudentsCount} /{" "}
                  {subscription.maxStudents} faol o&apos;quvchi
                </span>
                {isHighUsage && (
                  <span
                    className={cn(
                      "font-medium",
                      isCriticalUsage
                        ? "text-red-600 dark:text-red-400"
                        : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    {subscription.activeStudentsCount >=
                    subscription.maxStudents
                      ? "Limitga yetildi"
                      : "Limitga yaqinlashmoqda"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Billing davri almashtirgichi */}
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Markazingizga mos tarifni tanlang
          </h3>
          <p className="text-xs text-muted-foreground">
            Uzoqroq muddatga to&apos;lab, 20% gacha chegirmaga ega bo&apos;ling
          </p>
        </div>

        <div
          role="tablist"
          aria-label="To'lov davri"
          className="inline-flex flex-wrap items-center justify-center gap-1 rounded-xl border border-border bg-muted/60 p-1 dark:bg-muted/40"
        >
          {BILLING_OPTIONS.map((option) => {
            const isActive = billingCycle === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setBillingCycle(option.id)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                  isActive
                    ? "text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="billing-cycle-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#0B2545] shadow-xs dark:bg-[#2563EB]"
                  />
                )}
                <span className="relative z-10">{option.label}</span>
                {option.badge && (
                  <span
                    className={cn(
                      "relative z-10 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none",
                      option.badgeHighlight
                        ? "bg-emerald-500/20 text-emerald-600 dark:bg-emerald-500/25 dark:text-emerald-300"
                        : isActive
                          ? "bg-[#F5B800] text-[#0B2545] dark:bg-white/20 dark:text-white"
                          : "bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
                    )}
                  >
                    {option.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 ta tarif kartasi */}
      <StaggerGrid className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = currentPlanId === plan.id;
          const isPaid = plan.monthlyPrice > 0;
          const hasDiscount = isPaid && selectedBilling.discountRate > 0;
          const discountedMonthlyPrice = hasDiscount
            ? plan.monthlyPrice * (1 - selectedBilling.discountRate)
            : plan.monthlyPrice;
          const totalSavings = hasDiscount
            ? (plan.monthlyPrice - discountedMonthlyPrice) *
              selectedBilling.months
            : 0;

          const telegramMessage = isPaid
            ? `Assalomu alaykum, ${tenantName} uchun ${plan.title} (${selectedBilling.telegramLabel}) tarifiga o'tmoqchiman`
            : `Assalomu alaykum, ${tenantName} uchun ${plan.title} tarifiga o'tmoqchiman`;
          const telegramUrl = buildSupportTelegramUrl(telegramMessage);

          return (
            <StaggerItem key={plan.id} className="flex">
              <Card
                className={cn(
                  "relative flex w-full flex-col justify-between transition-shadow",
                  isCurrent
                    ? "border-2 border-[#0B2545] ring-2 ring-[#0B2545]/15 shadow-md dark:border-[#3B82F6] dark:ring-[#3B82F6]/20"
                    : plan.featured
                      ? "border-2 border-[#0B2545]/35 bg-gradient-to-b from-amber-50/40 via-card to-blue-50/30 shadow-md ring-1 ring-[#F5B800]/35 dark:border-[#3B82F6]/50 dark:from-blue-950/25 dark:via-card dark:to-amber-950/15 dark:ring-amber-400/20"
                      : "border-border hover:shadow-sm"
                )}
              >
              <CardHeader className="space-y-3 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2 min-h-[24px]">
                  <CardTitle className="text-base">{plan.title}</CardTitle>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {plan.featured && (
                      <Badge className="border border-amber-500/35 bg-gradient-to-r from-blue-500/15 to-amber-500/20 text-amber-800 dark:border-amber-400/35 dark:from-blue-500/25 dark:to-amber-500/25 dark:text-amber-200">
                        <Sparkles className="mr-1 h-3 w-3 text-amber-600 dark:text-amber-300" />
                        Eng foydali
                      </Badge>
                    )}
                    {isCurrent && (
                      <Badge className="bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-300">
                        Joriy tarif
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  {hasDiscount && (
                    <div className="text-xs text-muted-foreground line-through tabular-nums">
                      {formatSomNumber(plan.monthlyPrice)} so&apos;m /{" "}
                      {plan.periodLabel}
                    </div>
                  )}

                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold tracking-tight tabular-nums">
                      {formatSomNumber(discountedMonthlyPrice)} so&apos;m
                    </span>
                    <span className="text-xs text-muted-foreground">
                      / {plan.periodLabel}
                    </span>
                  </div>

                  {hasDiscount && (
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {selectedBilling.id === "annual" ? "Yiliga" : "6 oyda"}{" "}
                      {formatSomNumber(totalSavings)} so&apos;m tejaysiz
                    </p>
                  )}

                  {plan.priceSubnote && (
                    <p className="text-xs text-muted-foreground">
                      {plan.priceSubnote}
                    </p>
                  )}
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-5 pt-0">
                <ul className="space-y-2 text-sm">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-muted-foreground">{feat}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    disabled
                  >
                    Faol tarif
                  </Button>
                ) : (
                  <a
                    href={telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium text-white transition-colors",
                      plan.featured
                        ? "bg-gradient-to-r from-[#0B2545] to-[#0277BD] shadow-sm hover:from-[#0B2545]/95 hover:to-[#0277BD]/90 dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#2563EB]/90 dark:hover:to-[#1D4ED8]/85"
                        : "bg-[#0B2545] hover:bg-[#0B2545]/90 dark:bg-[#2563EB] dark:hover:bg-[#2563EB]/90"
                    )}
                  >
                    <span>Tarifga o&apos;tish</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </CardContent>
            </Card>
            </StaggerItem>
          );
        })}
      </StaggerGrid>

      {/* Pastki ishonch va tejash bloki */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/30 p-4 md:grid-cols-3 dark:bg-muted/20">
        {TRUST_BENEFITS.map((benefit) => {
          const Icon = benefit.icon;
          return (
            <div
              key={benefit.text}
              className="flex items-center gap-3 rounded-lg bg-background/80 px-3.5 py-2.5 ring-1 ring-border/60 dark:bg-card/70"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                <Icon className="h-4 w-4" />
              </div>
              <span className="text-xs font-medium leading-snug text-foreground">
                {benefit.text}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
