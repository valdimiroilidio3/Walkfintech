import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

export const WALK_ICON_NAMES = [
  "home",
  "cards",
  "transfers",
  "activity",
  "accounts",
  "fx",
  "security",
  "notifications",
  "profile",
  "settings",
  "help",
  "card-lock",
  "card-unlock",
] as const;

export type WalkIconName = (typeof WALK_ICON_NAMES)[number];

export const WALK_ICON_CATALOG_META: Record<
  WalkIconName,
  { label: string; category: "navegacao" | "financas" | "seguranca" }
> = {
  home: { label: "Início / Dashboard", category: "navegacao" },
  cards: { label: "Cartões", category: "financas" },
  transfers: { label: "Transferências", category: "financas" },
  activity: { label: "Movimentos e histórico", category: "financas" },
  accounts: { label: "Contas e saldos", category: "financas" },
  fx: { label: "Câmbio e moedas", category: "financas" },
  security: { label: "Segurança", category: "seguranca" },
  notifications: { label: "Notificações", category: "navegacao" },
  profile: { label: "Perfil", category: "navegacao" },
  settings: { label: "Definições", category: "navegacao" },
  help: { label: "Ajuda", category: "navegacao" },
  "card-lock": { label: "Bloqueio de cartão", category: "seguranca" },
  "card-unlock": { label: "Desbloqueio de cartão", category: "seguranca" },
};

export interface WalkIconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: WalkIconName;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

/**
 * Original WALK Functional Icon Family.
 * Unified 24x24 optical grid, 1.75px default stroke weight, crisp rounded joints,
 * and subtle geometric accents derived from the WALK kinetic brand language.
 * Works cleanly in monochrome (`currentColor`) on both light and dark surfaces.
 */
export function WalkIcon({
  name,
  size = 20,
  strokeWidth = 1.75,
  className,
  label,
  ...rest
}: WalkIconProps) {
  const ariaProps = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      {...ariaProps}
      {...rest}
    >
      {name === "home" && (
        <>
          <path d="M4 10.5L12 4L20 10.5" />
          <path d="M6.2 9.2V19a1.5 1.5 0 0 0 1.5 1.5h8.6a1.5 1.5 0 0 0 1.5-1.5V9.2" />
          <path d="M10 20.5v-5a2 2 0 0 1 4 0v5" />
        </>
      )}

      {name === "cards" && (
        <>
          <rect x="2.75" y="5.5" width="18.5" height="13" rx="2.75" />
          <path d="M2.75 10.2h18.5" />
          <rect x="6" y="13.2" width="3.5" height="2.4" rx="0.6" />
          <path d="M14.5 14.5h3.5" />
        </>
      )}

      {name === "transfers" && (
        <>
          <path d="M4.5 8.5h13.5" />
          <path d="M14.2 5l4 3.5-4 3.5" />
          <path d="M19.5 15.5H6" />
          <path d="M9.8 12l-4 3.5 4 3.5" />
        </>
      )}

      {name === "activity" && (
        <>
          <path d="M4 6.5h11" />
          <path d="M4 12h16" />
          <path d="M4 17.5h8.5" />
          <circle cx="18.5" cy="6.5" r="1.6" fill="currentColor" stroke="none" />
          <path d="M15.8 17.5l2.2 2 3.5-3.8" />
        </>
      )}

      {name === "accounts" && (
        <>
          <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" />
          <path d="M14.5 10.25H20v3.5h-5.5a1.75 1.75 0 0 1 0-3.5Z" />
          <circle cx="15.2" cy="12" r="0.85" fill="currentColor" stroke="none" />
        </>
      )}

      {name === "fx" && (
        <>
          <path d="M6.2 9.2A6.8 6.8 0 0 1 17.6 6.8" />
          <path d="M15 4.6l3 2.3-2.9 2.3" />
          <path d="M17.8 14.8a6.8 6.8 0 0 1-11.4 2.4" />
          <path d="M9 19.4l-3-2.3 2.9-2.3" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </>
      )}

      {name === "security" && (
        <>
          <path d="M12 3.2L19 6.2v5.4c0 4.6-2.9 7.8-7 9.2-4.1-1.4-7-4.6-7-9.2V6.2L12 3.2Z" />
          <path d="M9.2 12.1l2 2 3.8-4" />
        </>
      )}

      {name === "notifications" && (
        <>
          <path d="M18 15.8H6c1.2-1.2 1.8-2.8 1.8-4.8a4.2 4.2 0 1 1 8.4 0c0 2 .6 3.6 1.8 4.8Z" />
          <path d="M10.2 18.8a2 2 0 0 0 3.6 0" />
          <circle cx="17.8" cy="6.2" r="1.6" fill="currentColor" stroke="none" />
        </>
      )}

      {name === "profile" && (
        <>
          <circle cx="12" cy="8.3" r="3.4" />
          <path d="M5.2 19.6a7.2 7.2 0 0 1 13.6 0" />
        </>
      )}

      {name === "settings" && (
        <>
          <path d="M12 3.6l1.7 1.3 2.2-.2 1 2 1.9 1.2-.2 2.2 1.2 1.9-1.2 1.9.2 2.2-1.9 1.2-1 2-2.2-.2L12 20.4l-1.7-1.3-2.2.2-1-2-1.9-1.2.2-2.2-1.2-1.9 1.2-1.9-.2-2.2 1.9-1.2 1-2 2.2.2L12 3.6Z" />
          <circle cx="12" cy="12" r="2.7" />
        </>
      )}

      {name === "help" && (
        <>
          <circle cx="12" cy="12" r="8.6" />
          <path d="M9.7 9.5a2.4 2.4 0 0 1 4.4 1.2c0 1.4-2.1 1.8-2.1 3.1" />
          <circle cx="12" cy="16.8" r="0.95" fill="currentColor" stroke="none" />
        </>
      )}

      {name === "card-lock" && (
        <>
          <path d="M12.5 18.5H5.2A2.4 2.4 0 0 1 2.8 16V8a2.4 2.4 0 0 1 2.4-2.5h13.6A2.4 2.4 0 0 1 21.2 8v2.2" />
          <path d="M2.8 10h18.4" />
          <rect x="14.5" y="14.2" width="6.7" height="5.3" rx="1.4" />
          <path d="M16.1 14.2v-1.4a1.75 1.75 0 0 1 3.5 0v1.4" />
        </>
      )}

      {name === "card-unlock" && (
        <>
          <path d="M12.5 18.5H5.2A2.4 2.4 0 0 1 2.8 16V8a2.4 2.4 0 0 1 2.4-2.5h13.6A2.4 2.4 0 0 1 21.2 8v2.2" />
          <path d="M2.8 10h18.4" />
          <rect x="14.5" y="14.2" width="6.7" height="5.3" rx="1.4" />
          <path d="M16.1 14.2v-1.6a1.8 1.8 0 0 1 3.4-.7" />
        </>
      )}
    </svg>
  );
}
