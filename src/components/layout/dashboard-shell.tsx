"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { SidebarContent } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { PageTransition } from "@/components/ui/motion";
import type { BranchItem } from "@/lib/branch";

interface DashboardShellProps {
  tenantName: string;
  tenantPlan: string;
  user: {
    fullName: string;
    phone: string;
    role: string;
  };
  branches: BranchItem[];
  activeBranchId: string;
  children: React.ReactNode;
}

export function DashboardShell({
  tenantName,
  tenantPlan,
  user,
  branches,
  activeBranchId,
  children,
}: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#1E3A5F] bg-[#0B2545] dark:border-[#1E293B] dark:bg-[#0F172A]">
        <div className="sticky top-0 h-screen">
          <SidebarContent
            tenantName={tenantName}
            tenantPlan={tenantPlan}
            userRole={user.role}
          />
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="left"
          className="w-64 border-r border-[#1E3A5F] bg-[#0B2545] p-0 dark:border-[#1E293B] dark:bg-[#0F172A]"
          showCloseButton={false}
        >
          <SheetTitle className="sr-only">Navigatsiya menyusi</SheetTitle>
          <SidebarContent
            tenantName={tenantName}
            tenantPlan={tenantPlan}
            userRole={user.role}
            onNavigate={() => setMobileMenuOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Right Column: Header + Page Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          user={user}
          branches={branches}
          activeBranchId={activeBranchId}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 p-4 lg:p-6">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
