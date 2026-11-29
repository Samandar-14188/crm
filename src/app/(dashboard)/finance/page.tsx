import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getFinancePageData } from "@/lib/finance";
import { getSalariesData } from "@/lib/salaries";
import { FinanceClient } from "@/components/finance/finance-client";

export default function FinancePage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <FinanceContent />
    </Suspense>
  );
}

async function FinanceContent() {
  const [user, tenant] = await Promise.all([
    getCurrentUser(),
    getCurrentTenant(),
  ]);
  if (!user || !tenant) redirect("/login");

  const { activeBranch } = await resolveBranchContext(tenant.id, user.branchId);
  if (!activeBranch) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
        Filial topilmadi.
      </div>
    );
  }

  const isTeacher = user.role === "TEACHER";

  const [data, salaries] = await Promise.all([
    isTeacher
      ? Promise.resolve(null)
      : getFinancePageData(tenant.id, activeBranch.id),
    getSalariesData(tenant.id, activeBranch.id, undefined, {
      id: user.id,
      role: user.role,
    }),
  ]);
  if (!salaries || (!isTeacher && !data)) return null;

  return (
    <FinanceClient
      key={activeBranch.id}
      data={data}
      salaries={salaries}
      tenantName={tenant.name}
      userRole={user.role}
    />
  );
}
