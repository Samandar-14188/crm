"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface PhoneInputProps
  extends Omit<
    React.ComponentProps<"input">,
    "value" | "onChange" | "type" | "inputMode"
  > {
  value: string;
  onChange: (cleanValue: string) => void;
}

function extractLocalDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("998")) {
    return digits.slice(3, 12);
  }
  return digits.slice(0, 9);
}

function formatUzPhone(localDigits: string): string {
  if (!localDigits) return "+998 ";
  const parts: string[] = [];
  if (localDigits.length > 0) parts.push(localDigits.slice(0, 2));
  if (localDigits.length > 2) parts.push(localDigits.slice(2, 5));
  if (localDigits.length > 5) parts.push(localDigits.slice(5, 7));
  if (localDigits.length > 7) parts.push(localDigits.slice(7, 9));
  return `+998 ${parts.join(" ")}`;
}

/**
 * O'zbekiston telefon raqami uchun aqlli input:
 * `+998 ` avtomatik turadi, UI da `+998 90 123 45 67` ko'rinishida formatlanadi,
 * onChange esa backend uchun toza `+998901234567` (bo'sh bo'lsa `""`) qaytaradi.
 */
export function PhoneInput({
  value,
  onChange,
  className,
  placeholder = "+998 90 123 45 67",
  ...props
}: PhoneInputProps) {
  const localDigits = extractLocalDigits(value || "");
  const displayValue = formatUzPhone(localDigits);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const digits = raw.replace(/\D/g, "");

    // Agar foydalanuvchi "+998 " prefiksini qisman o'chirsa, bo'sh holatga qaytaramiz
    if (digits.length <= 3 && digits === "998".slice(0, digits.length)) {
      onChange("");
      return;
    }

    const nextLocal = extractLocalDigits(raw);
    onChange(nextLocal ? `+998${nextLocal}` : "");
  };

  return (
    <Input
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      className={cn("tabular-nums", className)}
      {...props}
    />
  );
}
