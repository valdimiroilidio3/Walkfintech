"use client";

import { cn, getInitials } from "@/lib/utils";

interface UserAvatarProps {
  fullName: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

export function UserAvatar({
  fullName,
  avatarUrl,
  size = "md",
  className,
}: UserAvatarProps) {
  const sizes = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-9 w-9 text-xs",
    lg: "h-14 w-14 text-base",
    xl: "h-20 w-20 text-xl",
  };

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={`Fotografia de perfil de ${fullName}`}
        className={cn(
          "shrink-0 rounded-full object-cover border border-walk-border bg-walk-surface-alt",
          sizes[size],
          className
        )}
      />
    );
  }

  return (
    <span
      aria-label={`Avatar de ${fullName}`}
      className={cn(
        "shrink-0 rounded-full bg-walk-forest text-white font-bold flex items-center justify-center tracking-tight select-none ring-1 ring-walk-forest/15",
        sizes[size],
        className
      )}
    >
      {getInitials(fullName)}
    </span>
  );
}
