import { pgGetUserAccounts } from "../db/accounts.repository";
import { identityStoreIsPostgres } from "../db/identity.repository";
import type { AccountSummary } from "../types";
import { getUserAccounts } from "./ledger.service";

/**
 * Accounts plus their ledger-derived balances, read from the same store that
 * holds the identity. A user registered in PostgreSQL must not open a wallet
 * that reads an empty SQLite file.
 *
 * Only reads are dispatched here: transfers, cards and the demo top-up still
 * write through `ledger.service` (SQLite) until those paths are ported.
 */
export async function getAccountsForUser(userId: string): Promise<AccountSummary[]> {
  return identityStoreIsPostgres() ? pgGetUserAccounts(userId) : getUserAccounts(userId);
}

export async function getAccountForUser(
  userId: string,
  accountId: string
): Promise<AccountSummary | null> {
  const accounts = await getAccountsForUser(userId);
  return accounts.find((a) => a.id === accountId) ?? null;
}
