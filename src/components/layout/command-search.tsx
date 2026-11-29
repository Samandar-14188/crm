"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  UsersRound,
  GraduationCap,
  Clock,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { InitialsAvatar } from "@/components/initials-avatar";
import { DAY_SHORT_MAP } from "@/lib/schedule-utils";

interface SearchStudentResult {
  id: string;
  fullName: string;
  phone: string;
  balance: number;
  status: string;
  branchName: string;
  groups: string[];
}

interface SearchGroupResult {
  id: string;
  name: string;
  courseName: string;
  teacherName: string;
  roomName: string;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
  studentsCount: number;
}

interface CommandSearchProps {
  activeBranchId: string;
}

export function CommandSearch({ activeBranchId }: CommandSearchProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<SearchStudentResult[]>([]);
  const [groups, setGroups] = useState<SearchGroupResult[]>([]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Debounced search fetch
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (activeBranchId) params.set("branchId", activeBranchId);

        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setStudents(data.students || []);
          setGroups(data.groups || []);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Search fetch error:", err);
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, activeBranchId]);

  const handleNavigate = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label="O'quvchilarni qidirish"
        className="h-9 w-9 shrink-0 justify-center rounded-lg border-border bg-[#F4F7FB] p-0 text-muted-foreground font-normal shadow-none hover:bg-[#E7EEF7] hover:text-foreground sm:w-full sm:max-w-md sm:justify-between sm:gap-2 sm:px-3 dark:border-[#1E293B] dark:bg-[#131C31] dark:hover:bg-[#1E293B]"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-4 w-4 shrink-0 text-[#0B2545]/75 dark:text-[#60A5FA]" />
          <span className="hidden truncate text-sm sm:inline">
            O&apos;quvchilarni qidirish...
          </span>
        </span>
        <kbd className="hidden md:inline-flex h-5 items-center gap-0.5 rounded border border-border bg-white px-1.5 font-mono text-[10px] font-semibold text-[#0B2545] dark:border-[#1E293B] dark:bg-[#0B1120] dark:text-slate-300">
          Ctrl+K
        </kbd>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-xl p-0 pt-1 gap-0 overflow-hidden"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Tezkor qidiruv</DialogTitle>
          </DialogHeader>

          <div className="flex items-center border-b border-border bg-muted/30 px-3.5">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-[#0B2545] dark:text-[#60A5FA]" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="O'quvchi ismi, telefon raqami yoki guruh nomini yozing..."
              className="h-12 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
            />
            {loading && (
              <Loader2 className="ml-2 h-4 w-4 animate-spin text-muted-foreground" />
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="ml-2 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:text-foreground"
            >
              ESC
            </button>
          </div>

          <div className="max-h-[380px] overflow-y-auto p-3 space-y-4">
            {/* Guruhlar */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <UsersRound className="h-3.5 w-3.5" />
                <span>Guruhlar ({groups.length})</span>
              </div>
              {groups.length === 0 ? (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  Mos guruh topilmadi
                </p>
              ) : (
                <div className="space-y-1">
                  {groups.map((group) => (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => handleNavigate(`/groups/${group.id}`)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{group.name}</span>
                          <Badge variant="secondary" className="text-[11px]">
                            {group.courseName}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {group.teacherName} • {group.roomName} •{" "}
                          {group.daysOfWeek
                            .map((d) => DAY_SHORT_MAP[d] ?? d)
                            .join(", ")}
                        </p>
                      </div>
                      <div className="ml-3 flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {group.startTime}–{group.endTime}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* O'quvchilar */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>O&apos;quvchilar ({students.length})</span>
              </div>
              {students.length === 0 ? (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  Mos o&apos;quvchi topilmadi
                </p>
              ) : (
                <div className="space-y-1">
                  {students.map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() =>
                        handleNavigate(
                          `/students?q=${encodeURIComponent(student.fullName)}`
                        )
                      }
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <InitialsAvatar name={student.fullName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {student.fullName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {student.phone}
                            {student.groups.length > 0
                              ? ` • ${student.groups.join(", ")}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`ml-3 shrink-0 text-xs font-medium ${
                          student.balance < 0
                            ? "text-destructive"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {student.balance.toLocaleString("uz-UZ")} so&apos;m
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
