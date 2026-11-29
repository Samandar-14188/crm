"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Calendar,
  Check,
  CheckSquare,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InitialsAvatar } from "@/components/initials-avatar";
import { cn } from "@/lib/utils";
import type { TaskStaffOption, TasksPagePayload } from "@/lib/tasks";

type TaskFilter = "ACTIVE" | "DONE" | "ALL";

interface TasksClientProps {
  data: TasksPagePayload;
  userRole: string;
}

function formatDueDate(iso: string): string {
  return new Intl.DateTimeFormat("uz-UZ", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

export function TasksClient({ data, userRole }: TasksClientProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<TaskFilter>("ACTIVE");
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const canDelete = userRole !== "TEACHER";

  const activeCount = useMemo(
    () => data.tasks.filter((t) => !t.isDone).length,
    [data.tasks]
  );
  const doneCount = data.tasks.length - activeCount;

  const filteredTasks = useMemo(() => {
    if (filter === "ACTIVE") return data.tasks.filter((t) => !t.isDone);
    if (filter === "DONE") return data.tasks.filter((t) => t.isDone);
    return data.tasks;
  }, [data.tasks, filter]);

  const handleToggleDone = async (taskId: string, nextDone: boolean) => {
    setBusyId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDone: nextDone }),
      });
      if (res.ok) {
        toast.success(nextDone ? "Topshiriq bajarildi" : "Topshiriq faol holatga qaytarildi");
        router.refresh();
      } else {
        toast.error("Topshiriqni yangilashda xatolik");
      }
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (taskId: string) => {
    setBusyId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Topshiriq o'chirildi");
        router.refresh();
      } else {
        toast.error("Topshiriqni o'chirishda xatolik");
      }
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Topshiriqlar"
        description={`${activeCount} ta faol • ${doneCount} ta bajarilgan`}
        badge={<Badge variant="secondary">{data.branchName}</Badge>}
        actions={
          <Button onClick={() => setCreateOpen(true)} className="h-9 gap-1.5">
            <Plus className="h-4 w-4" />
            <span>Yangi topshiriq</span>
          </Button>
        }
      />

      {/* Filter Tabs */}
      <div className="inline-flex rounded-xl border border-border bg-card p-1 text-sm shadow-2xs">
        {(
          [
            { id: "ACTIVE", label: "Faol", count: activeCount },
            { id: "DONE", label: "Bajarilgan", count: doneCount },
            { id: "ALL", label: "Barchasi", count: data.tasks.length },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              filter === tab.id
                ? "text-white"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {filter === tab.id && (
              <motion.span
                layoutId="tasks-tab-pill"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[#0B2545] shadow-xs dark:bg-[#2563EB]"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            <span
              className={cn(
                "relative z-10 rounded-full px-1.5 py-0.5 text-[10px]",
                filter === tab.id
                  ? "bg-[#F5B800] text-[#0B2545] dark:bg-white/20 dark:text-white"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tasks List */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckSquare className="h-4 w-4 text-primary" />
            <span>Vazifalar ro&apos;yxati ({filteredTasks.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filteredTasks.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CheckSquare}
                title="Topshiriqlar yo'q"
                description="Ushbu bo'limda hozircha bironta vazifa mavjud emas."
                actionLabel="Yangi topshiriq"
                onAction={() => setCreateOpen(true)}
              />
            </div>
          ) : (
            <div className="divide-y">
              {filteredTasks.map((task) => {
                const isOverdue =
                  !task.isDone &&
                  task.dueDate !== null &&
                  new Date(task.dueDate).getTime() < nowMs;

                return (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-muted/20"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={busyId === task.id}
                        onClick={() => handleToggleDone(task.id, !task.isDone)}
                        aria-label={
                          task.isDone
                            ? "Faol holatga qaytarish"
                            : "Bajarilgan deb belgilash"
                        }
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                          task.isDone
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-input bg-background hover:border-primary"
                        )}
                      >
                        {task.isDone && <Check className="h-3.5 w-3.5" />}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <p
                          className={cn(
                            "font-medium leading-snug",
                            task.isDone && "line-through text-muted-foreground"
                          )}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {task.assignedToName && (
                        <div className="inline-flex items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-0.5 text-xs">
                          <InitialsAvatar
                            name={task.assignedToName}
                            size="sm"
                            className="h-5 w-5 text-[10px]"
                          />
                          <span>{task.assignedToName}</span>
                        </div>
                      )}

                      {task.dueDate && (
                        <Badge
                          variant={isOverdue ? "destructive" : "outline"}
                          className="gap-1 font-mono text-[11px]"
                        >
                          <Calendar className="h-3 w-3" />
                          {formatDueDate(task.dueDate)}
                        </Badge>
                      )}

                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={busyId === task.id}
                          onClick={() => handleDelete(task.id)}
                          aria-label="Topshiriqni o'chirish"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <CreateTaskModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        branchId={data.branchId}
        branchName={data.branchName}
        staff={data.staff}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}

function CreateTaskModal({
  open,
  onOpenChange,
  branchId,
  branchName,
  staff,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  branchName: string;
  staff: TaskStaffOption[];
  onCreated: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi topshiriq</DialogTitle>
          <DialogDescription>
            {branchName} xodimlari uchun vazifa yarating.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CreateTaskForm
            branchId={branchId}
            staff={staff}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreateTaskForm({
  branchId,
  staff,
  onClose,
  onCreated,
}: {
  branchId: string;
  staff: TaskStaffOption[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedToId, setAssignedToId] = useState("none");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const staffItems = useMemo(
    () => [
      { value: "none", label: "Tayinlanmagan" },
      ...staff.map((s) => ({
        value: s.id,
        label: `${s.fullName} (${s.role})`,
      })),
    ],
    [staff]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Topshiriq sarlavhasini kiriting");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          title: title.trim(),
          description: description.trim() || null,
          assignedToId: assignedToId === "none" ? null : assignedToId,
          dueDate: dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      onClose();
      onCreated();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="tsk-title">Sarlavha</Label>
        <Input
          id="tsk-title"
          placeholder="Masalan: Qarzdor ota-onalarga qo'ng'iroq qilish"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tsk-desc">Tavsif (ixtiyoriy)</Label>
        <Input
          id="tsk-desc"
          placeholder="Qo'shimcha izoh..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Mas&apos;ul xodim</Label>
          <Select
            items={staffItems}
            value={assignedToId}
            onValueChange={(v) => v && setAssignedToId(v)}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {staffItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tsk-due">Muddat (ixtiyoriy)</Label>
          <Input
            id="tsk-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={onClose}
          disabled={submitting}
        >
          Bekor qilish
        </Button>
        <Button
          type="submit"
          className="w-full sm:w-auto font-semibold"
          disabled={submitting}
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Saqlash</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
