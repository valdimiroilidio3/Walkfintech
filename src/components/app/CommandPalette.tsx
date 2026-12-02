"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CornerDownLeft,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Users,
} from "lucide-react";
import { WalkIcon } from "@/components/brand/WalkIcon";
import {
  NAV_SEARCH_KEYWORDS,
  SIDEBAR_GROUPS,
  type NavItem,
} from "@/lib/app-navigation";
import { formatMinorMoney } from "@/lib/money";
import type { CurrencyCode } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  hint?: string;
  href: string;
  icon: ReactNode;
}

interface QuickAction {
  id: string;
  label: string;
  hint: string;
  href: string;
  keywords: string;
  icon: ReactNode;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    id: "action:send",
    label: "Enviar dinheiro",
    hint: "Transferência para um beneficiário",
    href: "/app/transferencias",
    keywords: "enviar transferir pagar dinheiro",
    icon: <Send className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "action:topup",
    label: "Adicionar dinheiro",
    hint: "Carregar saldo na conta demo",
    href: "/app/adicionar",
    keywords: "adicionar carregar depositar topup saldo",
    icon: <Plus className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "action:fx",
    label: "Cambiar moeda",
    hint: "Conversão com cotação validada",
    href: "/app/cambio",
    keywords: "cambiar cambio conversao moeda fx",
    icon: <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />,
  },
];

interface BeneficiaryPayload {
  id: string;
  name: string;
  bankName?: string;
  currency?: string;
}

interface TransactionPayload {
  id: string;
  title: string;
  counterpartyName?: string;
  currency: string;
  amountMinor: number;
}

interface ConversationPayload {
  id: string;
  contactId: string;
  contactName: string;
  contactCurrency?: string;
  unreadCount?: number;
}

export const COMMAND_PALETTE_EVENT = "walk:open-command-palette";

/** Opens the palette from anywhere (mobile drawer, dashboard icon, shortcuts). */
export function requestCommandPalette() {
  window.dispatchEvent(new Event(COMMAND_PALETTE_EVENT));
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function navIcon(item: NavItem) {
  if (item.walkIcon) {
    return <WalkIcon name={item.walkIcon} size={16} />;
  }
  const Icon = item.icon!;
  return <Icon className="h-4 w-4" aria-hidden="true" />;
}

/**
 * Global command palette (Cmd/Ctrl + K): pages, quick actions and the user's own
 * beneficiaries, conversations and transactions in one place. Entities are
 * fetched lazily the first time it opens; if those requests fail the palette
 * still offers pages and actions rather than breaking.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const entitiesLoadedRef = useRef(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryPayload[]>([]);
  const [transactions, setTransactions] = useState<TransactionPayload[]>([]);
  const [conversations, setConversations] = useState<ConversationPayload[]>([]);
  const [loadingEntities, setLoadingEntities] = useState(false);
  const [searchingTransactions, setSearchingTransactions] = useState(false);

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange, open]);

  useEffect(() => {
    const onRequest = () => onOpenChange(true);
    window.addEventListener(COMMAND_PALETTE_EVENT, onRequest);
    return () => window.removeEventListener(COMMAND_PALETTE_EVENT, onRequest);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || entitiesLoadedRef.current) return;
    entitiesLoadedRef.current = true;
    let cancelled = false;
    setLoadingEntities(true);
    void (async () => {
      try {
        const [beneficiaryRes, conversationRes] = await Promise.all([
          fetch("/api/beneficiaries", { credentials: "include", cache: "no-store" }),
          fetch("/api/messages", { credentials: "include", cache: "no-store" }),
        ]);
        const beneficiaryData = beneficiaryRes.ok ? await beneficiaryRes.json() : null;
        const conversationData = conversationRes.ok ? await conversationRes.json() : null;
        if (cancelled) return;
        setBeneficiaries(
          Array.isArray(beneficiaryData?.beneficiaries) ? beneficiaryData.beneficiaries : []
        );
        setConversations(
          Array.isArray(conversationData?.conversations) ? conversationData.conversations : []
        );
      } catch {
        if (!cancelled) {
          setBeneficiaries([]);
          setConversations([]);
        }
      } finally {
        if (!cancelled) setLoadingEntities(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) {
      setTransactions([]);
      setSearchingTransactions(false);
      return;
    }
    let cancelled = false;
    setSearchingTransactions(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/transactions?search=${encodeURIComponent(term)}&pageSize=6`,
            { credentials: "include", cache: "no-store" }
          );
          const data = res.ok ? await res.json() : null;
          if (cancelled) return;
          setTransactions(Array.isArray(data?.items) ? data.items.slice(0, 6) : []);
        } catch {
          if (!cancelled) setTransactions([]);
        } finally {
          if (!cancelled) setSearchingTransactions(false);
        }
      })();
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const term = normalize(query);
    const matches = (...values: Array<string | undefined>) =>
      !term || normalize(values.filter(Boolean).join(" ")).includes(term);
    const list: PaletteEntry[] = [];

    for (const action of QUICK_ACTIONS) {
      if (matches(action.label, action.hint, action.keywords)) {
        list.push({
          id: action.id,
          group: "Ações rápidas",
          label: action.label,
          hint: action.hint,
          href: action.href,
          icon: action.icon,
        });
      }
    }

    for (const group of SIDEBAR_GROUPS) {
      for (const item of group.items) {
        if (matches(item.label, group.title, NAV_SEARCH_KEYWORDS[item.href])) {
          list.push({
            id: `page:${item.href}`,
            group: "Páginas",
            label: item.label,
            hint: group.title,
            href: item.href,
            icon: navIcon(item),
          });
        }
      }
    }

    if (term.length >= 2) {
      for (const person of beneficiaries.slice(0, 4)) {
        if (matches(person.name, person.bankName, person.currency)) {
          list.push({
            id: `beneficiary:${person.id}`,
            group: "Beneficiários",
            label: person.name,
            hint: person.bankName
              ? `${person.bankName}${person.currency ? ` · ${person.currency}` : ""}`
              : "Enviar dinheiro",
            href: `/app/transferencias?beneficiaryId=${encodeURIComponent(person.id)}`,
            icon: <Users className="h-4 w-4" aria-hidden="true" />,
          });
        }
      }

      for (const conversation of conversations.slice(0, 4)) {
        if (matches(conversation.contactName, conversation.contactCurrency)) {
          list.push({
            id: `conversation:${conversation.id}`,
            group: "Conversas",
            label: conversation.contactName,
            hint:
              typeof conversation.unreadCount === "number" && conversation.unreadCount > 0
                ? `${conversation.unreadCount} por ler`
                : "Mensagens",
            href: `/app/mensagens/${encodeURIComponent(conversation.contactId)}`,
            icon: <MessageSquare className="h-4 w-4" aria-hidden="true" />,
          });
        }
      }

      for (const transaction of transactions.slice(0, 5)) {
        list.push({
          id: `transaction:${transaction.id}`,
          group: "Movimentos",
          label: transaction.title,
          hint: `${transaction.counterpartyName ? `${transaction.counterpartyName} · ` : ""}${formatMinorMoney(
            transaction.amountMinor,
            transaction.currency as CurrencyCode
          )}`,
          href: "/app/movimentos",
          icon: <Search className="h-4 w-4" aria-hidden="true" />,
        });
      }
    }

    return list;
  }, [beneficiaries, conversations, query, transactions]);

  const grouped = useMemo(() => {
    const result: Array<{ group: string; items: Array<{ entry: PaletteEntry; index: number }> }> = [];
    entries.forEach((entry, index) => {
      const last = result[result.length - 1];
      if (last && last.group === entry.group) {
        last.items.push({ entry, index });
      } else {
        result.push({ group: entry.group, items: [{ entry, index }] });
      }
    });
    return result;
  }, [entries]);

  const clampedActive = entries.length === 0 ? -1 : Math.min(activeIndex, entries.length - 1);

  const selectEntry = useCallback(
    (entry: PaletteEntry | undefined) => {
      if (!entry) return;
      close();
      router.push(entry.href);
    },
    [close, router]
  );

  useEffect(() => {
    if (!open || clampedActive < 0) return;
    const element = document.getElementById(`walk-cmdk-option-${clampedActive}`);
    element?.scrollIntoView({ block: "nearest" });
  }, [clampedActive, open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pesquisa global WALK"
      className="fixed inset-0 z-[70] flex items-start justify-center bg-[#0B1512]/45 px-3 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="w-full max-w-[640px] overflow-hidden rounded-2xl border border-walk-border bg-walk-surface shadow-walk-lg">
        <div className="flex items-center gap-2.5 border-b border-walk-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-walk-ink-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                close();
                return;
              }
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) =>
                  entries.length === 0
                    ? 0
                    : (Math.min(index, entries.length - 1) + 1) % entries.length
                );
                return;
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) =>
                  entries.length === 0
                    ? 0
                    : (Math.min(index, entries.length - 1) + entries.length - 1) %
                      entries.length
                );
                return;
              }
              if (event.key === "Enter") {
                event.preventDefault();
                selectEntry(entries[clampedActive]);
              }
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls="walk-cmdk-listbox"
            aria-activedescendant={
              clampedActive >= 0 ? `walk-cmdk-option-${clampedActive}` : undefined
            }
            aria-autocomplete="list"
            placeholder="Pesquisar páginas, pessoas e movimentos…"
            className="h-9 w-full min-w-0 bg-transparent text-[15px] font-medium text-walk-ink placeholder:text-walk-ink-muted focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold text-walk-ink-muted transition-colors hover:bg-walk-muted/70 hover:text-walk-ink"
            >
              Limpar
            </button>
          ) : (
            <span className="hidden shrink-0 items-center rounded-md border border-walk-border px-1.5 py-0.5 text-[10.5px] font-semibold text-walk-ink-muted sm:inline-flex">
              Esc
            </span>
          )}
        </div>

        <div
          id="walk-cmdk-listbox"
          role="listbox"
          aria-label="Resultados"
          className="max-h-[min(56vh,420px)] overflow-y-auto p-2"
        >
          {entries.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm font-semibold text-walk-ink">
                Sem resultados para “{query.trim()}”.
              </p>
              <p className="mt-1 text-xs text-walk-ink-muted">
                Tenta “movimentos”, “orçamentos” ou o nome de um beneficiário.
              </p>
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="pb-1">
                <p className="px-2.5 pb-1 pt-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-walk-ink-muted">
                  {section.group}
                </p>
                {section.items.map(({ entry, index }) => {
                  const active = index === clampedActive;
                  return (
                    <button
                      key={entry.id}
                      id={`walk-cmdk-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectEntry(entry)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors",
                        active
                          ? "bg-walk-green-soft text-walk-green-text"
                          : "text-walk-ink hover:bg-walk-muted/60"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                          active
                            ? "border-walk-green/30 bg-walk-surface/70"
                            : "border-walk-border bg-walk-surface-alt"
                        )}
                      >
                        {entry.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">
                          {entry.label}
                        </span>
                        {entry.hint ? (
                          <span className="block truncate text-[11.5px] text-walk-ink-muted">
                            {entry.hint}
                          </span>
                        ) : null}
                      </span>
                      {active ? (
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))
          )}

          {loadingEntities || searchingTransactions ? (
            <p className="flex items-center justify-center gap-2 px-3 py-2 text-[11.5px] text-walk-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> A carregar…
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-walk-border bg-walk-surface-alt/70 px-3 py-2 text-[11px] text-walk-ink-muted">
          <span className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" aria-hidden="true" /> abrir
            </span>
            <span className="inline-flex items-center gap-1">↑↓ navegar</span>
            <span className="hidden items-center gap-1 sm:inline-flex">Esc fechar</span>
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <kbd className="rounded border border-walk-border bg-walk-surface px-1.5 py-0.5 font-mono text-[10px]">
              ⌘
            </kbd>
            <kbd className="rounded border border-walk-border bg-walk-surface px-1.5 py-0.5 font-mono text-[10px]">
              K
            </kbd>
          </span>
        </div>
      </div>
    </div>
  );
}
