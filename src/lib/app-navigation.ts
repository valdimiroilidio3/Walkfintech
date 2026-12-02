import { MessageSquare, PieChart, Plane, Receipt, Target, Users } from "lucide-react";
import type { WalkIconName } from "@/components/brand/WalkIcon";

export interface NavItem {
  href: string;
  label: string;
  walkIcon?: WalkIconName;
  icon?: typeof PieChart;
  exact?: boolean;
  accent?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/** Single source of truth for authenticated navigation (sidebar + palette). */
export const SIDEBAR_GROUPS: NavGroup[] = [
  {
    title: "Principal",
    items: [
      { href: "/app", label: "Início", walkIcon: "home", exact: true },
      { href: "/app/contas", label: "Contas", walkIcon: "accounts" },
      { href: "/app/cartoes", label: "Cartões", walkIcon: "cards" },
      { href: "/app/movimentos", label: "Movimentos", walkIcon: "activity" },
    ],
  },
  {
    title: "Operações",
    items: [
      { href: "/app/transferencias", label: "Transferências", walkIcon: "transfers" },
      { href: "/app/cambio", label: "Câmbio", walkIcon: "fx" },
      { href: "/app/pagamentos", label: "Pagamentos", icon: Receipt },
      { href: "/app/beneficiarios", label: "Beneficiários", icon: Users },
      { href: "/app/mensagens", label: "Mensagens", icon: MessageSquare },
    ],
  },
  {
    title: "Análise",
    items: [
      { href: "/app/estatisticas", label: "Estatísticas", icon: PieChart },
      { href: "/app/orcamentos", label: "Orçamentos", icon: Target },
      { href: "/app/viagens", label: "Viagens", icon: Plane },
    ],
  },
  {
    title: "Conta",
    items: [
      { href: "/app/notificacoes", label: "Notificações", walkIcon: "notifications" },
      { href: "/app/seguranca", label: "Segurança", walkIcon: "security" },
      { href: "/app/perfil", label: "Perfil", walkIcon: "profile" },
      { href: "/app/ajuda", label: "Ajuda", walkIcon: "help" },
    ],
  },
];

export const MOBILE_BOTTOM_NAV: NavItem[] = [
  { href: "/app", label: "Início", walkIcon: "home", exact: true },
  { href: "/app/contas", label: "Contas", walkIcon: "accounts" },
  { href: "/app/transferencias", label: "Enviar", walkIcon: "transfers", accent: true },
  { href: "/app/estatisticas", label: "Análise", icon: PieChart },
  { href: "/app/perfil", label: "Perfil", walkIcon: "profile" },
];

/**
 * Extra search terms used only by the command palette, so people can find a
 * screen by what they call it ("budget", "extrato", "iban") and not just by the
 * label we happened to choose.
 */
export const NAV_SEARCH_KEYWORDS: Record<string, string> = {
  "/app": "inicio dashboard saldo home visao geral resumo",
  "/app/contas": "saldo contas moedas eur usd gbp mzn iban numeros",
  "/app/cartoes": "cartao cartoes virtual fisico descartavel limite bloqueio pin",
  "/app/movimentos": "extrato transacoes historico movimentos pesquisa filtros",
  "/app/transferencias": "enviar transferir pagar dinheiro beneficiario",
  "/app/cambio": "cambiar fx cambio moeda taxa conversao",
  "/app/pagamentos": "pagar contas servicos debitos agendamentos",
  "/app/beneficiarios": "beneficiarios contactos destinatarios enviar",
  "/app/mensagens": "mensagens conversas chat falar",
  "/app/estatisticas": "estatisticas analise graficos relatorios despesas",
  "/app/orcamentos": "orcamentos budget limites mensais gastos",
  "/app/viagens": "viagens travel modo viagem cartao local",
  "/app/notificacoes": "notificacoes alertas avisos",
  "/app/seguranca": "seguranca sessoes pin palavra passe dispositivos auditoria",
  "/app/perfil": "perfil conta dados exportar preferencias",
  "/app/ajuda": "ajuda suporte faq contacto duvidas",
};
