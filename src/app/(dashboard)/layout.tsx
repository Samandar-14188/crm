import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardLayoutSkeleton />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, tenant] = await Promise.all([
    getCurrentUser(),
    getCurrentTenant(),
  ]);

  if (!user || !tenant) {
    redirect("/login");
  }

  const { branches, activeBranch } = await resolveBranchContext(
    tenant.id,
    user.branchId
  );

  const visibleBranches =
    user.role === "TEACHER" && user.branchId
      ? branches.filter((b) => b.id === user.branchId)
      : branches;
  const resolvedActiveBranchId =
    user.role === "TEACHER" && user.branchId
      ? user.branchId
      : activeBranch?.id ?? "";

  return (
    <DashboardShell
      tenantName={tenant.name}
      tenantPlan={tenant.plan}
      user={{
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
      }}
      branches={visibleBranches}
      activeBranchId={resolvedActiveBranchId}
    >
      {children}
    </DashboardShell>
  );
}

function DashboardLayoutSkeleton() {
  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[#1E3A5F] bg-[#0B2545] dark:border-[#1E293B] dark:bg-[#0F172A]">
        <div className="h-16 border-b border-[#1E3A5F] bg-[#081D38] dark:border-[#1E293B] dark:bg-[#0F172A]" />
        <div className="space-y-2 p-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-10 rounded-lg bg-white/10 animate-pulse" />
          ))}
        </div>
      </div>
      <div className="flex-1 flex flex-col">
        <div className="h-16 border-b border-border bg-white dark:border-[#1E293B] dark:bg-[#0F172A] animate-pulse" />
        <div className="flex-1 p-4 lg:p-6">
          <div className="h-96 rounded-xl border bg-card shadow-sm animate-pulse" />
        </div>
      </div>
    </div>
  );
}
