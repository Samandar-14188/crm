import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getScheduleData, getTodayDayNumber } from "@/lib/schedule";
import { ScheduleView } from "@/components/schedule/schedule-view";

export function SchedulePageContent() {
  return (
    <Suspense fallback={<ScheduleSkeleton />}>
      <ScheduleLoader />
    </Suspense>
  );
}

async function ScheduleLoader() {
  const [user, tenant] = await Promise.all([
    getCurrentUser(),
    getCurrentTenant(),
  ]);

  if (!user || !tenant) {
    redirect("/login");
  }

  const { activeBranch } = await resolveBranchContext(
    tenant.id,
    user.branchId
  );

  if (!activeBranch) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
        Hozircha filiallar mavjud emas. Sozlamalardan filial qo&apos;shing.
      </div>
    );
  }

  const schedule = await getScheduleData(tenant.id, activeBranch.id);

  if (!schedule) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
        Dars jadvali ma&apos;lumotlari topilmadi.
      </div>
    );
  }

  const initialDay = getTodayDayNumber();

  return (
    <ScheduleView
      key={schedule.branchId}
      schedule={schedule}
      initialDay={initialDay}
      userRole={user.role}
    />
  );
}

function ScheduleSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-28 rounded-xl border bg-muted/30 animate-pulse" />
      <div className="h-[600px] rounded-xl border bg-muted/20 animate-pulse" />
    </div>
  );
}
