import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getTasksPageData } from "@/lib/tasks";
import { TasksClient } from "@/components/tasks/tasks-client";

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <TasksContent />
    </Suspense>
  );
}

async function TasksContent() {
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

  const data = await getTasksPageData(tenant.id, activeBranch.id);
  if (!data) return null;

  return <TasksClient key={data.branchId} data={data} userRole={user.role} />;
}
