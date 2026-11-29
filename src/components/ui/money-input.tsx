"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface MoneyInputProps
  extends Omit<
    React.ComponentProps<"input">,
    "value" | "onChange" | "type" | "inputMode"
  > {
  value: string | number;
  onChange: (cleanValue: string) => void;
}

function formatThousands(raw: string | number): string {
  const str = String(raw ?? "").replace(/\D/g, "");
  if (!str) return "";
  return str.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/**
 * Pul va narxlar uchun aqlli input:
 * UI da `500 000` ko'rinishida 3 talab bo'sh joy bilan ajratadi,
 * onChange esa backend uchun sof raqam satrini (`500000`) qaytaradi.
 */
export function MoneyInput({
  value,
  onChange,
  className,
  placeholder = "500 000",
  ...props
}: MoneyInputProps) {
  const displayValue = formatThousands(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "");
    onChange(digits);
  };

  return (
    <Input
      type="text"
      inputMode="numeric"
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      className={cn("tabular-nums", className)}
      {...props}
    />
  );
}
