"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Copy,
  GripVertical,
  Loader2,
  Phone,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import type {
  LeadGroupOption,
  LeadItem,
  LeadStaffOption,
  LeadStatusType,
  LeadsPagePayload,
} from "@/lib/leads";

interface LeadsClientProps {
  data: LeadsPagePayload;
  userRole: string;
}

const KANBAN_COLUMNS: {
  id: LeadStatusType;
  title: string;
  accentClass: string;
  badgeClass: string;
}[] = [
  {
    id: "NEW",
    title: "Yangi",
    accentClass: "border-t-blue-500",
    badgeClass: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  },
  {
    id: "CONTACTED",
    title: "Bog'lanildi",
    accentClass: "border-t-amber-500",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  {
    id: "TRIAL",
    title: "Sinov darsi",
    accentClass: "border-t-violet-500",
    badgeClass: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
  {
    id: "CONVERTED",
    title: "O'quvchiga aylandi",
    accentClass: "border-t-emerald-500",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "LOST",
    title: "Rad etildi",
    accentClass: "border-t-rose-500",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  },
];

const LEAD_SOURCES = ["Instagram", "Telegram", "Tavsiya", "Boshqa"] as const;

const SOURCE_BADGE_CLASS: Record<string, string> = {
  Instagram:
    "border-pink-500/25 bg-pink-500/10 text-pink-700 dark:border-pink-400/25 dark:bg-pink-500/15 dark:text-pink-300",
  Telegram:
    "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-300",
  Tavsiya:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300",
  Boshqa:
    "border-slate-400/25 bg-slate-500/10 text-slate-600 dark:border-slate-500/30 dark:bg-slate-500/15 dark:text-slate-300",
};

export function LeadsClient({ data, userRole }: LeadsClientProps) {
  const router = useRouter();
  const [leads, setLeads] = useState<LeadItem[]>(data.leads);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<LeadStatusType | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [convertLead, setConvertLead] = useState<LeadItem | null>(null);

  const canConvertOrDelete = userRole !== "TEACHER";

  const leadsByStatus = useMemo(() => {
    const grouped: Record<LeadStatusType, LeadItem[]> = {
      NEW: [],
      CONTACTED: [],
      TRIAL: [],
      CONVERTED: [],
      LOST: [],
    };
    for (const lead of leads) {
      grouped[lead.status].push(lead);
    }
    return grouped;
  }, [leads]);

  const handleStatusMove = async (
    leadId: string,
    targetStatus: LeadStatusType
  ) => {
    const current = leads.find((l) => l.id === leadId);
    if (!current || current.status === targetStatus) return;

    const prevLeads = leads;
    setLeads((items) =>
      items.map((l) => (l.id === leadId ? { ...l, status: targetStatus } : l))
    );

    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });
      if (!res.ok) {
        setLeads(prevLeads);
        toast.error("Lid holatini o'zgartirishda xatolik");
      } else {
        const colTitle = KANBAN_COLUMNS.find((c) => c.id === targetStatus)?.title;
        toast.success(`Lid "${colTitle || targetStatus}" bosqichiga o'tkazildi`);
        router.refresh();
      }
    } catch {
      setLeads(prevLeads);
      toast.error("Server bilan aloqa uzildi");
    }
  };

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      toast.success(`Nusxalandi: ${phone}`);
    } catch {
      toast.error("Nusxalab bo'lmadi");
    }
  };

  const handleDelete = async (leadId: string) => {
    if (!canConvertOrDelete) return;
    const prevLeads = leads;
    setLeads((items) => items.filter((l) => l.id !== leadId));
    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: "DELETE" });
      if (!res.ok) {
        setLeads(prevLeads);
        toast.error("Lidni o'chirishda xatolik");
      } else {
        toast.success("Lid o'chirildi");
        router.refresh();
      }
    } catch {
      setLeads(prevLeads);
      toast.error("Server bilan aloqa uzildi");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Lidlar voronkasi"
        description={`Jami ${leads.length} ta lid • Kartalarni ustunlar orasida sudrab ko'chiring`}
        badge={<Badge variant="secondary">{data.branchName}</Badge>}
        actions={
          <Button onClick={() => setCreateOpen(true)} className="h-9 gap-1.5">
            <Plus className="h-4 w-4" />
            <span>Yangi lid</span>
          </Button>
        }
      />

      {/* 5-Column Kanban Board (snap-scroll on mobile/tablet, 5-col grid on xl+) */}
      <div className="overflow-x-auto snap-x snap-mandatory pb-3 xl:overflow-visible">
        <div className="flex gap-3 xl:grid xl:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => {
            const colLeads = leadsByStatus[col.id];
            const isOver = dragOverCol === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.id);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol(null);
                  const id = e.dataTransfer.getData("text/plain") || draggedId;
                  if (id) handleStatusMove(id, col.id);
                  setDraggedId(null);
                }}
                className={cn(
                  "flex min-h-[460px] w-[280px] shrink-0 snap-start flex-col rounded-xl border border-border border-t-4 bg-white/80 p-2.5 shadow-sm transition-colors sm:w-[300px] xl:w-auto dark:bg-[#131C31]/80",
                  col.accentClass,
                  isOver && "bg-[#F5B800]/10 ring-2 ring-[#0B2545]/30 dark:ring-[#3B82F6]/40"
                )}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-sm font-semibold">{col.title}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-semibold",
                      col.badgeClass
                    )}
                  >
                    {colLeads.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {colLeads.length === 0 ? (
                    <div className="flex h-24 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                      Bo&apos;sh
                    </div>
                  ) : (
                    colLeads.map((lead) => (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedId(lead.id);
                          e.dataTransfer.setData("text/plain", lead.id);
                        }}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverCol(null);
                        }}
                        className={cn(
                          "group rounded-lg border bg-card p-3 shadow-xs transition-all cursor-grab active:cursor-grabbing hover:border-primary/40",
                          draggedId === lead.id && "opacity-50"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
                            <p className="truncate text-sm font-semibold">
                              {lead.fullName}
                            </p>
                          </div>
                          {canConvertOrDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(lead.id)}
                              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                              aria-label="O'chirish"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground tabular-nums">
                            <Phone className="h-3 w-3 shrink-0" />
                            <span>{lead.phone}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyPhone(lead.phone)}
                            title="Telefonni nusxalash"
                            aria-label="Telefonni nusxalash"
                            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>

                        {lead.notes && (
                          <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                            {lead.notes}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                          {lead.source ? (
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] font-medium",
                                SOURCE_BADGE_CLASS[lead.source] ?? SOURCE_BADGE_CLASS.Boshqa
                              )}
                            >
                              {lead.source}
                            </Badge>
                          ) : (
                            <span />
                          )}
                          {lead.assignedToName && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <InitialsAvatar
                                name={lead.assignedToName}
                                size="sm"
                                className="h-4 w-4 text-[9px]"
                              />
                              <span className="truncate max-w-[90px]">
                                {lead.assignedToName}
                              </span>
                            </span>
                          )}
                        </div>

                        {/* Tezkor status almashtirish + O'quvchiga aylantirish */}
                        <div className="mt-2.5 space-y-1.5 border-t pt-2">
                          <Select
                            value={lead.status}
                            onValueChange={(val) => {
                              if (val && val !== lead.status) {
                                handleStatusMove(lead.id, val as LeadStatusType);
                              }
                            }}
                          >
                            <SelectTrigger size="sm" className="h-7 w-full text-[11px]">
                              <ArrowRight className="h-3 w-3 text-muted-foreground" />
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {KANBAN_COLUMNS.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          {canConvertOrDelete && lead.status !== "CONVERTED" && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => setConvertLead(lead)}
                              className="w-full gap-1 rounded-full border-emerald-600/40 text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white"
                            >
                              <UserCheck className="h-3 w-3" />
                              <span>O&apos;quvchiga aylantirish</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <CreateLeadModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        branchId={data.branchId}
        branchName={data.branchName}
        staff={data.staff}
        onCreated={(newLead) => {
          setLeads((prev) => [newLead, ...prev]);
          router.refresh();
        }}
      />

      <ConvertLeadModal
        lead={convertLead}
        onOpenChange={(open) => !open && setConvertLead(null)}
        groups={data.groups}
        onConverted={(leadId) => {
          setLeads((prev) =>
            prev.map((l) =>
              l.id === leadId ? { ...l, status: "CONVERTED" } : l
            )
          );
          router.refresh();
        }}
      />
    </div>
  );
}

function CreateLeadModal({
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
  staff: LeadStaffOption[];
  onCreated: (lead: LeadItem) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi lid qo&apos;shish</DialogTitle>
          <DialogDescription>
            {branchName} filiali uchun yangi murojaat (lid) kiriting.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CreateLeadForm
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

function CreateLeadForm({
  branchId,
  staff,
  onClose,
  onCreated,
}: {
  branchId: string;
  staff: LeadStaffOption[];
  onClose: () => void;
  onCreated: (lead: LeadItem) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+998");
  const [source, setSource] = useState<string>("Instagram");
  const [assignedToId, setAssignedToId] = useState("none");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const staffItems = useMemo(
    () => [
      { value: "none", label: "Tayinlanmagan" },
      ...staff.map((s) => ({ value: s.id, label: s.fullName })),
    ],
    [staff]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !phone.trim()) {
      setError("Ism-familiya va telefon majburiy");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          fullName: fullName.trim(),
          phone: phone.trim(),
          source,
          assignedToId: assignedToId === "none" ? null : assignedToId,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }

      onCreated({
        id: data.lead.id,
        fullName: data.lead.fullName,
        phone: data.lead.phone,
        source: data.lead.source,
        status: data.lead.status,
        notes: data.lead.notes,
        createdAt: data.lead.createdAt,
        assignedToId: data.lead.assignedToId,
        assignedToName: data.lead.assignedTo?.fullName ?? null,
      });
      onClose();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="ld-name">Ism-familiya</Label>
        <Input
          id="ld-name"
          placeholder="Masalan: Kamronbek Sobirov"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ld-phone">Telefon</Label>
          <Input
            id="ld-phone"
            placeholder="+998901234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Manba</Label>
          <Select value={source} onValueChange={(v) => v && setSource(v)}>
            <SelectTrigger className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEAD_SOURCES.map((src) => (
                <SelectItem key={src} value={src}>
                  {src}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Mas&apos;ul menejer</Label>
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
        <Label htmlFor="ld-notes">Izoh</Label>
        <Input
          id="ld-notes"
          placeholder="Qaysi kursga qiziqmoqda..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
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

function ConvertLeadModal({
  lead,
  onOpenChange,
  groups,
  onConverted,
}: {
  lead: LeadItem | null;
  onOpenChange: (open: boolean) => void;
  groups: LeadGroupOption[];
  onConverted: (leadId: string) => void;
}) {
  return (
    <Dialog open={Boolean(lead)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>O&apos;quvchiga aylantirish</DialogTitle>
          <DialogDescription>
            {lead
              ? `${lead.fullName} (${lead.phone}) dan yangi o'quvchi yaratiladi.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {lead && (
          <ConvertLeadForm
            lead={lead}
            groups={groups}
            onClose={() => onOpenChange(false)}
            onConverted={onConverted}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ConvertLeadForm({
  lead,
  groups,
  onClose,
  onConverted,
}: {
  lead: LeadItem;
  groups: LeadGroupOption[];
  onClose: () => void;
  onConverted: (leadId: string) => void;
}) {
  const [groupId, setGroupId] = useState("none");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const groupItems = useMemo(
    () => [
      { value: "none", label: "Guruhsiz (faqat o'quvchi yaratish)" },
      ...groups.map((g) => ({
        value: g.id,
        label: `${g.name} — ${g.courseName}`,
      })),
    ],
    [groups]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: groupId === "none" ? undefined : groupId,
          discountPercent:
            groupId === "none" ? 0 : Math.trunc(Number(discountPercent) || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xatolik yuz berdi");
        return;
      }
      onConverted(lead.id);
      onClose();
    } catch {
      setError("Server bilan aloqa uzildi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Guruhga biriktirish (ixtiyoriy)</Label>
        <Select
          items={groupItems}
          value={groupId}
          onValueChange={(v) => v && setGroupId(v)}
        >
          <SelectTrigger className="h-9 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {groupItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {groupId !== "none" && (
        <div className="space-y-1.5">
          <Label htmlFor="conv-disc">Chegirma (%)</Label>
          <Input
            id="conv-disc"
            type="number"
            min={0}
            max={100}
            value={discountPercent}
            onChange={(e) => setDiscountPercent(e.target.value)}
          />
        </div>
      )}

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
          <span>O&apos;quvchiga aylantirish</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
