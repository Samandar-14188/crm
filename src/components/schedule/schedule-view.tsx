"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Clock,
  DoorOpen,
  Plus,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CreateGroupModal,
  type GroupModalInitialValues,
} from "@/components/schedule/create-group-modal";
import {
  SCHEDULE_DAYS,
  generateTimeSlots,
  timeToMinutes,
  timesOverlap,
  type ScheduleGroupItem,
  type SchedulePayload,
} from "@/lib/schedule-utils";
import { cn } from "@/lib/utils";

type ViewMode = "room" | "teacher";
type SelectedDay = number | "week";

const SLOT_HEIGHT = 48; // har 30 daqiqa = 48px

const GROUP_CARD_THEMES = [
  "border-blue-200/70 border-l-[3px] border-l-blue-600 bg-blue-50/85 text-blue-950 hover:bg-blue-100/80 dark:border-blue-500/20 dark:border-l-blue-400 dark:bg-blue-500/12 dark:text-blue-100 dark:hover:bg-blue-500/20",
  "border-emerald-200/70 border-l-[3px] border-l-emerald-600 bg-emerald-50/85 text-emerald-950 hover:bg-emerald-100/80 dark:border-emerald-500/20 dark:border-l-emerald-400 dark:bg-emerald-500/12 dark:text-emerald-100 dark:hover:bg-emerald-500/20",
  "border-violet-200/70 border-l-[3px] border-l-violet-600 bg-violet-50/85 text-violet-950 hover:bg-violet-100/80 dark:border-violet-500/20 dark:border-l-violet-400 dark:bg-violet-500/12 dark:text-violet-100 dark:hover:bg-violet-500/20",
  "border-amber-200/70 border-l-[3px] border-l-amber-500 bg-amber-50/85 text-amber-950 hover:bg-amber-100/80 dark:border-amber-500/20 dark:border-l-amber-400 dark:bg-amber-500/12 dark:text-amber-100 dark:hover:bg-amber-500/20",
] as const;

function getCardTheme(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return GROUP_CARD_THEMES[Math.abs(hash) % GROUP_CARD_THEMES.length];
}

interface PositionedGroup {
  group: ScheduleGroupItem;
  colIndex: number;
  totalCols: number;
}

/**
 * Bir ustundagi guruhlar vaqti kesishganda ularni yonma-yon ustunchalarga bo'lib joylashtiradi.
 */
function layoutColumnGroups(groups: ScheduleGroupItem[]): PositionedGroup[] {
  if (groups.length === 0) return [];

  const sorted = [...groups].sort(
    (a, b) =>
      timeToMinutes(a.startTime) - timeToMinutes(b.startTime) ||
      timeToMinutes(a.endTime) - timeToMinutes(b.endTime)
  );

  // Connected overlap clusterlarni topish
  const clusters: ScheduleGroupItem[][] = [];
  let currentCluster: ScheduleGroupItem[] = [];
  let clusterMaxEnd = -1;

  for (const g of sorted) {
    const start = timeToMinutes(g.startTime);
    const end = timeToMinutes(g.endTime);

    if (currentCluster.length === 0 || start < clusterMaxEnd) {
      currentCluster.push(g);
      clusterMaxEnd = Math.max(clusterMaxEnd, end);
    } else {
      clusters.push(currentCluster);
      currentCluster = [g];
      clusterMaxEnd = end;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const result: PositionedGroup[] = [];

  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const assignments: { group: ScheduleGroupItem; colIndex: number }[] = [];

    for (const g of cluster) {
      const start = timeToMinutes(g.startTime);
      const end = timeToMinutes(g.endTime);

      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(end);
      } else {
        laneEnds[lane] = end;
      }

      assignments.push({ group: g, colIndex: lane });
    }

    const totalCols = Math.max(1, laneEnds.length);
    for (const item of assignments) {
      result.push({
        group: item.group,
        colIndex: item.colIndex,
        totalCols,
      });
    }
  }

  return result;
}

interface ScheduleColumn {
  key: string;
  title: string;
  subtitle?: string;
  dayValue?: number;
  roomId?: string;
  teacherId?: string;
  groups: ScheduleGroupItem[];
}

interface ScheduleViewProps {
  schedule: SchedulePayload;
  initialDay: number;
  userRole: string;
}

export function ScheduleView({
  schedule,
  initialDay,
  userRole,
}: ScheduleViewProps) {
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState<SelectedDay>(initialDay);
  const [viewMode, setViewMode] = useState<ViewMode>("room");
  const [weekEntityFilter, setWeekEntityFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [modalInitialValues, setModalInitialValues] =
    useState<GroupModalInitialValues>();

  const canCreateGroup = userRole !== "TEACHER";
  const slots = useMemo(
    () => generateTimeSlots(schedule.workStartHour, schedule.workEndHour),
    [schedule.workStartHour, schedule.workEndHour]
  );
  const workStartMinutes = schedule.workStartHour * 60;
  const totalGridHeight = slots.length * SLOT_HEIGHT;

  // Har bir hafta kunidagi guruhlar soni (tugmalarda ko'rsatish uchun)
  const dayCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const d of SCHEDULE_DAYS) {
      counts[d.value] = schedule.groups.filter((g) =>
        g.daysOfWeek.includes(d.value)
      ).length;
    }
    return counts;
  }, [schedule.groups]);

  // Ko'rinadigan ustunlar
  const columns: ScheduleColumn[] = useMemo(() => {
    if (selectedDay === "week") {
      return SCHEDULE_DAYS.map((day) => {
        const dayGroups = schedule.groups.filter((g) => {
          if (!g.daysOfWeek.includes(day.value)) return false;
          if (weekEntityFilter === "all") return true;
          return viewMode === "room"
            ? g.roomId === weekEntityFilter
            : g.teacherId === weekEntityFilter;
        });

        return {
          key: `day-${day.value}`,
          title: day.short,
          subtitle: day.full,
          dayValue: day.value,
          roomId:
            viewMode === "room" && weekEntityFilter !== "all"
              ? weekEntityFilter
              : undefined,
          teacherId:
            viewMode === "teacher" && weekEntityFilter !== "all"
              ? weekEntityFilter
              : undefined,
          groups: dayGroups,
        };
      });
    }

    if (viewMode === "room") {
      return schedule.rooms.map((room) => ({
        key: `room-${room.id}`,
        title: room.name,
        subtitle: `${room.capacity} o'rin`,
        dayValue: selectedDay,
        roomId: room.id,
        groups: schedule.groups.filter(
          (g) => g.daysOfWeek.includes(selectedDay) && g.roomId === room.id
        ),
      }));
    }

    return schedule.teachers.map((teacher) => ({
      key: `teacher-${teacher.id}`,
      title: teacher.fullName,
      subtitle: "O'qituvchi",
      dayValue: selectedDay,
      teacherId: teacher.id,
      groups: schedule.groups.filter(
        (g) => g.daysOfWeek.includes(selectedDay) && g.teacherId === teacher.id
      ),
    }));
  }, [selectedDay, viewMode, weekEntityFilter, schedule]);

  const handleOpenCreateModal = (defaults?: GroupModalInitialValues) => {
    if (!canCreateGroup) return;
    setModalInitialValues(defaults);
    setCreateOpen(true);
  };

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    setWeekEntityFilter("all");
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[#0B2545] dark:text-white">
                Dars jadvali
              </h1>
              <Badge variant="secondary">{schedule.branchName}</Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Jami {schedule.groups.length} ta faol guruh •{" "}
              {String(schedule.workStartHour).padStart(2, "0")}:00–
              {String(schedule.workEndHour).padStart(2, "0")}:00 (30 daqiqalik
              slotlar)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Kesim almashtirgich */}
            <div
              role="group"
              aria-label="Jadval kesimi"
              className="inline-flex rounded-lg border border-border bg-[#F4F7FB] p-1 dark:bg-[#0B1120]"
            >
              <button
                type="button"
                onClick={() => handleViewModeChange("room")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  viewMode === "room"
                    ? "bg-[#0B2545] text-white shadow-xs dark:bg-[#2563EB]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <DoorOpen className="h-3.5 w-3.5" />
                <span>Xonalar bo&apos;yicha</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("teacher")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  viewMode === "teacher"
                    ? "bg-[#0B2545] text-white shadow-xs dark:bg-[#2563EB]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>O&apos;qituvchilar bo&apos;yicha</span>
              </button>
            </div>

            {canCreateGroup && (
              <Button
                onClick={() =>
                  handleOpenCreateModal(
                    selectedDay !== "week"
                      ? { daysOfWeek: [selectedDay] }
                      : undefined
                  )
                }
                className="h-9 gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span>Yangi guruh</span>
              </Button>
            )}
          </div>
        </div>

        {/* Hafta kunlari tugmalari */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
          <div className="flex flex-wrap items-center gap-1.5">
            {SCHEDULE_DAYS.map((day) => {
              const isSelected = selectedDay === day.value;
              const count = dayCounts[day.value] || 0;
              return (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => setSelectedDay(day.value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                    isSelected
                      ? "border-[#0B2545] bg-[#0B2545] text-white shadow-xs dark:border-[#2563EB] dark:bg-[#2563EB]"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  )}
                >
                  <span>{day.short}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-semibold",
                      isSelected
                        ? "bg-[#F5B800] text-[#0B2545] dark:bg-white/20 dark:text-white"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            <div className="mx-1 h-5 w-px bg-border hidden sm:block" />

            <button
              type="button"
              onClick={() => setSelectedDay("week")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                selectedDay === "week"
                  ? "border-[#0B2545] bg-[#0B2545] text-white shadow-xs dark:border-[#2563EB] dark:bg-[#2563EB]"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Hafta</span>
            </button>
          </div>

          {/* Hafta ko'rinishida qo'shimcha xona/o'qituvchi filtri */}
          {selectedDay === "week" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWeekEntityFilter("all")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  weekEntityFilter === "all"
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                )}
              >
                Barchasi
              </button>
              {(viewMode === "room" ? schedule.rooms : schedule.teachers).map(
                (item) => {
                  const label =
                    "capacity" in item ? item.name : item.fullName;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setWeekEntityFilter(item.id)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        weekEntityFilter === item.id
                          ? "bg-secondary text-secondary-foreground"
                          : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {label}
                    </button>
                  );
                }
              )}
            </div>
          )}
        </div>
      </div>

      {/* Schedule Grid */}
      {columns.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={
            viewMode === "room"
              ? "Xonalar topilmadi"
              : "O'qituvchilar topilmadi"
          }
          description="Ushbu filialda jadval ko'rsatish uchun Sozlamalar bo'limidan xona yoki o'qituvchi qo'shing."
        />
      ) : (
        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[780px]">
              {/* Column Headers */}
              <div className="flex border-b border-border bg-[#F8FAFC] dark:border-[#1E293B] dark:bg-[#0F172A]">
                <div className="sticky left-0 z-30 w-24 sm:w-28 shrink-0 border-r border-border bg-[#F8FAFC] px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-[#0B2545] flex items-center gap-1.5 dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-slate-200">
                  <Clock className="h-3.5 w-3.5 text-[#0B2545] dark:text-[#60A5FA]" />
                  <span>Vaqt</span>
                </div>
                <div
                  className="grid flex-1"
                  style={{
                    gridTemplateColumns: `repeat(${columns.length}, minmax(140px, 1fr))`,
                  }}
                >
                  {columns.map((col, idx) => (
                    <div
                      key={col.key}
                      className={cn(
                        "px-3 py-2.5 text-center",
                        idx < columns.length - 1 &&
                          "border-r border-border dark:border-[#1E293B]"
                      )}
                    >
                      <p className="text-sm font-bold text-[#0B2545] truncate dark:text-white">
                        {col.title}
                      </p>
                      {col.subtitle && (
                        <p className="text-[11px] font-medium text-muted-foreground truncate">
                          {col.subtitle}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Grid Body */}
              <div className="flex relative">
                {/* Sticky Time Labels Column */}
                <div className="sticky left-0 z-20 w-24 sm:w-28 shrink-0 border-r border-border bg-[#F8FAFC] shadow-[2px_0_6px_-2px_rgba(11,37,69,0.06)] dark:border-[#1E293B] dark:bg-[#0F172A] dark:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.35)]">
                  {slots.map((slot, idx) => (
                    <div
                      key={slot.start}
                      style={{ height: SLOT_HEIGHT }}
                      className={cn(
                        "flex items-center justify-center px-2 text-[11px] font-mono font-medium text-[#0B2545]/80 dark:text-slate-300",
                        idx < slots.length - 1 &&
                          "border-b border-border/70 dark:border-[#1E293B]"
                      )}
                    >
                      {slot.label}
                    </div>
                  ))}
                </div>

                {/* Columns Container */}
                <div
                  className="grid flex-1 bg-white dark:bg-[#131C31]"
                  style={{
                    gridTemplateColumns: `repeat(${columns.length}, minmax(140px, 1fr))`,
                    height: totalGridHeight,
                  }}
                >
                  {columns.map((col, colIdx) => {
                    const positioned = layoutColumnGroups(col.groups);

                    return (
                      <div
                        key={col.key}
                        className={cn(
                          "relative",
                          colIdx < columns.length - 1 &&
                            "border-r border-border dark:border-[#1E293B]"
                        )}
                        style={{ height: totalGridHeight }}
                      >
                        {/* Background clickable 30-min slots */}
                        {slots.map((slot, slotIdx) => {
                          const isBusy = col.groups.some((g) =>
                            timesOverlap(
                              slot.start,
                              slot.end,
                              g.startTime,
                              g.endTime
                            )
                          );

                          return (
                            <div
                              key={slot.start}
                              style={{ height: SLOT_HEIGHT }}
                              onClick={() => {
                                if (!canCreateGroup) return;
                                handleOpenCreateModal({
                                  daysOfWeek: col.dayValue
                                    ? [col.dayValue]
                                    : [1, 3, 5],
                                  startTime: slot.start,
                                  roomId: col.roomId,
                                  teacherId: col.teacherId,
                                });
                              }}
                              title={
                                canCreateGroup
                                  ? `${slot.start} dan yangi guruh qo'shish`
                                  : undefined
                              }
                              className={cn(
                                "group/slot relative transition-colors",
                                slotIdx < slots.length - 1 &&
                                  "border-b border-border/60 dark:border-[#1E293B]",
                                slotIdx % 2 === 0
                                  ? "bg-white dark:bg-[#131C31]"
                                  : "bg-[#F8FAFC]/80 dark:bg-[#162038]/80",
                                canCreateGroup &&
                                  !isBusy &&
                                  "cursor-pointer hover:bg-[#0B2545]/5 dark:hover:bg-[#2563EB]/15"
                              )}
                            >
                              {canCreateGroup && !isBusy && (
                                <span className="pointer-events-none absolute inset-0 hidden items-center justify-center text-[11px] font-semibold text-[#0B2545] group-hover/slot:flex dark:text-[#60A5FA]">
                                  + {slot.start}
                                </span>
                              )}
                            </div>
                          );
                        })}

                        {/* Positioned Group Cards */}
                        {positioned.map(({ group, colIndex, totalCols }) => {
                          const startMins = timeToMinutes(group.startTime);
                          const endMins = timeToMinutes(group.endTime);
                          const top =
                            ((startMins - workStartMinutes) / 30) *
                              SLOT_HEIGHT +
                            2;
                          const height = Math.max(
                            28,
                            ((endMins - startMins) / 30) * SLOT_HEIGHT - 4
                          );
                          const widthPct = 100 / totalCols;
                          const leftPct = colIndex * widthPct;
                          const isCompact = height < 62;

                          return (
                            <Link
                              key={`${col.key}-${group.id}`}
                              href={`/groups/${group.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                              }}
                              style={{
                                top: `${top}px`,
                                height: `${height}px`,
                                left: `calc(${leftPct}% + 3px)`,
                                width: `calc(${widthPct}% - 6px)`,
                              }}
                              className={cn(
                                "absolute z-[5] flex flex-col justify-between overflow-hidden rounded-lg border px-2.5 py-1.5 text-left transition-all",
                                getCardTheme(group.id)
                              )}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate text-xs font-bold leading-tight">
                                    {group.name}
                                  </span>
                                  <span className="shrink-0 text-[10px] font-mono opacity-80">
                                    {group.startTime}–{group.endTime}
                                  </span>
                                </div>
                                {!isCompact && (
                                  <p className="mt-0.5 truncate text-[11px] opacity-85">
                                    {selectedDay === "week"
                                      ? `${group.roomName} • ${group.teacherName}`
                                      : viewMode === "room"
                                        ? group.teacherName
                                        : group.roomName}
                                  </p>
                                )}
                              </div>

                              {!isCompact && (
                                <div className="flex items-center justify-between gap-1 pt-0.5 text-[10px] opacity-90">
                                  <span className="truncate font-medium">
                                    {group.courseName}
                                  </span>
                                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/80 px-1.5 py-0.5 font-semibold text-foreground/90 dark:bg-white/15 dark:text-white">
                                    <Users className="h-2.5 w-2.5" />
                                    {group.studentsCount}/{group.roomCapacity}
                                  </span>
                                </div>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Yangi guruh yaratish modali */}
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
        initialValues={modalInitialValues}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}
