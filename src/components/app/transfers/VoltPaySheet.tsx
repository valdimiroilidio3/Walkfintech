"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Delete, Pencil, X } from "lucide-react";

export interface VoltPerson {
  id: string;
  name: string;
  initials: string;
}

export interface VoltPaySheetProps {
  title?: string;
  friends: VoltPerson[];
  initialSelectedId?: string;
  currencySymbol?: string;
  onSend: (payload: { friend: VoltPerson; amount: string; note: string }) => void;
  onClose: () => void;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "DEL"] as const;

export function VoltPaySheet({
  title = "Pagar",
  friends,
  initialSelectedId,
  currencySymbol = "€",
  onSend,
  onClose,
}: VoltPaySheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedId ?? friends[0]?.id ?? ""
  );
  const [amount, setAmount] = useState<string>("0");
  const [note, setNote] = useState<string>("");
  const [editingNote, setEditingNote] = useState(false);
  const [sent, setSent] = useState(false);

  const selectedFriend = friends.find((f) => f.id === selectedId) ?? friends[0];
  const numericValue = Number.parseFloat(amount) || 0;
  const canSend = Boolean(selectedFriend) && numericValue > 0;

  function handleKey(key: (typeof KEYS)[number]) {
    if (key === "DEL") {
      setAmount((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
      return;
    }
    if (key === ".") {
      setAmount((prev) => (prev.includes(".") ? prev : `${prev}.`));
      return;
    }
    setAmount((prev) => {
      if (prev === "0") return key;
      const [, dec] = prev.split(".");
      if (dec !== undefined && dec.length >= 2) return prev;
      if (prev.length >= 9) return prev;
      return `${prev}${key}`;
    });
  }

  function handleSubmit() {
    if (!canSend || !selectedFriend) return;
    onSend({ friend: selectedFriend, amount, note });
    setSent(true);
  }

  if (sent && selectedFriend) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col items-center justify-between bg-[#050505] px-6 py-10 text-white">
        <div className="w-full flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/15"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <motion.div
          initial={prefersReducedMotion ? false : { scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
          className="flex flex-col items-center text-center space-y-4"
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#C6F91F] text-[#050505] shadow-[0_0_40px_rgba(198,249,31,0.35)]">
            <Check className="h-10 w-10 stroke-[3]" aria-hidden="true" />
          </div>
          <p className="text-4xl font-bold tabular-nums tracking-tight">
            {currencySymbol}
            {numericValue.toFixed(2)}
          </p>
          <p className="text-sm text-white/70">
            Enviado para <span className="font-semibold text-white">{selectedFriend.name}</span>
          </p>
          {note && (
            <span className="rounded-full border border-white/20 px-3.5 py-1 text-xs font-medium text-white/85">
              {note}
            </span>
          )}
        </motion.div>

        <button
          type="button"
          onClick={onClose}
          className="h-14 w-full max-w-md rounded-full bg-[#C6F91F] text-base font-bold text-[#050505]"
        >
          Concluído
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col justify-between bg-[#050505] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white">
      {/* Header */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F91F]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Friends Row */}
      <div className="mx-auto mt-4 flex w-full max-w-md items-center justify-start gap-4 overflow-x-auto py-1">
        {friends.map((friend) => {
          const isSelected = friend.id === selectedFriend?.id;
          return (
            <button
              key={friend.id}
              type="button"
              aria-pressed={isSelected}
              aria-label={friend.name}
              onClick={() => setSelectedId(friend.id)}
              className="flex shrink-0 flex-col items-center gap-1.5 focus-visible:outline-none"
            >
              <span className="relative flex h-[58px] w-[58px] items-center justify-center rounded-full bg-white/10 text-base font-bold text-white">
                {friend.initials}
                {isSelected && (
                  <>
                    <span className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-[#C6F91F]" />
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#C6F91F] text-[#050505]">
                      <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                    </span>
                  </>
                )}
              </span>
              <span className="text-xs font-medium text-white/90">{friend.name}</span>
            </button>
          );
        })}
      </div>

      {/* Hero Amount + Pills */}
      <div className="mx-auto my-auto flex w-full max-w-md flex-col items-center py-6">
        <p
          aria-label={`Valor, ${currencySymbol}${numericValue.toFixed(2)}`}
          className="text-6xl font-extrabold tracking-tight tabular-nums leading-none"
        >
          {currencySymbol}
          {amount}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {selectedFriend && (
            <span className="rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
              PARA {selectedFriend.name}
            </span>
          )}
          {editingNote ? (
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => setEditingNote(false)}
              autoFocus
              placeholder="Adicionar nota"
              className="w-36 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C6F91F]"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingNote(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/90 hover:bg-white/15"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>{note || "Adicionar nota"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Keypad + Lime CTA */}
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="grid grid-cols-3 gap-2.5">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              aria-label={key === "DEL" ? "Excluir" : key === "." ? "Ponto" : key}
              onClick={() => handleKey(key)}
              className="flex h-[58px] items-center justify-center rounded-full bg-[#1C1C1E] text-2xl font-semibold text-white active:scale-[0.97] active:bg-[#2C2C2E] transition-transform"
            >
              {key === "DEL" ? <Delete className="h-5 w-5" aria-hidden="true" /> : key}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={!canSend}
          onClick={handleSubmit}
          className="h-14 w-full rounded-full bg-[#C6F91F] text-base font-bold text-[#050505] transition-opacity disabled:opacity-40"
        >
          Enviar {currencySymbol}
          {numericValue.toFixed(2)}
        </button>
      </div>
    </div>
  );
}
