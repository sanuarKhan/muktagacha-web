"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { COURIER_NAME, SHIPMENT_STATUS_LABEL, SHIPMENT_STATUS_STYLE, errorText, formatWhen } from "@/lib/courier";
import type { Shipment, ShipmentStatus } from "@/lib/types";

type AdminShipments = {
  total: number;
  page: number;
  pageSize: number;
  counts: Record<string, number>;
  shipments: Shipment[];
  platform: { id: string; configured: boolean }[];
};

const STATUSES: ShipmentStatus[] = [
  "PENDING",
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "ON_HOLD",
  "DELIVERED",
  "PARTIAL_DELIVERED",
  "RETURNING",
  "RETURNED",
  "CANCELLED",
  "UNKNOWN",
];

/** Admin → Shipments: every courier parcel across all shops, filterable. */
export default function AdminShipmentsTab({ token }: { token: string }) {
  const [data, setData] = useState<AdminShipments | null>(null);
  const [provider, setProvider] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams();
    if (provider) q.set("provider", provider);
    if (status) q.set("status", status);
    if (query) q.set("search", query);
    q.set("page", String(page));
    setError(null);
    api
      .get<AdminShipments>(`/couriers/admin/shipments?${q}`, token)
      .then(setData)
      .catch((e) => setError(errorText(e, "Couldn't load shipments")));
  }, [provider, status, query, page, token]);

  async function syncNow() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const r = await api.post<{ checked?: number; failed?: number; total?: number; skipped?: string }>(`/couriers/admin/sync`, {}, token);
      setSyncMsg(r.skipped ? `Sync ${r.skipped}` : `Checked ${r.checked ?? 0} parcel(s)${r.failed ? `, ${r.failed} failed` : ""}.`);
    } catch (e) {
      setSyncMsg(errorText(e, "Sync failed"));
    } finally {
      setSyncing(false);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const selectClass = "text-sm border border-[var(--color-border)] rounded-[10px] px-2.5 py-2 bg-white";

  return (
    <div className="space-y-4" data-testid="admin-shipments">
      <div className="bg-white rounded-[var(--radius-card)] shadow-card p-4 flex flex-wrap gap-2 items-center">
        <select aria-label="Courier" value={provider} onChange={(e) => { setProvider(e.target.value); setPage(1); }} className={selectClass}>
          <option value="">All couriers</option>
          <option value="STEADFAST">Steadfast</option>
          <option value="PATHAO">Pathao</option>
          <option value="REDX">RedX</option>
        </select>
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={selectClass}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {SHIPMENT_STATUS_LABEL[s]}
              {data?.counts[s] ? ` (${data.counts[s]})` : ""}
            </option>
          ))}
        </select>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
            setPage(1);
          }}
          className="flex gap-2 flex-1 min-w-[200px]"
        >
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Consignment, tracking, phone, name"
            className="flex-1 min-w-0 text-sm border border-[var(--color-border)] rounded-[10px] px-3 py-2"
          />
          <button className="text-sm px-3 rounded-[10px] bg-[var(--color-emerald-700)] text-white">Search</button>
        </form>
        <button onClick={syncNow} disabled={syncing} className="text-sm px-3 py-2 rounded-[10px] border border-[var(--color-border)] hover:bg-[var(--color-cream-100)] disabled:opacity-50">
          {syncing ? "Syncing..." : "Sync statuses now"}
        </button>
      </div>

      {syncMsg && <p className="text-xs text-[var(--color-ink-700)] bg-[var(--color-cream-100)] rounded-lg px-3 py-2">{syncMsg}</p>}
      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      {data && (
        <p className="text-xs text-[var(--color-ink-500)]">
          {data.total} parcel(s). Platform courier accounts:{" "}
          {data.platform.map((p) => `${COURIER_NAME[p.id]} ${p.configured ? "set" : "not set"}`).join(" · ")}
        </p>
      )}

      {data && data.shipments.length === 0 && (
        <p className="text-sm text-[var(--color-ink-500)] bg-white rounded-[var(--radius-card)] shadow-card p-4">
          No courier parcels yet. Shops connect a courier in Settings → Courier delivery, then send orders from their Orders tab.
        </p>
      )}

      {data && data.shipments.length > 0 && (
        <div className="bg-white rounded-[var(--radius-card)] shadow-card overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-xs text-[var(--color-ink-500)] border-b border-[var(--color-border)]">
                <th className="px-4 py-2.5 font-medium">Booked</th>
                <th className="px-4 py-2.5 font-medium">Shop</th>
                <th className="px-4 py-2.5 font-medium">Courier</th>
                <th className="px-4 py-2.5 font-medium">Consignment / tracking</th>
                <th className="px-4 py-2.5 font-medium">Recipient</th>
                <th className="px-4 py-2.5 font-medium text-right">COD</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.shipments.map((s) => (
                <tr key={s.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-4 py-2.5 text-xs text-[var(--color-ink-500)] whitespace-nowrap">{formatWhen(s.createdAt)}</td>
                  <td className="px-4 py-2.5">{s.organization?.name ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    {COURIER_NAME[s.provider]}
                    {s.credentialSource === "PLATFORM" && <span className="block text-[11px] text-[var(--color-gold-600)]">platform account</span>}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">
                    {s.consignmentId ?? "—"}
                    {s.trackingCode && s.trackingCode !== s.consignmentId && <span className="block text-[var(--color-ink-500)]">{s.trackingCode}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {s.recipientName}
                    <span className="block text-[var(--color-ink-500)]">{s.recipientPhone}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right">৳{s.codAmount ?? 0}</td>
                  <td className="px-4 py-2.5">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${SHIPMENT_STATUS_STYLE[s.status]}`}>
                      {SHIPMENT_STATUS_LABEL[s.status]}
                    </span>
                    {s.trackingUrl && (
                      <a href={s.trackingUrl} target="_blank" rel="noopener noreferrer" className="block text-[11px] text-[var(--color-emerald-700)] mt-0.5 hover:underline">
                        Track
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center gap-2 justify-end text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] disabled:opacity-40">Previous</button>
          <span className="text-[var(--color-ink-500)]">Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
