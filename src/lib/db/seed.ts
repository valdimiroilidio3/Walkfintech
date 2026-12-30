import { getDb, runInTransaction, type SqlDatabase } from "./index";
import { generateId, hashPassword } from "../security/crypto";
import { SUPPORTED_CURRENCIES, type CurrencyCode, type TransactionCategory } from "../types";

export const DEMO_USER_EMAIL = "chelton@walk.demo";
export const DEMO_USER_PASSWORD = "WalkDemo2026!";

function daysAgoIso(days: number, hoursOffset = 10): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hoursOffset, 15, 0, 0);
  return d.toISOString();
}

export function generateSyntheticAccountNumber(currency: CurrencyCode, seedSuffix: string): string {
  const prefixes: Record<CurrencyCode, string> = {
    EUR: "DEMO-PT50-0092",
    USD: "DEMO-US29-0092",
    GBP: "DEMO-GB81-0092",
    MZN: "DEMO-MZ59-0092",
  };
  return `${prefixes[currency]}-${seedSuffix}`;
}

export function createDefaultAccountsForUser(
  db: SqlDatabase,
  userId: string,
  primaryCurrency: CurrencyCode = "EUR",
  createdAt: string = new Date().toISOString(),
  deterministicDemo = false
): Record<CurrencyCode, string> {
  const stmt = db.prepare(`
    INSERT INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at)
    VALUES (?, ?, ?, ?, 'active', ?, ?)
  `);

  const demoAccountSuffixes: Record<CurrencyCode, string> = {
    EUR: "WALK0001",
    USD: "WALK0002",
    GBP: "WALK0003",
    MZN: "WALK0004",
  };

  const ids = {} as Record<CurrencyCode, string>;
  for (const currency of SUPPORTED_CURRENCIES) {
    const id = deterministicDemo
      ? `acc_walk_demo_${currency.toLowerCase()}`
      : generateId("acc");
    const suffix = deterministicDemo
      ? demoAccountSuffixes[currency]
      : id.slice(-8).toUpperCase();
    stmt.run(
      id,
      userId,
      currency,
      generateSyntheticAccountNumber(currency, suffix),
      currency === primaryCurrency ? 1 : 0,
      createdAt
    );
    ids[currency] = id;
  }
  return ids;
}

interface SeedTxSpec {
  currency: CurrencyCode;
  direction: "credit" | "debit";
  type: string;
  amountMinor: number;
  feeMinor?: number;
  category: TransactionCategory;
  title: string;
  counterpartyName: string;
  description: string;
  daysAgo: number;
  hoursOffset?: number;
  cardIndex?: number;
}

function insertSeedTransactionWithLedger(
  db: SqlDatabase,
  userId: string,
  accountId: string,
  spec: SeedTxSpec,
  cardId: string | null,
  seq: number,
  deterministicDemo: boolean
): void {
  const codeNum = String(1000 + seq);
  const txId = deterministicDemo
    ? `tx_walk_demo_${codeNum}`
    : generateId("tx");
  const createdAt = daysAgoIso(spec.daysAgo, spec.hoursOffset ?? 11);
  const feeMinor = spec.feeMinor ?? 0;
  const reference = `WLK-DEMO-${codeNum}`;

  db.prepare(`
    INSERT INTO transactions (
      id, reference, user_id, account_id, currency, direction, type, status,
      amount_minor, fee_minor, category, title, counterparty_name, description,
      card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 1, ?, ?, ?)
  `).run(
    txId,
    reference,
    userId,
    accountId,
    spec.currency,
    spec.direction,
    spec.type,
    spec.amountMinor,
    feeMinor,
    spec.category,
    spec.title,
    spec.counterpartyName,
    spec.description,
    cardId,
    JSON.stringify({ source: "walk_demo_seed", synthetic: true }),
    createdAt,
    createdAt
  );

  const ledgerStmt = db.prepare(`
    INSERT INTO ledger_entries (
      id, transaction_id, account_id, system_account_code, currency, amount_minor, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Strictly balanced double-entry posting: SUM(amount_minor) === 0
  const userDelta = spec.direction === "credit" ? spec.amountMinor : -spec.amountMinor;
  const systemCode =
    spec.direction === "credit" ? "SYS_DEMO_INFLOW" : "SYS_DEMO_SETTLEMENT";

  const userLedgerId = deterministicDemo
    ? `ldg_walk_demo_${codeNum}_u`
    : generateId("ldg");
  const sysLedgerId = deterministicDemo
    ? `ldg_walk_demo_${codeNum}_s`
    : generateId("ldg");

  ledgerStmt.run(userLedgerId, txId, accountId, null, spec.currency, userDelta, createdAt);
  ledgerStmt.run(sysLedgerId, txId, null, systemCode, spec.currency, -userDelta, createdAt);
}

/**
 * Seeds a coherent, mathematically balanced synthetic demo account (daniel@walk.demo)
 * whose ledger entries sum EXACTLY to:
 *   EUR:  3.250,00 EUR (325000 minor)
 *   USD:  1.100,00 USD (110000 minor)
 *   GBP:    750,00 GBP ( 75000 minor)
 *   MZN: 42.000,00 MZN (4200000 minor)
 * matching the official WALK reference showcase.
 */
const EXTRA_DEMO_ACCOUNTS: readonly { email: string; fullName: string }[] = [
  { email: "sofia@walk.demo", fullName: "Sofia Mendes" },
  { email: "lucas@walk.demo", fullName: "Lucas Silva" },
  { email: "chelton@walk.demo", fullName: "Chelton Mahoze" },
];

export function ensureDemoSeeded(): void {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(DEMO_USER_EMAIL) as { id: string } | undefined;

  if (!existing) {
    seedDemoUserAccount(DEMO_USER_EMAIL, DEMO_USER_PASSWORD, "Chelton Mahoze");
  }

  for (const extra of EXTRA_DEMO_ACCOUNTS) {
    const found = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(extra.email) as { id: string } | undefined;
    if (!found) {
      const now = new Date().toISOString();
      const userId = generateId("usr");
      const passwordHash = hashPassword(DEMO_USER_PASSWORD);
      db.prepare(`
        INSERT INTO users (
          id, email, password_hash, email_verified, full_name, phone, country,
          display_currency, hide_balances_default, onboarding_step, onboarding_completed,
          verification_status, daily_transfer_limit_minor, travel_mode_country,
          travel_mode_currency, marketing_consent, analytics_consent,
          terms_accepted_at, privacy_accepted_at, is_demo_account, created_at, updated_at
        ) VALUES (?, ?, ?, 1, ?, NULL, 'PT', 'EUR', 0, 5, 1, 'verified', 500000, 'PT', 'EUR', 0, 0, ?, ?, 1, ?, ?)
      `).run(userId, extra.email, passwordHash, extra.fullName, now, now, now, now);

      for (const currency of ["EUR", "USD", "GBP", "MZN"] as const) {
        db.prepare(`
          INSERT INTO accounts (
            id, user_id, currency, account_number, status, is_primary, created_at
          ) VALUES (?, ?, ?, ?, 'active', ?, ?)
        `).run(
          generateId("acc"),
          userId,
          currency,
          `PT5000330000${Math.floor(100000000 + Math.random() * 899999999)}${currency}`,
          currency === "EUR" ? 1 : 0,
          now
        );
      }
    }
  }
}

export function seedDemoUserAccount(
  email: string,
  password: string,
  fullName: string
): string {
  const isCanonicalDemo = email.toLowerCase() === DEMO_USER_EMAIL;

  return runInTransaction((db) => {
    const now = new Date().toISOString();
    const userId = isCanonicalDemo ? "usr_walk_demo_daniel" : generateId("usr");
    const passwordHash = hashPassword(password);

    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, email_verified, full_name, phone, country,
        display_currency, hide_balances_default, onboarding_step, onboarding_completed,
        verification_status, daily_transfer_limit_minor, travel_mode_country,
        travel_mode_currency, marketing_consent, analytics_consent,
        terms_accepted_at, privacy_accepted_at, is_demo_account, created_at, updated_at
      ) VALUES (?, ?, ?, 1, ?, ?, 'Portugal', 'EUR', 0, 6, 1, 'demo_only', 500000, NULL, NULL, 0, 1, ?, ?, 1, ?, ?)
    `).run(userId, email, passwordHash, fullName, "+351 910 000 000", now, now, daysAgoIso(65), now);

    const accounts = createDefaultAccountsForUser(
      db,
      userId,
      "EUR",
      daysAgoIso(65),
      isCanonicalDemo
    );

    // Create conceptual WALK cards (physical, virtual, disposable)
    const cardPhysicalId = isCanonicalDemo
      ? "crd_walk_demo_physical"
      : generateId("crd");
    const cardVirtualId = isCanonicalDemo
      ? "crd_walk_demo_virtual"
      : generateId("crd");

    db.prepare(`
      INSERT INTO cards (
        id, user_id, account_id, label, holder_name, tier, kind,
        network, card_function, plan_tier, color_preset,
        custom_text, custom_icon, custom_icon_position,
        status, last4, expiry_display, material, accent, monthly_limit_minor, daily_limit_minor,
        online_payments_enabled, international_enabled, contactless_enabled, atm_enabled,
        order_status, shipping_city, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, 1, 1, 1, 1, ?, ?, ?)
    `).run(
      cardPhysicalId,
      userId,
      accounts.EUR,
      "WALK Metal Principal",
      fullName.toUpperCase(),
      "walk_dark",
      "physical",
      "mastercard",
      "debit",
      "metal",
      "metal_black",
      "LISBOA · GLOBAL",
      "walk",
      "top-right",
      "4821",
      "09/29",
      "brushed_metal",
      "emerald",
      350000,
      100000,
      "delivered_demo",
      "Lisboa",
      daysAgoIso(60)
    );

    db.prepare(`
      INSERT INTO cards (
        id, user_id, account_id, label, holder_name, tier, kind,
        network, card_function, plan_tier, color_preset,
        custom_text, custom_icon, custom_icon_position,
        status, last4, expiry_display, material, accent, monthly_limit_minor, daily_limit_minor,
        online_payments_enabled, international_enabled, contactless_enabled, atm_enabled,
        order_status, shipping_city, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, 1, 1, 1, 0, NULL, NULL, ?)
    `).run(
      cardVirtualId,
      userId,
      accounts.EUR,
      "WALK Online & Viagens",
      fullName.toUpperCase(),
      "walk_black",
      "virtual",
      "visa",
      "debit",
      "premium",
      "midnight_blue",
      null,
      "plane",
      "top-right",
      "9047",
      "11/28",
      "matte_titanium",
      "silver",
      150000,
      50000,
      daysAgoIso(45)
    );

    const cardDisposableId = isCanonicalDemo
      ? "crd_walk_demo_disposable"
      : crypto.randomUUID();
    db.prepare(`
      INSERT INTO cards (
        id, user_id, account_id, label, holder_name, tier, kind,
        network, card_function, plan_tier, color_preset,
        disposable_uses_count,
        status, last4, expiry_display, material, accent, monthly_limit_minor, daily_limit_minor,
        online_payments_enabled, international_enabled, contactless_enabled, atm_enabled,
        order_status, shipping_city, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, 1, 1, 0, 0, NULL, NULL, ?)
    `).run(
      cardDisposableId,
      userId,
      accounts.EUR,
      "WALK Descartável Seguro",
      fullName.toUpperCase(),
      "walk_emerald",
      "disposable",
      "visa",
      "debit",
      "standard",
      "classic_emerald",
      2,
      "3164",
      "04/28",
      "polymer",
      "emerald",
      100000,
      30000,
      daysAgoIso(18)
    );

    const cardIds = [cardPhysicalId, cardVirtualId, cardDisposableId];

    // Mathematical balance check for EUR:
    // Credits: 265000 (55d) + 285000 (28d) + 50000 (1d) = 600000
    // Debits:  65000 (50d) + 32000 (42d) + 18500 (36d) + 25000 (31d) + 36260 (24d)
    //        + 23578 (12d) + 31437 (8d) + 13754 (6d) + 11789 (4d) + 11792 (3d) + 5420 (0d) + 450 (1d)
    // Let's sum those debits carefully:
    // Older month (>30d): 65000 + 32000 + 18500 + 25000 = 140500
    // Last 30d: 36260 + 23578 + 31437 + 13754 + 11789 + 11792 + 5420 + 450 = 134480
    // Total EUR debits = 140500 + 134480 = 274980 -> Wait: 600000 - 275000 = 325000 (3.250,00 EUR)!
    // Adjust 36260 -> 36280 so debits = 275000 and ending balance = EXACTLY 325000 (3.250,00 EUR)!
    //
    // USD check: Credits 152000 - Debits (30000 + 12000) = 110000 (1.100,00 USD)!
    // GBP check: Credits 95000 - Debits (11100 + 8900) = 75000 (750,00 GBP)!
    // MZN check: Credits 5600000 - Debits (850000 + 550000) = 4200000 (42.000,00 MZN)!

    const seedTxs: SeedTxSpec[] = [
      // Previous month EUR activity
      {
        currency: "EUR",
        direction: "credit",
        type: "transfer_in",
        amountMinor: 265000,
        category: "Rendimentos",
        title: "Remuneração Mensal (Demo)",
        counterpartyName: "Atlas Studio Lda",
        description: "Processamento salarial sintético — mês anterior",
        daysAgo: 55,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "service_payment",
        amountMinor: 65000,
        category: "Habitação",
        title: "Arrendamento Urbano",
        counterpartyName: "Gestão Imobiliária Tejo",
        description: "Renda mensal — mês anterior",
        daysAgo: 50,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 32000,
        category: "Alimentação",
        title: "Supermercado & Mercado Local",
        counterpartyName: "Continente Modelo",
        description: "Compras alimentares — mês anterior",
        daysAgo: 42,
        cardIndex: 0,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 18500,
        category: "Transportes",
        title: "Mobilidade & Combustível",
        counterpartyName: "Via Verde / Galp",
        description: "Deslocações mensais",
        daysAgo: 36,
        cardIndex: 0,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "transfer_out",
        amountMinor: 25000,
        category: "Transferências",
        title: "Transferência para João Matola",
        counterpartyName: "João Matola",
        description: "Apoio familiar mensal",
        daysAgo: 31,
      },

      // Current month EUR activity (matches visual breakdowns cleanly!)
      {
        currency: "EUR",
        direction: "credit",
        type: "transfer_in",
        amountMinor: 285000,
        category: "Rendimentos",
        title: "Remuneração Mensal (Demo)",
        counterpartyName: "Atlas Studio Lda",
        description: "Processamento salarial sintético — mês atual",
        daysAgo: 26,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "service_payment",
        amountMinor: 41700,
        category: "Habitação",
        title: "Energia, Água & Fibra",
        counterpartyName: "EDP / MEO Serviços",
        description: "Serviços essenciais domésticos",
        daysAgo: 21,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "service_payment",
        amountMinor: 23578,
        category: "Habitação",
        title: "Condomínio & Seguro Casa",
        counterpartyName: "Fidelidade Habitação",
        description: "Quota mensal e proteção",
        daysAgo: 12,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 26017,
        category: "Alimentação",
        title: "Mercearia & Mercado",
        counterpartyName: "Pingo Doce Coimbra",
        description: "Compras semanais",
        daysAgo: 8,
        cardIndex: 0,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 13754,
        category: "Transportes",
        title: "Comboio Alfa Pendular & Metro",
        counterpartyName: "CP Comboios de Portugal",
        description: "Deslocação Lisboa — Coimbra",
        daysAgo: 6,
        cardIndex: 0,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 11789,
        category: "Compras",
        title: "Equipamento de Escritório",
        counterpartyName: "Worten Online",
        description: "Acessórios de trabalho",
        daysAgo: 4,
        cardIndex: 1,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 11792,
        category: "Outros",
        title: "Subscrições Cloud & Bem-estar",
        counterpartyName: "Cloud & Ginásio Demo",
        description: "Serviços digitais e saúde",
        daysAgo: 3,
        cardIndex: 1,
      },
      {
        currency: "EUR",
        direction: "credit",
        type: "transfer_in",
        amountMinor: 50000,
        category: "Transferências",
        title: "Transferência recebida",
        counterpartyName: "Sofia Almeida",
        description: "Reembolso projeto consultoria",
        daysAgo: 1,
        hoursOffset: 15,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 450,
        category: "Alimentação",
        title: "Cafetaria",
        counterpartyName: "Fábrica Coffee Roasters",
        description: "Café e pastelaria",
        daysAgo: 1,
        hoursOffset: 9,
        cardIndex: 0,
      },
      {
        currency: "EUR",
        direction: "debit",
        type: "card_payment",
        amountMinor: 5420,
        category: "Alimentação",
        title: "Supermercado",
        counterpartyName: "Continente Bom Dia",
        description: "Compras do dia",
        daysAgo: 0,
        hoursOffset: 10,
        cardIndex: 0,
      },

      // USD Account -> Ending balance: 110.000 (1.100,00 USD)
      {
        currency: "USD",
        direction: "credit",
        type: "transfer_in",
        amountMinor: 152000,
        category: "Rendimentos",
        title: "Fatura Consultoria Internacional",
        counterpartyName: "Northbridge Tech LLC",
        description: "Pagamento de serviços em USD (demo)",
        daysAgo: 20,
      },
      {
        currency: "USD",
        direction: "debit",
        type: "card_payment",
        amountMinor: 30000,
        category: "Subscrições",
        title: "Infraestrutura Cloud & SaaS",
        counterpartyName: "Global Cloud Services",
        description: "Ferramentas de engenharia",
        daysAgo: 11,
        cardIndex: 1,
      },
      {
        currency: "USD",
        direction: "debit",
        type: "card_payment",
        amountMinor: 12000,
        category: "Viagens",
        title: "Viagem",
        counterpartyName: "Atlantic Airlines",
        description: "Reserva internacional",
        daysAgo: 0,
        hoursOffset: 8,
        cardIndex: 1,
      },

      // GBP Account -> Ending balance: 75.000 (750,00 GBP)
      {
        currency: "GBP",
        direction: "credit",
        type: "transfer_in",
        amountMinor: 95000,
        category: "Rendimentos",
        title: "Consultoria Reino Unido",
        counterpartyName: "Thames Digital Ltd",
        description: "Honorários de projeto em GBP (demo)",
        daysAgo: 18,
      },
      {
        currency: "GBP",
        direction: "debit",
        type: "card_payment",
        amountMinor: 11100,
        category: "Viagens",
        title: "Hotel & Transporte Londres",
        counterpartyName: "TfL / Paddington Stay",
        description: "Deslocação profissional",
        daysAgo: 9,
        cardIndex: 0,
      },
      {
        currency: "GBP",
        direction: "debit",
        type: "card_payment",
        amountMinor: 8900,
        category: "Compras",
        title: "Compras online",
        counterpartyName: "London Design Store",
        description: "Encomenda internacional",
        daysAgo: 3,
        cardIndex: 1,
      },

      // MZN Account -> Ending balance: 4.200.000 (42.000,00 MZN)
      {
        currency: "MZN",
        direction: "credit",
        type: "demo_topup",
        amountMinor: 5600000,
        category: "Transferências",
        title: "Saldo Inicial Moçambique (Demo)",
        counterpartyName: "WALK Demo Treasury",
        description: "Dotação sintética em Meticais para demonstração",
        daysAgo: 25,
      },
      {
        currency: "MZN",
        direction: "debit",
        type: "transfer_out",
        amountMinor: 850000,
        category: "Transferências",
        title: "Transferência Maputo",
        counterpartyName: "João Matola",
        description: "Transferência doméstica MZN",
        daysAgo: 14,
      },
      {
        currency: "MZN",
        direction: "debit",
        type: "service_payment",
        amountMinor: 550000,
        category: "Habitação",
        title: "Serviços Locais Maputo",
        counterpartyName: "EDM / Telecom MZ",
        description: "Pagamento de serviços",
        daysAgo: 5,
      },
    ];

    seedTxs.forEach((spec, idx) => {
      const cardId = spec.cardIndex !== undefined ? cardIds[spec.cardIndex] : null;
      insertSeedTransactionWithLedger(
        db,
        userId,
        accounts[spec.currency],
        spec,
        cardId,
        idx + 1,
        isCanonicalDemo
      );
    });

    // Seed Beneficiaries
    const benStmt = db.prepare(`
      INSERT INTO beneficiaries (
        id, user_id, name, bank_name, account_identifier, currency, country, email, is_favorite, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    benStmt.run(
      isCanonicalDemo ? "ben_walk_demo_1" : generateId("ben"),
      userId,
      "João Matola",
      "Millennium BIM (Demo)",
      "MZ59000100000012345678901",
      "MZN",
      "Moçambique",
      "joao.matola@demo.walk",
      1,
      daysAgoIso(40)
    );
    benStmt.run(
      isCanonicalDemo ? "ben_walk_demo_2" : generateId("ben"),
      userId,
      "Sofia Almeida",
      "Banco BPI (Demo)",
      "PT50001000004567890123456",
      "EUR",
      "Portugal",
      "sofia.almeida@demo.walk",
      1,
      daysAgoIso(35)
    );
    benStmt.run(
      isCanonicalDemo ? "ben_walk_demo_3" : generateId("ben"),
      userId,
      "Elena Vance",
      "Barclays UK (Demo)",
      "GB29BARC20040155790011",
      "GBP",
      "Reino Unido",
      "elena.vance@demo.walk",
      0,
      daysAgoIso(22)
    );
    benStmt.run(
      isCanonicalDemo ? "ben_walk_demo_4" : generateId("ben"),
      userId,
      "Northbridge Studio",
      "Mercury US (Demo)",
      "US021000021984512300",
      "USD",
      "Estados Unidos",
      "billing@northbridge.demo",
      0,
      daysAgoIso(15)
    );

    // Seed Monthly Budgets in EUR
    const budgetStmt = db.prepare(`
      INSERT INTO budgets (id, user_id, category, currency, monthly_limit_minor, created_at, updated_at)
      VALUES (?, ?, ?, 'EUR', ?, ?, ?)
    `);
    const budgetSeed: Array<[TransactionCategory, number]> = [
      ["Alimentação", 45000],
      ["Habitação", 75000],
      ["Transportes", 20000],
      ["Compras", 25000],
      ["Outros", 20000],
    ];
    budgetSeed.forEach(([cat, limit], idx) => {
      budgetStmt.run(
        isCanonicalDemo ? `bdg_walk_demo_${idx + 1}` : generateId("bdg"),
        userId,
        cat,
        limit,
        daysAgoIso(30),
        now
      );
    });

    // Seed Scheduled Payment
    const nextWeek = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
    db.prepare(`
      INSERT INTO scheduled_payments (
        id, user_id, account_id, merchant_name, service_ref, category,
        currency, amount_minor, frequency, next_run_at, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'EUR', ?, 'monthly', ?, 'scheduled', ?)
    `).run(
      isCanonicalDemo ? "spay_walk_demo_1" : generateId("spay"),
      userId,
      accounts.EUR,
      "EDP Comercial (Demo)",
      "ENT 20174 · REF 891 204 512",
      "Habitação",
      6850,
      nextWeek,
      daysAgoIso(10)
    );

    // Seed Notifications
    const notifStmt = db.prepare(`
      INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    notifStmt.run(
      isCanonicalDemo ? "ntf_walk_demo_1" : generateId("ntf"),
      userId,
      "system",
      "Ambiente de Demonstração WALK ativo",
      "Os saldos e movimentos apresentados são sintéticos e isolados. Nenhuma operação movimenta fundos reais.",
      null,
      "/app/seguranca",
      daysAgoIso(0, 7)
    );
    notifStmt.run(
      isCanonicalDemo ? "ntf_walk_demo_2" : generateId("ntf"),
      userId,
      "transaction",
      "Transferência recebida de +500,00 EUR",
      "Sofia Almeida enviou 500,00 EUR para a tua conta principal EUR.",
      null,
      "/app/movimentos",
      daysAgoIso(1, 15)
    );
    notifStmt.run(
      isCanonicalDemo ? "ntf_walk_demo_3" : generateId("ntf"),
      userId,
      "security",
      "Recomendação: ativa uma Passkey",
      "Configura autenticação biométrica WebAuthn nas definições de segurança para maior proteção.",
      daysAgoIso(2),
      "/app/seguranca",
      daysAgoIso(3)
    );

    // Seed Security & Audit events
    db.prepare(`
      INSERT INTO security_events (id, user_id, event_type, severity, summary, ip_address, user_agent, created_at)
      VALUES (?, ?, 'account_initialized', 'info', ?, '127.0.0.1', 'WALK Demo Seeder', ?)
    `).run(
      isCanonicalDemo ? "sec_walk_demo_1" : generateId("sec"),
      userId,
      "Conta de demonstração inicializada com ledger equilibrado em 4 moedas.",
      daysAgoIso(65)
    );

    db.prepare(`
      INSERT INTO audit_events (id, user_id, action, entity_type, entity_id, status, details, created_at)
      VALUES (?, ?, 'demo.seed', 'user', ?, 'success', ?, ?)
    `).run(
      isCanonicalDemo ? "aud_walk_demo_1" : generateId("aud"),
      userId,
      userId,
      "Contas EUR, USD, GBP e MZN criadas com 24 movimentos auditáveis no ledger.",
      daysAgoIso(65)
    );

    return userId;
  });
}
