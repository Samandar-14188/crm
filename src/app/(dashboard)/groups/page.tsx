import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getScheduleData } from "@/lib/schedule";
import { GroupsClient } from "@/components/groups/groups-client";

export default function GroupsPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />}>
      <GroupsContent />
    </Suspense>
  );
}

async function GroupsContent() {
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

  const schedule = await getScheduleData(tenant.id, activeBranch.id);
  if (!schedule) return null;

  const filteredSchedule =
    user.role === "TEACHER"
      ? {
          ...schedule,
          groups: schedule.groups.filter((g) => g.teacherId === user.id),
        }
      : schedule;

  return (
    <GroupsClient
      key={filteredSchedule.branchId}
      schedule={filteredSchedule}
      userRole={user.role}
    />
  );
}
