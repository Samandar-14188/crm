"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Clock, DoorOpen, Plus, Users, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StaggerGrid, StaggerItem } from "@/components/ui/motion";
import { InitialsAvatar } from "@/components/initials-avatar";
import { CreateGroupModal } from "@/components/schedule/create-group-modal";
import { DAY_SHORT_MAP, type SchedulePayload } from "@/lib/schedule-utils";
import { cn } from "@/lib/utils";

interface GroupsClientProps {
  schedule: SchedulePayload;
  userRole: string;
}

export function GroupsClient({ schedule, userRole }: GroupsClientProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const canCreate = userRole !== "TEACHER";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guruhlar"
        description={`${schedule.groups.length} ta faol guruh • ${schedule.courses.length} ta kurs`}
        badge={<Badge variant="secondary">{schedule.branchName}</Badge>}
        actions={
          <>
            <Link
              href="/schedule"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
            >
              <CalendarDays className="h-4 w-4" />
              <span>Jadvalni ko&apos;rish</span>
            </Link>
            {canCreate && (
              <Button onClick={() => setCreateOpen(true)} className="h-9 gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Yangi guruh</span>
              </Button>
            )}
          </>
        }
      />

      {schedule.groups.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title="Faol guruhlar mavjud emas"
          description="Ushbu filialda hozircha bironta guruh ochilmagan. Yangi guruh yaratib dars jadvalini boshlang."
          actionLabel={canCreate ? "Yangi guruh" : undefined}
          onAction={canCreate ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <StaggerGrid className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {schedule.groups.map((group) => {
            const capacity = Math.max(1, group.roomCapacity);
            const fillPct = Math.min(100, Math.round((group.studentsCount / capacity) * 100));
            const barColor =
              fillPct >= 100
                ? "bg-rose-500"
                : fillPct >= 80
                  ? "bg-amber-500"
                  : "bg-emerald-500";

            return (
              <StaggerItem key={group.id}>
                <Link
                  href={`/groups/${group.id}`}
                  className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Card className="h-full border-t-4 border-t-[#0B2545] transition-all hover:border-primary/50 hover:shadow-md dark:border-t-[#3B82F6]">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base font-bold text-[#0B2545] dark:text-white">
                            {group.name}
                          </CardTitle>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {group.courseName} •{" "}
                          {group.coursePrice.toLocaleString("uz-UZ")} so&apos;m/oy
                        </p>
                      </div>
                      <Badge variant="outline" className="gap-1 shrink-0 tabular-nums">
                        <Users className="h-3 w-3" />
                        {group.studentsCount}/{group.roomCapacity}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-2 text-sm">
                    {/* Capacity progress bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                        <span>Guruh to&apos;lganligi</span>
                        <span className="font-semibold text-foreground">
                          {fillPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full transition-all", barColor)}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <InitialsAvatar name={group.teacherName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{group.teacherName}</p>
                        <p className="text-xs text-muted-foreground">O&apos;qituvchi</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <DoorOpen className="h-3.5 w-3.5" />
                        {group.roomName}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {group.startTime}–{group.endTime}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {group.daysOfWeek.map((d) => (
                        <Badge key={d} variant="secondary" className="text-[11px]">
                          {DAY_SHORT_MAP[d] ?? d}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </Link>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}

      <CreateGroupModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        branchId={schedule.branchId}
        branchName={schedule.branchName}
        workStartHour={schedule.workStartHour}
        workEndHour={schedule.workEndHour}
        courses={schedule.courses}
        teachers={schedule.teachers}
        rooms={schedule.rooms}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}
