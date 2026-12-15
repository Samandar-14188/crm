import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { getGroupDetailData } from "@/lib/group-detail";
import { getScheduleData } from "@/lib/schedule";
import { GroupDetailClient } from "@/components/groups/group-detail-client";

export default function GroupDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-72 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <GroupDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function GroupDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const [user, tenant, { id }, query] = await Promise.all([
    getCurrentUser(),
    getCurrentTenant(),
    params,
    searchParams,
  ]);

  if (!user || !tenant) redirect("/login");

  const group = await getGroupDetailData(tenant.id, id, query.date);
  if (!group) notFound();

  if (user.role === "TEACHER" && group.teacherId !== user.id) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border bg-card p-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold">Kirish taqiqlangan (403)</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          O&apos;qituvchi sifatida faqat o&apos;zingizga biriktirilgan guruhlarni
          ko&apos;rishingiz mumkin.
        </p>
      </div>
    );
  }

  const schedule =
    user.role !== "TEACHER"
      ? await getScheduleData(tenant.id, group.branchId)
      : null;

  return (
    <GroupDetailClient
      key={`${group.id}-${group.date}`}
      initialGroup={group}
      userRole={user.role}
      scheduleOptions={
        schedule
          ? {
              workStartHour: schedule.workStartHour,
              workEndHour: schedule.workEndHour,
              courses: schedule.courses,
              teachers: schedule.teachers,
              rooms: schedule.rooms,
            }
          : undefined
      }
    />
  );
}
