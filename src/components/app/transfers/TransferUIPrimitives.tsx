"use client";

import type { ReactNode } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";

export function BackButton({
  onClick,
  ariaLabel = "Voltar",
}: {
  onClick: () => void;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="flex h-11 w-11 items-center justify-center rounded-full border border-[#22D3A0] bg-[#0B1A2B] text-[#22D3A0] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3A0]"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export function TransferTabs({
  tabs,
  activeTab,
  onSelect,
}: {
  tabs: string[];
  activeTab: string;
  onSelect: (tab: string) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Método de transferência"
      className="flex items-center gap-5 overflow-x-auto pb-1 no-scrollbar"
    >
      {tabs.map((tab) => {
        const active = tab === activeTab;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(tab)}
            className={`shrink-0 border-b-2 pb-2 text-sm font-medium transition-colors min-h-[44px] flex items-center ${
              active
                ? "border-[#22D3A0] text-[#22D3A0]"
                : "border-transparent text-[#8A9BB0] hover:text-white"
            }`}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );
}

export function SelectField({
  id,
  label,
  value,
  placeholder,
  leading,
  onClick,
}: {
  id: string;
  label: string;
  value?: string | null;
  placeholder: string;
  leading?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-[13px] font-medium text-[#8A9BB0]">
        {label}
      </label>
      <button
        id={id}
        type="button"
        onClick={onClick}
        className="flex min-h-[52px] w-full items-center justify-between rounded-[12px] bg-[#132739] px-4 py-3 text-left text-sm text-white transition-colors hover:bg-[#173046] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3A0]"
      >
        <span className="flex items-center gap-2.5 truncate">
          {leading}
          <span className={value ? "text-white font-medium" : "text-[#8A9BB0]"}>
            {value || placeholder}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#8A9BB0]" aria-hidden="true" />
      </button>
    </div>
  );
}

export function BeneficiaryAvatar({
  initials,
  name,
  bank,
  selected = false,
  onClick,
}: {
  initials: string;
  name: string;
  bank: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3A0] rounded-xl p-1"
    >
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-full text-sm font-bold text-white ${
          selected
            ? "border-2 border-[#22D3A0] bg-[#0F3B35]"
            : "bg-[#0F3B35]"
        }`}
      >
        {initials}
      </span>
      <span className="w-full truncate text-[12px] font-bold text-white">{name}</span>
      <span className="w-full truncate text-[11px] text-[#8A9BB0]">{bank}</span>
    </button>
  );
}

export function PrimaryButton({
  children,
  disabled = false,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-14 w-full items-center justify-center rounded-[16px] bg-[#22D3A0] text-base font-bold text-[#0B1A2B] transition-opacity disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      {children}
    </button>
  );
}

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "00"] as const;

export function Keypad({ onPress }: { onPress: (key: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Teclado numérico">
      {KEYPAD_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          onClick={() => onPress(key)}
          className="flex min-h-[56px] items-center justify-center rounded-xl text-[24px] font-medium text-white active:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3A0]"
        >
          {key}
        </button>
      ))}
    </div>
  );
}
