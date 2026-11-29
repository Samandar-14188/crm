"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BranchItem } from "@/lib/branch";

interface BranchSwitcherProps {
  branches: BranchItem[];
  activeBranchId: string;
  userRole?: string;
}

export function BranchSwitcher({
  branches,
  activeBranchId,
  userRole,
}: BranchSwitcherProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(activeBranchId);
  const [isPending, startTransition] = useTransition();

  if (branches.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">Filial yo&apos;q</span>
    );
  }

  if (userRole === "TEACHER" && branches.length === 1) {
    return (
      <div className="flex h-9 items-center gap-1.5 sm:gap-2 rounded-md border border-border bg-[#F4F7FB] px-3 text-sm font-medium text-[#0B2545] dark:border-[#1E293B] dark:bg-[#131C31] dark:text-slate-100">
        <Building className="h-4 w-4 shrink-0 text-[#0B2545] dark:text-[#60A5FA]" />
        <span className="truncate max-w-[165px] sm:max-w-none">
          {branches[0].name}
        </span>
      </div>
    );
  }

  const branchItems = branches.map((b) => ({
    value: b.id,
    label: b.name,
  }));

  const handleBranchChange = async (value: string | null) => {
    if (!value || value === selectedId) return;
    const prev = selectedId;
    setSelectedId(value);

    try {
      const res = await fetch("/api/branches/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId: value }),
      });

      if (!res.ok) {
        setSelectedId(prev);
        return;
      }

      startTransition(() => {
        router.refresh();
      });
    } catch {
      setSelectedId(prev);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Select
        items={branchItems}
        value={selectedId}
        onValueChange={handleBranchChange}
        disabled={isPending}
      >
        <SelectTrigger
          className="h-9 min-w-[130px] max-w-[165px] sm:min-w-[175px] sm:max-w-none border-border bg-[#F4F7FB] font-medium text-[#0B2545] dark:border-[#1E293B] dark:bg-[#131C31] dark:text-slate-100"
          aria-label="Filialni tanlash"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 truncate">
            <Building className="h-4 w-4 shrink-0 text-[#0B2545] dark:text-[#60A5FA]" />
            <SelectValue placeholder="Filial tanlang" />
          </div>
        </SelectTrigger>
        <SelectContent align="start">
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
