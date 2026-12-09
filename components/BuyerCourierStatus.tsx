"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { COURIER_NAME, SHIPMENT_STATUS_LABEL, SHIPMENT_STATUS_STYLE, formatWhen } from "@/lib/courier";
import type { Order, Shipment } from "@/lib/types";
import { TruckIcon } from "./CourierShipmentPanel";

/**
 * Buyer view of a courier parcel: courier name, tracking code, status and
 * (on the detail page) the status timeline + courier tracking link.
 * Renders nothing for orders delivered by a local rider.
 */
export default function BuyerCourierStatus({
  order,
  token,
  detailed = false,
}: {
  order: Order;
  token?: string | null;
  detailed?: boolean;
}) {
  const summary = order.shipments?.[0];
  const [full, setFull] = useState<Shipment | null>(null);

  useEffect(() => {
    if (!detailed || !summary || !token) return;
    api
      .get<Shipment[]>(`/couriers/orders/${order.id}/shipments`, token)
      .then((rows) => setFull(rows[0] ?? null))
      .catch(() => setFull(null));
  }, [detailed, summary, order.id, token]);

  if (!summary) return null;
  const s = full ?? summary;
  const code = s.trackingCode ?? s.consignmentId;

  return (
    <div className="mt-2 pt-2 border-t border-[var(--color-border)] print:border-0" data-testid="buyer-courier-status">
      <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--color-ink-700)]">
        <TruckIcon />
        <span>
          Sent with <b>{COURIER_NAME[s.provider] ?? s.provider}</b>
        </span>
        {code && (
          <span className="font-mono text-[var(--color-ink-500)]">#{code}</span>
        )}
        <span className={`px-2 py-0.5 rounded-full font-medium ${SHIPMENT_STATUS_STYLE[s.status]}`}>
          {SHIPMENT_STATUS_LABEL[s.status]}
        </span>
      </div>
      {detailed && full && (
        <div className="mt-3 print:hidden">
          {full.events?.length > 0 && (
            <ol className="border-l-2 border-[var(--color-border)] ml-1.5 space-y-2">
              {[...full.events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map((ev, i) => (
                <li key={`${ev.at}-${i}`} className="pl-3 relative">
                  <span
                    className={`absolute -left-[6px] top-1 h-2.5 w-2.5 rounded-full ${
                      i === 0 ? "bg-[var(--color-emerald-600)]" : "bg-[var(--color-ink-300)]"
                    }`}
                  />
                  <p className={`text-xs ${i === 0 ? "font-medium text-[var(--color-ink-900)]" : "text-[var(--color-ink-700)]"}`}>
                    {SHIPMENT_STATUS_LABEL[ev.status] ?? ev.status}
                  </p>
                  <p className="text-[11px] text-[var(--color-ink-500)]">{formatWhen(ev.at)}</p>
                </li>
              ))}
            </ol>
          )}
          {full.trackingUrl && (
            <a
              href={full.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-2 text-xs text-[var(--color-emerald-700)] font-medium hover:underline"
            >
              Track on {COURIER_NAME[full.provider]} →
            </a>
          )}
        </div>
      )}
    </div>
  );
}
