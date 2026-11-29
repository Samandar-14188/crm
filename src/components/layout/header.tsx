"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, Settings, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InitialsAvatar } from "@/components/initials-avatar";
import { ThemeToggle } from "@/components/theme-toggle";
import { BirthdaysWidget } from "@/components/layout/birthdays-widget";
import { BranchSwitcher } from "@/components/layout/branch-switcher";
import { CommandSearch } from "@/components/layout/command-search";
import { getRoleLabel } from "@/lib/format";
import type { BranchItem } from "@/lib/branch";

interface HeaderProps {
  user: {
    fullName: string;
    phone: string;
    role: string;
  };
  branches: BranchItem[];
  activeBranchId: string;
  onOpenMobileMenu: () => void;
}

export function Header({
  user,
  branches,
  activeBranchId,
  onOpenMobileMenu,
}: HeaderProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const isSuperAdmin = user.role === "SUPER_ADMIN";

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-3 border-b border-border bg-white px-3 shadow-2xs sm:px-4 lg:px-6 dark:border-[#1E293B] dark:bg-[#0F172A]">
      {/* Left: Mobile Hamburger + Branch Switcher */}
      <div className="flex items-center gap-2 min-w-0 max-w-[56%] sm:max-w-none">
        <Button
          variant="outline"
          size="icon"
          className="lg:hidden shrink-0 h-9 w-9"
          onClick={onOpenMobileMenu}
          aria-label="Menyuni ochish"
        >
          <Menu className="h-4 w-4" />
        </Button>

        {isSuperAdmin ? (
          <div className="flex items-center gap-2 rounded-lg border border-border bg-[#F4F7FB] px-3 py-1.5 text-sm font-semibold text-[#0B2545] dark:border-[#1E293B] dark:bg-[#131C31] dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0B2545] dark:text-[#60A5FA]" />
            <span className="truncate">Platforma Boshqaruvi (SaaS)</span>
          </div>
        ) : (
          <BranchSwitcher
            key={activeBranchId}
            branches={branches}
            activeBranchId={activeBranchId}
            userRole={user.role}
          />
        )}
      </div>

      {/* Center: Responsive Search */}
      <div className="flex flex-1 items-center justify-end gap-2 sm:justify-center min-w-0 px-0 sm:px-3">
        {!isSuperAdmin && <CommandSearch activeBranchId={activeBranchId} />}
      </div>

      {/* Right: Birthdays, Theme toggle & User Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {!isSuperAdmin && <BirthdaysWidget activeBranchId={activeBranchId} />}
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="h-9 sm:h-10 gap-2 rounded-full border border-transparent px-1 md:px-2 hover:border-border hover:bg-muted/70"
                aria-label="Foydalanuvchi menyusi"
              />
            }
          >
            <InitialsAvatar
              name={user.fullName}
              size="sm"
              className="ring-2 ring-[#F5B800]/50 dark:ring-[#3B82F6]/50"
            />
            <div className="hidden md:block text-left leading-tight">
              <p className="text-sm font-semibold text-[#0B2545] dark:text-slate-100">
                {user.fullName}
              </p>
              <p className="text-[11px] font-medium text-muted-foreground">
                {getRoleLabel(user.role)}
              </p>
            </div>
            <ChevronDown className="hidden md:block h-3.5 w-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {user.fullName}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono">
                    {user.phone}
                  </p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            {user.role !== "TEACHER" && !isSuperAdmin && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/settings")}>
                  <Settings className="h-4 w-4" />
                  <span>Sozlamalar</span>
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="h-4 w-4" />
              <span>{loggingOut ? "Chiqilmoqda..." : "Chiqish"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
