"use client";

import { cn } from "@/lib/utils";
import { getInitials, getAvatarColor } from "@/lib/initials";

interface InitialsAvatarProps {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
};

export function InitialsAvatar({
  name,
  size = "md",
  className,
}: InitialsAvatarProps) {
  const initials = getInitials(name);
  const color = getAvatarColor(name);

  return (
    <div
      className={cn(
        "inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0",
        sizeClasses[size],
        color,
        className
      )}
      title={name}
    >
      {initials}
    </div>
  );
}
