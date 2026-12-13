import { NextRequest, NextResponse } from "next/server";
import { requireIdentityAuth } from "@/lib/api-helpers";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import {
  exportTransactionsCsv,
  listUserTransactions,
} from "@/lib/services/ledger.service";
import { listUserTransactionsPg } from "@/lib/services/ledger-pg.service";
import type {
  CurrencyCode,
  TransactionCategory,
  TransactionDirection,
  TransactionStatus,
} from "@/lib/types";

export async function GET(request: NextRequest) {
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format");

  const filters = {
    accountId: searchParams.get("accountId") || undefined,
    currency: (searchParams.get("currency") as CurrencyCode) || undefined,
    direction: (searchParams.get("direction") as TransactionDirection) || undefined,
    category: (searchParams.get("category") as TransactionCategory) || undefined,
    status: (searchParams.get("status") as TransactionStatus) || undefined,
    cardId: searchParams.get("cardId") || undefined,
    search: searchParams.get("search") || undefined,
    dateFrom: searchParams.get("dateFrom") || undefined,
    dateTo: searchParams.get("dateTo") || undefined,
    minAmountMinor: searchParams.get("minAmountMinor")
      ? Number(searchParams.get("minAmountMinor"))
      : undefined,
    maxAmountMinor: searchParams.get("maxAmountMinor")
      ? Number(searchParams.get("maxAmountMinor"))
      : undefined,
    page: searchParams.get("page") ? Number(searchParams.get("page")) : 1,
    pageSize: format
      ? 100
      : searchParams.get("pageSize")
        ? Number(searchParams.get("pageSize"))
        : 20,
  };

  const result = resolvePostgresConnectionString().url
    ? await listUserTransactionsPg(auth.user.id, filters.page, filters.pageSize)
    : listUserTransactions(auth.user.id, filters);

  if (format === "csv") {
    const csv = exportTransactionsCsv(result.items as Parameters<typeof exportTransactionsCsv>[0]);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="walk-extrato-demo.csv"',
      },
    });
  }

  if (format === "json") {
    return new NextResponse(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          mode: "DEMO_SIMULATED",
          total: result.items.length,
          transactions: result.items,
        },
        null,
        2
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="walk-extrato-demo.json"',
        },
      }
    );
  }

  return NextResponse.json(result);
}
