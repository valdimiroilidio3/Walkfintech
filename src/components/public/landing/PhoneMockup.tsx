import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PhoneMockupProps {
  children: ReactNode;
  ariaLabel: string;
  elevation?: "front" | "rear";
  className?: string;
}

/**
 * Reusable realistic smartphone hardware shell with thin dark obsidian-titanium
 * bezel, discreet emerald-tinted specular rim, Dynamic Island notch, and soft
 * layered shadow. Built in pure HTML/CSS — zero external image dependencies.
 */
export function PhoneMockup({
  children,
  ariaLabel,
  elevation = "front",
  className,
}: PhoneMockupProps) {
  const isFront = elevation === "front";

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn(
        "relative select-none rounded-[38px] p-[7px] transition-shadow duration-300",
        isFront
          ? "bg-gradient-to-b from-[#233E33] via-[#0B1612] to-[#040907] shadow-[0_34px_82px_rgba(0,0,0,0.82),0_0_0_1px_rgba(162,255,201,0.22)]"
          : "bg-gradient-to-b from-[#1A3128] via-[#09130F] to-[#040907] shadow-[0_24px_62px_rgba(0,0,0,0.68),0_0_0_1px_rgba(162,255,201,0.14)]",
        className
      )}
    >
      {/* Subtle top specular glass reflection along outer frame */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#A2FFC9]/55 to-transparent"
      />

      {/* Side hardware button accents */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[2px] top-[104px] h-12 w-[2px] rounded-r bg-[#233E33]/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[2px] top-[88px] h-8 w-[2px] rounded-l bg-[#233E33]/70"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[2px] top-[128px] h-10 w-[2px] rounded-l bg-[#233E33]/70"
      />

      {/* Inner OLED Glass Display */}
      <div
        className={cn(
          "relative overflow-hidden rounded-[31px] border border-[rgba(160,255,205,0.10)] bg-[#040D0A] text-[#F5F8F6]",
          isFront ? "bg-gradient-to-b from-[#071611] via-[#040D0A] to-[#020806]" : "bg-gradient-to-b from-[#06130F] via-[#040B08] to-[#020806]"
        )}
      >
        {/* Subtle glass sheen across upper display corner */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(132deg, rgba(162, 255, 201, 0.08) 0%, rgba(162, 255, 201, 0.01) 34%, transparent 52%)",
          }}
        />

        {/* Status Bar + Dynamic Island */}
        <div
          aria-hidden="true"
          className="relative z-10 flex items-center justify-between px-5 pb-1.5 pt-2.5 text-[10px] font-semibold tabular-nums text-[#F5F8F6]/75"
        >
          <span>09:41</span>
          <div className="h-[16px] w-[62px] rounded-full bg-[#020605] ring-1 ring-white/[0.06]" />
          <div className="flex items-center gap-1">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00F58A]" />
            <span>5G</span>
          </div>
        </div>

        {/* Screen Body */}
        <div className="relative z-10 px-4 pb-4 pt-1">{children}</div>

        {/* Home Indicator Bar */}
        <div aria-hidden="true" className="flex justify-center pb-2 pt-0.5">
          <span className="h-[3.5px] w-20 rounded-full bg-white/25" />
        </div>
      </div>
    </div>
  );
}
