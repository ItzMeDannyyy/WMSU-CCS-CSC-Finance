import {
  formatManilaDateTime,
  formatPhp,
  type AuditEventType,
  type AuditLogEntry,
} from "@csc/shared";
import { AlertCircle, ChevronLeft, ChevronRight, ClipboardList, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ApiClientError, getAuditLogsApi } from "../api/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PAGE_SIZE = 20;
const ALL_EVENT_TYPES = "__all__";

const EVENT_TYPES: AuditEventType[] = [
  "PAYMENT_RECORDED",
  "PAYMENT_VOIDED",
  "FEE_CREATED",
  "FEE_UPDATED",
  "ROSTER_IMPORTED",
  "STUDENT_CREATED",
  "STUDENT_UPDATED",
  "OFFICER_CREATED",
  "OFFICER_UPDATED",
];

function summarizeMetadata(entry: AuditLogEntry): string {
  const m = entry.metadata;
  if (entry.eventType === "PAYMENT_RECORDED") {
    const ctrl = typeof m["controlNumber"] === "string" ? m["controlNumber"] : "";
    const fee = typeof m["feeName"] === "string" ? m["feeName"] : "";
    const student = typeof m["studentCode"] === "string" ? m["studentCode"] : "";
    const amt = typeof m["amountCentavos"] === "number" ? formatPhp(m["amountCentavos"]) : "";
    return `${ctrl} · ${fee} · ${student} · ${amt}`.replace(/(?: · )+/g, " · ").trim();
  }
  if (entry.eventType === "PAYMENT_VOIDED") {
    const ctrl = typeof m["controlNumber"] === "string" ? m["controlNumber"] : "";
    const reason = typeof m["voidReason"] === "string" ? m["voidReason"] : "";
    return `${ctrl} — "${reason}"`;
  }
  if (entry.eventType === "FEE_CREATED" || entry.eventType === "FEE_UPDATED") {
    const name =
      typeof m["name"] === "string"
        ? m["name"]
        : typeof (m["current"] as { name?: unknown } | undefined)?.name === "string"
          ? String((m["current"] as { name: string }).name)
          : "";
    return name || entry.entityType;
  }
  if (entry.eventType === "ROSTER_IMPORTED") {
    const s = m["summary"] as
      | { inserted?: number; updated?: number; skipped?: number; failed?: number }
      | undefined;
    if (s) {
      return `inserted: ${s.inserted ?? 0}, updated: ${s.updated ?? 0}, skipped: ${s.skipped ?? 0}, failed: ${s.failed ?? 0}`;
    }
  }
  if (typeof m["username"] === "string") {
    return `@${m["username"]}`;
  }
  if (typeof m["studentId"] === "string") {
    return m["studentId"];
  }
  return entry.entityType;
}

function eventBadgeStyles(eventType: AuditEventType): { badge: string; dot: string } {
  if (eventType === "PAYMENT_RECORDED") {
    return {
      badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
      dot: "bg-emerald-600",
    };
  }
  if (eventType === "PAYMENT_VOIDED") {
    return {
      badge: "border-rose-200 bg-rose-50 text-rose-800",
      dot: "bg-rose-600",
    };
  }
  return {
    badge: "border-[#e2e7e4] bg-[#f1f4f2] text-[#4a5854]",
    dot: "bg-slate-400",
  };
}

interface AuditLogTableProps {
  refreshSignal: number;
}

export function AuditLogTable({ refreshSignal }: AuditLogTableProps) {
  const [eventType, setEventType] = useState("");
  const [offset, setOffset] = useState(0);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getAuditLogsApi(
      { eventType: eventType || undefined, limit: PAGE_SIZE, offset },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setLogs(res.logs);
        setTotal(res.total);
        setErrorMessage(null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Cannot load audit logs. Check server connection and retry."
        );
        setIsLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [eventType, offset, refreshSignal]);

  const retry = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await getAuditLogsApi({
        eventType: eventType || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setLogs(res.logs);
      setTotal(res.total);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Cannot load audit logs — retry."
      );
    } finally {
      setIsLoading(false);
    }
  }, [eventType, offset]);

  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + logs.length, total);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e7e4] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[#101917]">
              Chronological Audit Log
            </h2>
            <span className="rounded-md border border-[#e2e7e4] bg-[#f1f4f2] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#5e6d69]">
              Append-Only
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#5e6d69]">
            Every payment, void, fee change, roster import, and officer update.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isLoading && !errorMessage && (
            <span className="rounded-full border border-[#e2e7e4] bg-[#f1f4f2] px-2.5 py-0.5 font-mono text-xs font-medium text-[#4a5854]">
              {total} event{total === 1 ? "" : "s"}
            </span>
          )}
          <Select
            value={eventType || ALL_EVENT_TYPES}
            onValueChange={(value) => {
              setIsLoading(true);
              setEventType(value === ALL_EVENT_TYPES ? "" : value);
              setOffset(0);
            }}
          >
            <SelectTrigger
              aria-label="Filter audit logs by event type"
              className="w-full sm:w-[210px] bg-white"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_EVENT_TYPES}>All Event Types</SelectItem>
              {EVENT_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void retry()}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
          >
            <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-[#e2e7e4] bg-[#f6f7f6] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
            <tr>
              <th className="px-5 py-3">Timestamp (PHT)</th>
              <th className="px-5 py-3">Event</th>
              <th className="px-5 py-3">Actor</th>
              <th className="px-5 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e2e7e4]">
            {isLoading &&
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-5 py-3.5">
                    <div className="h-4 w-36 rounded bg-slate-100" />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="h-5 w-32 rounded bg-slate-200" />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="h-4 w-28 rounded bg-slate-100" />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="h-4 w-56 rounded bg-slate-100" />
                  </td>
                </tr>
              ))}

            {!isLoading &&
              logs.map((entry) => {
                const styles = eventBadgeStyles(entry.eventType);
                return (
                  <tr key={entry.id} className="transition hover:bg-[#f6f7f6]/70">
                    <td className="px-5 py-3 font-mono text-xs text-[#5e6d69] whitespace-nowrap">
                      {formatManilaDateTime(entry.createdAtUtc)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${styles.badge}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${styles.dot}`}
                        />
                        <span>{entry.eventType}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <p className="text-xs font-medium text-[#101917]">{entry.actorFullName}</p>
                      <p className="font-mono text-[11px] text-[#5e6d69]">@{entry.actorUsername}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#4a5854]">
                      {summarizeMetadata(entry)}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {!isLoading && !errorMessage && logs.length === 0 && (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
            <ClipboardList size={22} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#101917]">No audit events match this filter</p>
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e7e4] bg-[#f6f7f6] px-5 py-3">
          <span className="font-mono text-xs text-[#5e6d69]">
            Showing {pageStart}–{pageEnd} of {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={offset === 0 || isLoading}
              onClick={() => {
                setIsLoading(true);
                setOffset((prev) => Math.max(0, prev - PAGE_SIZE));
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
            >
              <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={offset + PAGE_SIZE >= total || isLoading}
              onClick={() => {
                setIsLoading(true);
                setOffset((prev) => prev + PAGE_SIZE);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
            >
              <span>Next</span>
              <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
