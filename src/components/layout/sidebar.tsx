"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  CalendarDays,
  CheckSquare,
  ChevronRight,
  GraduationCap,
  LifeBuoy,
  Settings,
  UsersRound,
  Wallet,
  Building2,
  Phone,
  MessageCircle,
  ShieldCheck,
  ShieldAlert,
  Kanban,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SUPPORT_PHONE,
  SUPPORT_TELEGRAM_HANDLE,
  buildSupportTelegramUrl,
} from "@/lib/support";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const SIDEBAR_NAV_ITEMS = [
  {
    href: "/schedule",
    label: "Dars jadvali",
    icon: CalendarDays,
    matchPaths: ["/", "/schedule"],
  },
  {
    href: "/tasks",
    label: "Topshiriqlar",
    icon: CheckSquare,
    matchPaths: ["/tasks"],
  },
  {
    href: "/leads",
    label: "Lidlar",
    icon: Kanban,
    matchPaths: ["/leads"],
  },
  {
    href: "/groups",
    label: "Guruhlar",
    icon: UsersRound,
    matchPaths: ["/groups"],
  },
  {
    href: "/students",
    label: "O'quvchilar",
    icon: GraduationCap,
    matchPaths: ["/students"],
  },
  {
    href: "/finance",
    label: "Moliya",
    icon: Wallet,
    matchPaths: ["/finance"],
  },
  {
    href: "/settings",
    label: "Sozlamalar",
    icon: Settings,
    matchPaths: ["/settings"],
  },
] as const;

interface SidebarContentProps {
  tenantName: string;
  tenantPlan: string;
  userRole?: string;
  onNavigate?: () => void;
}

export function SidebarContent({
  tenantName,
  tenantPlan,
  userRole,
  onNavigate,
}: SidebarContentProps) {
  const pathname = usePathname();
  const [supportOpen, setSupportOpen] = useState(false);
  const isSuperAdmin = userRole === "SUPER_ADMIN";

  return (
    <div className="flex h-full flex-col bg-[#0B2545] text-white select-none dark:bg-[#0F172A]">
      {/* Top Logo Block */}
      <div className="border-b border-[#1E3A5F] bg-[#081D38] px-4 py-3.5 dark:border-[#1E293B] dark:bg-[#0F172A]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#F5B800]/30 bg-[#F5B800]/15 text-[#F5B800] dark:border-[#3B82F6]/30 dark:bg-[#2563EB]/15 dark:text-[#60A5FA]">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-base font-bold tracking-tight text-white">
                EduCRM
              </span>
              <span className="shrink-0 rounded-full border border-[#F5B800]/35 bg-[#F5B800]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F5B800] dark:border-[#3B82F6]/35 dark:bg-[#1D4ED8]/20 dark:text-[#60A5FA]">
                {isSuperAdmin ? "SaaS" : tenantPlan}
              </span>
            </div>
            <p className="truncate text-xs text-slate-300/80 dark:text-slate-400">
              {isSuperAdmin ? "Platforma Boshqaruvi (SaaS)" : tenantName}
            </p>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4"
        aria-label="Asosiy menyu"
      >
        {!isSuperAdmin &&
          SIDEBAR_NAV_ITEMS.filter((item) => {
            if (userRole === "TEACHER") {
              return (
                item.href === "/schedule" ||
                item.href === "/groups" ||
                item.href === "/tasks" ||
                item.href === "/finance"
              );
            }
            return true;
          }).map((item) => {
          const Icon = item.icon;
          const displayLabel =
            userRole === "TEACHER" && item.href === "/finance"
              ? "Mening oyligim"
              : item.label;
          const isActive = item.matchPaths.some((p) =>
            p === "/"
              ? pathname === "/"
              : pathname === p || pathname.startsWith(`${p}/`)
          );

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "text-white dark:text-[#60A5FA]"
                  : "text-white/90 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-[#1E293B] dark:hover:text-white"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-bg"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-lg border-l-[3px] border-l-[#F5B800] bg-[#0277BD] shadow-xs dark:border-l-[#3B82F6] dark:bg-[#1D4ED8]/20"
                />
              )}
              <span className="relative z-10 flex min-w-0 items-center gap-3">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 text-[#F5B800]",
                    isActive
                      ? "dark:text-[#60A5FA]"
                      : "dark:text-[#F5B800]"
                  )}
                />
                <span className="truncate">{displayLabel}</span>
              </span>
              <ChevronRight
                className={cn(
                  "relative z-10 h-3.5 w-3.5 shrink-0 transition-transform",
                  isActive
                    ? "text-[#F5B800] translate-x-0.5 dark:text-[#60A5FA]"
                    : "text-white/40 group-hover:text-white/80 group-hover:translate-x-0.5"
                )}
              />
            </Link>
          );
        })}

        {userRole === "OWNER" && (
          <Link
            href="/audit-log"
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              pathname === "/audit-log" || pathname.startsWith("/audit-log/")
                ? "text-white dark:text-[#60A5FA]"
                : "text-white/90 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-[#1E293B] dark:hover:text-white"
            )}
          >
            {(pathname === "/audit-log" || pathname.startsWith("/audit-log/")) && (
              <motion.span
                layoutId="sidebar-active-bg"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-lg border-l-[3px] border-l-[#F5B800] bg-[#0277BD] shadow-xs dark:border-l-[#3B82F6] dark:bg-[#1D4ED8]/20"
              />
            )}
            <span className="relative z-10 flex min-w-0 items-center gap-3">
              <ShieldAlert
                className={cn(
                  "h-4 w-4 shrink-0 text-[#F5B800]",
                  (pathname === "/audit-log" ||
                    pathname.startsWith("/audit-log/")) &&
                    "dark:text-[#60A5FA]"
                )}
              />
              <span className="truncate">Nazorat</span>
            </span>
            <ChevronRight
              className={cn(
                "relative z-10 h-3.5 w-3.5 shrink-0 transition-transform",
                pathname === "/audit-log" || pathname.startsWith("/audit-log/")
                  ? "text-[#F5B800] translate-x-0.5 dark:text-[#60A5FA]"
                  : "text-white/40 group-hover:text-white/80 group-hover:translate-x-0.5"
              )}
            />
          </Link>
        )}

        {userRole === "SUPER_ADMIN" && (
          <Link
            href="/super-admin"
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              pathname === "/super-admin" || pathname.startsWith("/super-admin/")
                ? "text-white dark:text-[#60A5FA]"
                : "text-white/90 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-[#1E293B] dark:hover:text-white"
            )}
          >
            {(pathname === "/super-admin" ||
              pathname.startsWith("/super-admin/")) && (
              <motion.span
                layoutId="sidebar-active-bg"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-lg border-l-[3px] border-l-[#F5B800] bg-[#0277BD] shadow-xs dark:border-l-[#3B82F6] dark:bg-[#1D4ED8]/20"
              />
            )}
            <span className="relative z-10 flex min-w-0 items-center gap-3">
              <ShieldCheck
                className={cn(
                  "h-4 w-4 shrink-0 text-[#F5B800]",
                  (pathname === "/super-admin" ||
                    pathname.startsWith("/super-admin/")) &&
                    "dark:text-[#60A5FA]"
                )}
              />
              <span className="truncate">O&apos;quv markazlari</span>
            </span>
            <ChevronRight
              className={cn(
                "relative z-10 h-3.5 w-3.5 shrink-0 transition-transform",
                pathname === "/super-admin" || pathname.startsWith("/super-admin/")
                  ? "text-[#F5B800] translate-x-0.5 dark:text-[#60A5FA]"
                  : "text-white/40 group-hover:text-white/80 group-hover:translate-x-0.5"
              )}
            />
          </Link>
        )}
      </nav>

      {/* Bottom Support Section (extra bottom padding clears dev badge) */}
      {!isSuperAdmin && (
        <div className="border-t border-[#1E3A5F] px-2.5 pt-3 pb-14 dark:border-[#1E293B]">
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-[#1E293B] dark:hover:text-white"
          >
            <span className="flex items-center gap-3">
              <LifeBuoy className="h-4 w-4 shrink-0 text-[#F5B800] dark:text-[#60A5FA]" />
              <span>Texnik yordam</span>
            </span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/40 group-hover:text-white/80" />
          </button>
        </div>
      )}

      <Dialog open={supportOpen} onOpenChange={setSupportOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Texnik yordam</DialogTitle>
            <DialogDescription>
              EduCRM tizimi bo&apos;yicha savollar va texnik ko&apos;mak uchun
              murojaat qiling.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1 text-sm">
            <a
              href={buildSupportTelegramUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-3 transition-colors hover:bg-muted/70"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B2545] text-[#F5B800] dark:bg-[#2563EB]/20 dark:text-[#60A5FA]">
                <MessageCircle className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold">Telegram qo&apos;llab-quvvatlash</p>
                <p className="text-xs text-muted-foreground">
                  {SUPPORT_TELEGRAM_HANDLE}
                </p>
              </div>
            </a>
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B2545] text-[#F5B800] dark:bg-[#2563EB]/20 dark:text-[#60A5FA]">
                <Phone className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold">Call-markaz (09:00–19:00)</p>
                <p className="text-xs text-muted-foreground">{SUPPORT_PHONE}</p>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
