import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getSettingsPageData } from "@/lib/settings";
import { SettingsClient } from "@/components/settings/settings-client";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const [user, tenant] = await Promise.all([
    getCurrentUser(),
    getCurrentTenant(),
  ]);
  if (!user || !tenant) redirect("/login");
  if (user.role === "TEACHER") redirect("/schedule");

  const { activeBranch } = await resolveBranchContext(tenant.id, user.branchId);

  const data = await getSettingsPageData(
    tenant.id,
    tenant.name,
    activeBranch?.id ?? "",
    activeBranch?.name ?? "Filial tanlanmagan",
    user.role,
    {
      plan: tenant.plan,
      maxStudents: tenant.maxStudents,
      subscriptionEndsAt: tenant.subscriptionEndsAt,
    }
  );

  return (
    <SettingsClient
      key={`${tenant.id}-${data.activeBranchId}`}
      data={data}
      userRole={user.role}
    />
  );
}
