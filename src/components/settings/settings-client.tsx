"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  BookOpen,
  Building2,
  Clock,
  CreditCard,
  DoorOpen,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { PhoneInput } from "@/components/ui/phone-input";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InitialsAvatar } from "@/components/initials-avatar";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SubscriptionTabSection } from "@/components/settings/subscription-tab";
import type {
  SettingsBranchItem,
  SettingsCourseItem,
  SettingsPagePayload,
} from "@/lib/settings";

type SettingsTab = "branches" | "rooms" | "courses" | "staff" | "subscription";

interface SettingsClientProps {
  data: SettingsPagePayload;
  userRole: string;
}

export function SettingsClient({ data, userRole }: SettingsClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTab>("branches");

  // Modals state
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<SettingsBranchItem | null>(
    null
  );
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<SettingsCourseItem | null>(
    null
  );
  const [deletingCourse, setDeletingCourse] = useState<SettingsCourseItem | null>(
    null
  );
  const [deletingCourseLoading, setDeletingCourseLoading] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);

  const handleDeleteCourse = async () => {
    if (!deletingCourse) return;
    setDeletingCourseLoading(true);
    try {
      const res = await fetch(`/api/settings/courses/${deletingCourse.id}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Kursni o'chirishda xatolik");
        return;
      }
      toast.success(result.message || "Kurs o'chirildi");
      setDeletingCourse(null);
      router.refresh();
    } catch {
      toast.error("Server bilan aloqa uzildi");
    } finally {
      setDeletingCourseLoading(false);
    }
  };

  const canManage = userRole !== "TEACHER";
  const isOwner = userRole === "OWNER";

  const tabs: {
    id: SettingsTab;
    label: string;
    icon: typeof Building2;
    count?: number;
    ownerOnly?: boolean;
  }[] = [
    {
      id: "branches",
      label: "Filiallar",
      icon: Building2,
      count: data.branches.length,
    },
    {
      id: "rooms",
      label: "Xonalar",
      icon: DoorOpen,
      count: data.rooms.length,
    },
    {
      id: "courses",
      label: "Kurslar",
      icon: BookOpen,
      count: data.courses.length,
    },
    ...(isOwner
      ? [
          {
            id: "staff" as const,
            label: "Xodimlar va O'qituvchilar",
            icon: Users,
            count: data.staff.length,
            ownerOnly: true,
          },
          {
            id: "subscription" as const,
            label: "Obuna va Tarif",
            icon: CreditCard,
            ownerOnly: true,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Sozlamalar"
        description="Filiallar, xonalar, kurslar va xodimlarni boshqarish"
        badge={<Badge variant="secondary">{data.tenantName}</Badge>}
      />

      {/* 5 Tabs Navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5 shadow-sm">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "text-white"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="settings-tab-pill"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-[#0B2545] shadow-xs dark:bg-[#2563EB]"
                />
              )}
              <Icon
                className={cn(
                  "relative z-10 h-4 w-4",
                  isActive && "text-[#F5B800] dark:text-white"
                )}
              />
              <span className="relative z-10">{tab.label}</span>
              {tab.ownerOnly && !isOwner ? (
                <Lock className="relative z-10 h-3 w-3 opacity-70" />
              ) : (
                tab.count !== undefined && (
                  <span
                    className={cn(
                      "relative z-10 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                      isActive
                        ? "bg-[#F5B800] text-[#0B2545] dark:bg-white/20 dark:text-white"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                )
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Filiallar */}
      {activeTab === "branches" && (
        <Card>
          <CardHeader className="border-b pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">
                Filiallar ({data.branches.length})
              </CardTitle>
              {canManage && (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingBranch(null);
                    setBranchModalOpen(true);
                  }}
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>Yangi filial</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {data.branches.map((branch) => (
              <div
                key={branch.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">{branch.name}</p>
                    {branch.id === data.activeBranchId && (
                      <Badge variant="default" className="text-[10px]">
                        Tanlangan
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {branch.address || "Manzil ko'rsatilmagan"}
                    {branch.phone ? ` • ${branch.phone}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="gap-1 font-mono">
                    <Clock className="h-3 w-3" />
                    {String(branch.workStartHour).padStart(2, "0")}:00–
                    {String(branch.workEndHour).padStart(2, "0")}:00
                  </Badge>
                  {canManage && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingBranch(branch);
                        setBranchModalOpen(true);
                      }}
                      className="h-7 gap-1 text-xs"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Tahrirlash</span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Tab 2: Xonalar */}
      {activeTab === "rooms" && (
        <Card>
          <CardHeader className="border-b pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Xonalar ({data.rooms.length})
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tanlangan filial: <strong>{data.activeBranchName}</strong>
                </p>
              </div>
              {canManage && data.activeBranchId && (
                <Button
                  size="sm"
                  onClick={() => setRoomModalOpen(true)}
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>Yangi xona</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4">
            {data.rooms.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Ushbu filialda hozircha xonalar yo&apos;q.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.rooms.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between rounded-lg border p-3.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <DoorOpen className="h-4 w-4" />
                      </div>
                      <span className="font-medium">{room.name}</span>
                    </div>
                    <Badge variant="outline">{room.capacity} o&apos;rin</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 3: Kurslar */}
      {activeTab === "courses" && (
        <Card>
          <CardHeader className="border-b pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Kurslar ({data.courses.length})
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tanlangan filial: <strong>{data.activeBranchName}</strong>
                </p>
              </div>
              {canManage && data.activeBranchId && (
                <Button
                  size="sm"
                  onClick={() => setCourseModalOpen(true)}
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>Yangi kurs</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {data.courses.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Ushbu filialda hozircha kurslar yo&apos;q.
              </p>
            ) : (
              <div className="divide-y">
                {data.courses.map((course) => (
                  <div
                    key={course.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="font-semibold">{course.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Oyiga {course.lessonsPerMonth} ta dars •{" "}
                        {course.durationMinutes} daqiqa
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-semibold text-sm">
                          {formatMoney(course.price)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          1 dars:{" "}
                          {formatMoney(
                            course.price / Math.max(1, course.lessonsPerMonth)
                          )}
                        </p>
                      </div>
                      {canManage && (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title="Kursni tahrirlash"
                            onClick={() => {
                              setEditingCourse(course);
                              setCourseModalOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive"
                            title="Kursni o'chirish"
                            onClick={() => setDeletingCourse(course)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 4: Xodimlar va O'qituvchilar (Faqat OWNER) */}
      {activeTab === "staff" && (
        <Card>
          <CardHeader className="border-b pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Xodimlar va O&apos;qituvchilar
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Faqat markaz egasi (OWNER) uchun
                </p>
              </div>
              {isOwner && (
                <Button
                  size="sm"
                  onClick={() => setStaffModalOpen(true)}
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>Yangi xodim</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {!isOwner ? (
              <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Lock className="h-5 w-5" />
                </div>
                <p className="font-medium">Ruxsat cheklangan</p>
                <p className="text-sm text-muted-foreground max-w-md">
                  Xodimlar va o&apos;qituvchilarni ko&apos;rish hamda
                  qo&apos;shish huquqi faqat markaz egasi (OWNER) ga berilgan.
                </p>
              </div>
            ) : data.staff.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Xodimlar topilmadi.
              </p>
            ) : (
              <div className="divide-y">
                {data.staff.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div className="flex items-center gap-3">
                      <InitialsAvatar name={member.fullName} size="sm" />
                      <div>
                        <p className="font-medium">{member.fullName}</p>
                        <p className="text-xs text-muted-foreground font-mono">
                          {member.phone}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {member.branchName && (
                        <Badge variant="secondary">{member.branchName}</Badge>
                      )}
                      {member.salaryPercent !== null && (
                        <Badge variant="outline">
                          Ulush: {member.salaryPercent}%
                        </Badge>
                      )}
                      {member.fixedSalary !== null && (
                        <Badge variant="outline">
                          Oylik: {formatMoney(member.fixedSalary)}
                        </Badge>
                      )}
                      <Badge
                        variant={
                          member.role === "OWNER" ? "default" : "outline"
                        }
                      >
                        {member.role === "SUPER_ADMIN"
                          ? "Platforma egasi"
                          : member.role === "OWNER"
                            ? "Direktor"
                            : member.role === "ADMIN"
                              ? "Administrator"
                              : member.role === "TEACHER"
                                ? "O'qituvchi"
                                : member.role}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 5: Obuna va Tarif (Faqat OWNER) */}
      {activeTab === "subscription" && isOwner && data.subscription && (
        <SubscriptionTabSection
          tenantName={data.tenantName}
          subscription={data.subscription}
        />
      )}

      {/* Modals */}
      <BranchModal
        open={branchModalOpen}
        onOpenChange={setBranchModalOpen}
        branch={editingBranch}
        onSaved={() => router.refresh()}
      />

      <RoomModal
        open={roomModalOpen}
        onOpenChange={setRoomModalOpen}
        branchId={data.activeBranchId}
        branchName={data.activeBranchName}
        onSaved={() => router.refresh()}
      />

      <CourseModal
        open={courseModalOpen}
        onOpenChange={(open) => {
          setCourseModalOpen(open);
          if (!open) setEditingCourse(null);
        }}
        branchId={data.activeBranchId}
        branchName={data.activeBranchName}
        course={editingCourse}
        onSaved={() => router.refresh()}
      />

      <Dialog
        open={Boolean(deletingCourse)}
        onOpenChange={(open) => !open && setDeletingCourse(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Kursni o&apos;chirish</DialogTitle>
            <DialogDescription>
              <strong>{deletingCourse?.name}</strong> kursini o&apos;chirmoqchimisiz? Agar kursga biriktirilgan guruhlar bo&apos;lsa, o&apos;chirishga ruxsat berilmaydi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingCourse(null)}
              disabled={deletingCourseLoading}
            >
              Bekor qilish
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteCourse}
              disabled={deletingCourseLoading}
            >
              {deletingCourseLoading ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  O&apos;chirilmoqda...
                </>
              ) : (
                "O'chirish"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isOwner && (
        <StaffModal
          open={staffModalOpen}
          onOpenChange={setStaffModalOpen}
          branches={data.branches}
          activeBranchId={data.activeBranchId}
          onSaved={() => router.refresh()}
        />
      )}
    </div>
  );
}

/* ---------------- Branch Modal ---------------- */
function BranchModal({
  open,
  onOpenChange,
  branch,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branch: SettingsBranchItem | null;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {branch ? "Filialni tahrirlash" : "Yangi filial qo'shish"}
          </DialogTitle>
          <DialogDescription>
            Filial nomi, manzili va ish vaqtini kiriting.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <BranchForm
            branch={branch}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function BranchForm({
  branch,
  onClose,
  onSaved,
}: {
  branch: SettingsBranchItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(branch?.name || "");
  const [address, setAddress] = useState(branch?.address || "");
  const [phone, setPhone] = useState(branch?.phone || "");
  const [workStartHour, setWorkStartHour] = useState(
    String(branch?.workStartHour ?? 8)
  );
  const [workEndHour, setWorkEndHour] = useState(
    String(branch?.workEndHour ?? 22)
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const url = branch
        ? `/api/settings/branches/${branch.id}`
        : "/api/settings/branches";
      const res = await fetch(url, {
        method: branch ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim() || null,
          phone: phone.trim() || null,
          workStartHour: Number(workStartHour),
          workEndHour: Number(workEndHour),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      onClose();
      onSaved();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="br-name">Filial nomi</Label>
        <Input
          id="br-name"
          placeholder="Masalan: Sergeli filiali"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="br-addr">Manzil</Label>
        <Input
          id="br-addr"
          placeholder="Toshkent, Sergeli tumani..."
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="br-phone">Telefon</Label>
        <Input
          id="br-phone"
          placeholder="+99871..."
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="br-start">Ish boshlanishi (soat)</Label>
          <Input
            id="br-start"
            type="number"
            min={0}
            max={23}
            value={workStartHour}
            onChange={(e) => setWorkStartHour(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="br-end">Ish tugashi (soat)</Label>
          <Input
            id="br-end"
            type="number"
            min={1}
            max={24}
            value={workEndHour}
            onChange={(e) => setWorkEndHour(e.target.value)}
            required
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

/* ---------------- Room Modal ---------------- */
function RoomModal({
  open,
  onOpenChange,
  branchId,
  branchName,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  branchName: string;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi xona qo&apos;shish</DialogTitle>
          <DialogDescription>
            {branchName} filiali uchun yangi o&apos;quv xonasi
          </DialogDescription>
        </DialogHeader>
        {open && (
          <RoomForm
            branchId={branchId}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function RoomForm({
  branchId,
  onClose,
  onSaved,
}: {
  branchId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("15");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/settings/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          name: name.trim(),
          capacity: Number(capacity),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      onClose();
      onSaved();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="rm-name">Xona nomi</Label>
        <Input
          id="rm-name"
          placeholder="Masalan: 300-xona"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rm-cap">Sig&apos;imi (o&apos;quvchi soni)</Label>
        <Input
          id="rm-cap"
          type="number"
          min={1}
          max={500}
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          required
        />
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

/* ---------------- Course Modal ---------------- */
function CourseModal({
  open,
  onOpenChange,
  branchId,
  branchName,
  course,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  branchName: string;
  course: SettingsCourseItem | null;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {course ? "Kursni tahrirlash" : "Yangi kurs yaratish"}
          </DialogTitle>
          <DialogDescription>
            {branchName} filiali uchun kurs parametrlari
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CourseForm
            key={course?.id ?? "new"}
            branchId={branchId}
            course={course}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CourseForm({
  branchId,
  course,
  onClose,
  onSaved,
}: {
  branchId: string;
  course: SettingsCourseItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(course);
  const [name, setName] = useState(course?.name ?? "");
  const [price, setPrice] = useState(
    course ? String(course.price) : "600000"
  );
  const [lessonsPerMonth, setLessonsPerMonth] = useState(
    course ? String(course.lessonsPerMonth) : "12"
  );
  const [durationMinutes, setDurationMinutes] = useState(
    course ? String(course.durationMinutes) : "90"
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        isEdit ? `/api/settings/courses/${course!.id}` : "/api/settings/courses",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(isEdit ? {} : { branchId }),
            name: name.trim(),
            price: Number(price),
            lessonsPerMonth: Number(lessonsPerMonth),
            durationMinutes: Number(durationMinutes),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      toast.success(isEdit ? "Kurs yangilandi" : "Yangi kurs yaratildi");
      onClose();
      onSaved();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="cr-name">Kurs nomi</Label>
        <Input
          id="cr-name"
          placeholder="Masalan: General English"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cr-price">Oylik narxi (so&apos;m)</Label>
        <MoneyInput
          id="cr-price"
          value={price}
          onChange={setPrice}
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="cr-lessons">Darslar soni (oyiga)</Label>
          <Input
            id="cr-lessons"
            type="number"
            min={1}
            max={60}
            value={lessonsPerMonth}
            onChange={(e) => setLessonsPerMonth(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cr-dur">Davomiyligi (daq)</Label>
          <Input
            id="cr-dur"
            type="number"
            min={15}
            max={360}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            required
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

/* ---------------- Staff Modal (OWNER only) ---------------- */
function StaffModal({
  open,
  onOpenChange,
  branches,
  activeBranchId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: SettingsBranchItem[];
  activeBranchId: string;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi xodim qo&apos;shish</DialogTitle>
          <DialogDescription>
            ADMIN yoki TEACHER akkauntini yarating.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <StaffForm
            branches={branches}
            activeBranchId={activeBranchId}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function StaffForm({
  branches,
  activeBranchId,
  onClose,
  onSaved,
}: {
  branches: SettingsBranchItem[];
  activeBranchId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+998");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "TEACHER">("TEACHER");
  const [branchId, setBranchId] = useState(
    activeBranchId || branches[0]?.id || "all"
  );
  const [salaryPercent, setSalaryPercent] = useState("40");
  const [fixedSalary, setFixedSalary] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const branchItems = useMemo(
    () => [
      { value: "all", label: "Barcha filiallar" },
      ...branches.map((b) => ({ value: b.id, label: b.name })),
    ],
    [branches]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/settings/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          password,
          role,
          branchId: branchId === "all" ? null : branchId,
          salaryPercent:
            role === "TEACHER" && salaryPercent !== ""
              ? Number(salaryPercent)
              : null,
          fixedSalary: fixedSalary !== "" ? Number(fixedSalary) : null,
          birthDate: birthDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      onClose();
      onSaved();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="stf-name">Ism-familiya</Label>
        <Input
          id="stf-name"
          placeholder="Masalan: Dilshod Rahimov"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="stf-phone">Telefon</Label>
          <PhoneInput
            id="stf-phone"
            value={phone}
            onChange={setPhone}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="stf-pass">Parol (min 6 belgi)</Label>
          <Input
            id="stf-pass"
            type="password"
            placeholder="••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Roli</Label>
          <Select
            items={[
              { value: "TEACHER", label: "O'qituvchi" },
              { value: "ADMIN", label: "Administrator" },
            ]}
            value={role}
            onValueChange={(v) => v && setRole(v as "ADMIN" | "TEACHER")}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TEACHER">O&apos;qituvchi</SelectItem>
              <SelectItem value="ADMIN">Administrator</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Filial</Label>
          <Select
            items={branchItems}
            value={branchId}
            onValueChange={(v) => v && setBranchId(v)}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {branchItems.map((b) => (
                <SelectItem key={b.value} value={b.value}>
                  {b.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="stf-birth">Tug&apos;ilgan sana (ixtiyoriy)</Label>
        <Input
          id="stf-birth"
          type="date"
          value={birthDate}
          onChange={(e) => setBirthDate(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {role === "TEACHER" && (
          <div className="space-y-1.5">
            <Label htmlFor="stf-pct">O&apos;qituvchi ulushi (%)</Label>
            <Input
              id="stf-pct"
              type="number"
              min={0}
              max={100}
              value={salaryPercent}
              onChange={(e) => setSalaryPercent(e.target.value)}
            />
          </div>
        )}
        <div className={cn("space-y-1.5", role !== "TEACHER" && "col-span-2")}>
          <Label htmlFor="stf-sal">Oylik maosh (ixtiyoriy)</Label>
          <Input
            id="stf-sal"
            type="number"
            min={0}
            placeholder="3000000"
            value={fixedSalary}
            onChange={(e) => setFixedSalary(e.target.value)}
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
