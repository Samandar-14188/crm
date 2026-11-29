import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getLeadsPageData } from "@/lib/leads";
import { LeadsClient } from "@/components/leads/leads-client";

export default function LeadsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-72 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <LeadsContent />
    </Suspense>
  );
}

async function LeadsContent() {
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

  const data = await getLeadsPageData(tenant.id, activeBranch.id);
  if (!data) return null;

  return <LeadsClient key={data.branchId} data={data} userRole={user.role} />;
}
