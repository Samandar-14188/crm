"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  CalendarDays,
  Clock,
  DoorOpen,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Users,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StaggerGrid, StaggerItem } from "@/components/ui/motion";
import { InitialsAvatar } from "@/components/initials-avatar";
import {
  CreateGroupModal,
  type GroupModalEditData,
} from "@/components/schedule/create-group-modal";
import {
  DAY_SHORT_MAP,
  type ScheduleGroupItem,
  type SchedulePayload,
} from "@/lib/schedule-utils";
import { cn } from "@/lib/utils";

interface GroupsClientProps {
  schedule: SchedulePayload;
  userRole: string;
}

export function GroupsClient({ schedule, userRole }: GroupsClientProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<GroupModalEditData | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<ScheduleGroupItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const canCreate = userRole !== "TEACHER";

  const handleDeleteGroup = async () => {
    if (!deletingGroup) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/groups/${deletingGroup.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Guruhni o'chirishda xatolik");
        return;
      }
      toast.success(data.message || "Guruh o'chirildi");
      setDeletingGroup(null);
      router.refresh();
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setDeleting(false);
    }
  };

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
                        <div className="flex items-center gap-1 shrink-0">
                          <Badge variant="outline" className="gap-1 tabular-nums">
                            <Users className="h-3 w-3" />
                            {group.studentsCount}/{group.roomCapacity}
                          </Badge>
                          {canCreate && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                title="Guruhni tahrirlash"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setEditingGroup({
                                    id: group.id,
                                    name: group.name,
                                    courseId: group.courseId,
                                    teacherId: group.teacherId,
                                    roomId: group.roomId,
                                    daysOfWeek: group.daysOfWeek,
                                    startTime: group.startTime,
                                    endTime: group.endTime,
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                title="Guruhni o'chirish / arxivlash"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setDeletingGroup(group);
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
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
        open={createOpen || Boolean(editingGroup)}
        onOpenChange={(open) => {
          if (!open) {
            setCreateOpen(false);
            setEditingGroup(null);
          }
        }}
        branchId={schedule.branchId}
        branchName={schedule.branchName}
        workStartHour={schedule.workStartHour}
        workEndHour={schedule.workEndHour}
        courses={schedule.courses}
        teachers={schedule.teachers}
        rooms={schedule.rooms}
        group={editingGroup}
        onCreated={() => router.refresh()}
      />

      <Dialog
        open={Boolean(deletingGroup)}
        onOpenChange={(open) => !open && setDeletingGroup(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Guruhni o&apos;chirish / arxivlash</DialogTitle>
            <DialogDescription>
              <strong>{deletingGroup?.name}</strong> guruhini o&apos;chirmoqchimisiz?
              Agar guruhda davomat yoki to&apos;lov tarixi mavjud bo&apos;lsa, ma&apos;lumotlar saqlanib qolishi uchun guruh arxivlanadi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingGroup(null)}
              disabled={deleting}
            >
              Bekor qilish
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteGroup}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Bajarilmoqda...
                </>
              ) : (
                "Tasdiqlash"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
