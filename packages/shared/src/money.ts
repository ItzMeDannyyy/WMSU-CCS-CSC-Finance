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
