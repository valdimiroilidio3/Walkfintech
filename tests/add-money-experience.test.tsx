import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SwipeToConfirm } from "@/components/app/add-money/SwipeToConfirm";
import {
  AmountKeypad,
  appendAmountDecimal,
  appendAmountDigit,
  backspaceAmount,
} from "@/components/app/transfers/AmountKeypad";
import { parseMoneyInputToMinor } from "@/lib/money";

describe("WALK Fintech — Premium Add Money Experience", () => {
  it("valida entrada numérica, separador decimal, backspace e limites", () => {
    let val = "0";
    val = appendAmountDigit(val, "0");
    expect(val).toBe("0");

    val = appendAmountDigit(val, "2");
    val = appendAmountDigit(val, "5");
    val = appendAmountDecimal(val);
    val = appendAmountDecimal(val); // não duplica vírgula
    val = appendAmountDigit(val, "5");
    expect(val).toBe("25,5");
    expect(parseMoneyInputToMinor(val, "EUR")).toBe(2550);

    val = backspaceAmount(val);
    expect(val).toBe("25,");
  });

  it("renderiza AmountKeypad com estética Apple-inspired", () => {
    const html = renderToStaticMarkup(
      <AmountKeypad value="0" onChange={vi.fn()} />
    );
    expect(html).toContain('data-testid="amount-keypad"');
    expect(html).toContain("Apagar último dígito");
  });

  it("renderiza SwipeToConfirm com pista arrastável e alternativa acessível", () => {
    const html = renderToStaticMarkup(
      <SwipeToConfirm disabled={false} onConfirm={vi.fn()} />
    );
    expect(html).toContain('data-testid="swipe-to-confirm-track"');
    expect(html).toContain("Deslize para adicionar");
    expect(html).toContain("Confirmar depósito");
  });
});
