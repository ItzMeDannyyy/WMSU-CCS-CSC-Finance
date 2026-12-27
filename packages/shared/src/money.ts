const PHP_FORMATTER = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function assertSafeIntegerCentavos(centavos: number): void {
  if (!Number.isSafeInteger(centavos)) {
    throw new RangeError(`Expected safe integer centavos, received ${String(centavos)}`);
  }
}

export function centavosToPesosString(centavos: number): string {
  assertSafeIntegerCentavos(centavos);
  const sign = centavos < 0 ? "-" : "";
  const abs = Math.abs(centavos);
  const pesos = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}${pesos}.${String(rem).padStart(2, "0")}`;
}

export function formatPhp(centavos: number): string {
  assertSafeIntegerCentavos(centavos);
  return PHP_FORMATTER.format(centavos / 100);
}

const PESO_INPUT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

export function parsePesosToCentavos(raw: string): number | null {
  const trimmed = raw.trim();
  const match = PESO_INPUT_PATTERN.exec(trimmed);
  if (!match) return null;

  const pesosPart = match[1] ?? "0";
  const centavosPart = (match[2] ?? "").padEnd(2, "0");
  const pesos = Number(pesosPart);
  const centavos = Number(centavosPart);
  const total = pesos * 100 + centavos;

  if (!Number.isSafeInteger(total) || total <= 0) {
    return null;
  }
  return total;
}
