export const MANILA_TIMEZONE = "Asia/Manila";

const MANILA_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE,
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

const MANILA_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: MANILA_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const MANILA_YEAR_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA_TIMEZONE,
  year: "numeric",
});

function toDate(isoUtc: string | Date): Date {
  const date = isoUtc instanceof Date ? isoUtc : new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid timestamp: ${String(isoUtc)}`);
  }
  return date;
}

export function formatManilaDateTime(isoUtc: string | Date): string {
  return MANILA_DATE_TIME_FORMATTER.format(toDate(isoUtc));
}

export function formatManilaDate(isoUtc: string | Date): string {
  return MANILA_DATE_FORMATTER.format(toDate(isoUtc));
}

export function getManilaYear(date: Date = new Date()): number {
  return Number.parseInt(MANILA_YEAR_FORMATTER.format(toDate(date)), 10);
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseManilaDateOnly(dateStr: string): string {
  const match = DATE_ONLY_PATTERN.exec(dateStr);
  if (!match) {
    throw new RangeError(`Expected YYYY-MM-DD date string, received "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid calendar date "${dateStr}"`);
  }
  return dateStr;
}

export function manilaDateRangeToUtcBounds(
  fromDate: string,
  toDate: string
): { fromUtc: Date; toUtc: Date } {
  const from = parseManilaDateOnly(fromDate);
  const to = parseManilaDateOnly(toDate);
  const fromUtc = new Date(`${from}T00:00:00.000+08:00`);
  const toUtc = new Date(`${to}T23:59:59.999+08:00`);
  if (fromUtc.getTime() > toUtc.getTime()) {
    throw new RangeError(`Start date "${from}" must not be after end date "${to}"`);
  }
  return { fromUtc, toUtc };
}
