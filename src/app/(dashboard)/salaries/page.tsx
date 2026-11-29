import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getSalariesData } from "@/lib/salaries";
import { Badge } from "@/components/ui/badge";
import { SalariesView } from "@/components/salaries/salaries-view";

export default function SalariesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <SalariesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SalariesContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const [user, tenant, params] = await Promise.all([
    getCurrentUser(),
    getCurrentTenant(),
    searchParams,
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

  const salaries = await getSalariesData(
    tenant.id,
    activeBranch.id,
    params.month,
    { id: user.id, role: user.role }
  );
  if (!salaries) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-[#0B2545] dark:text-white">
          O&apos;qituvchi oyligi
        </h1>
        <Badge variant="secondary">{salaries.branchName}</Badge>
      </div>

      <SalariesView
        key={`${salaries.branchId}-${salaries.month}`}
        initialData={salaries}
        userRole={user.role}
      />
    </div>
  );
}
