"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  COURIER_NAME,
  SHIPMENT_STATUS_LABEL,
  SHIPMENT_STATUS_STYLE,
  errorText,
  formatWhen,
} from "@/lib/courier";
import type {
  CourierProviderId,
  CourierProviderInfo,
  LocationOption,
  Order,
  Shipment,
} from "@/lib/types";

/**
 * Vendor order → "Send with courier".
 *
 * Collapsed: shows the latest parcel (courier, tracking code, status) or a
 * "Send with courier" button. Expanded: either the booking form (recipient
 * prefilled from the order, COD = unpaid total) or the parcel's live status
 * timeline with refresh / cancel / public tracking link.
 */

type Prefill = {
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: number;
  orderTotal: number;
  paymentMethod: string;
  itemDescription: string;
  itemQuantity: number;
  connected: { provider: CourierProviderId; defaultStoreId?: string | null; keyHint?: string | null }[];
  providers: CourierProviderInfo[];
};

const inputClass =
  "w-full border border-[var(--color-border)] rounded-[10px] px-3 py-2 text-sm text-[var(--color-ink-900)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-emerald-600)]";
const labelClass = "block text-xs font-medium text-[var(--color-ink-700)] mb-1";

function validPhone(p: string) {
  let d = p.replace(/\D/g, "");
  if (d.startsWith("880")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("1")) d = `0${d}`;
  return /^01[3-9]\d{8}$/.test(d);
}

export default function CourierShipmentPanel({
  order,
  token,
  onOrderChanged,
  defaultOpen = false,
}: {
  order: Order;
  token: string;
  onOrderChanged?: () => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [shipments, setShipments] = useState<Shipment[] | null>(null);
  const latestSummary = order.shipments?.[0];

  async function loadShipments() {
    try {
      setShipments(await api.get<Shipment[]>(`/couriers/orders/${order.id}/shipments`, token));
    } catch {
      setShipments([]);
    }
  }

  useEffect(() => {
    if (open && shipments === null) loadShipments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const active = (shipments ?? []).find((s) => s.status !== "CANCELLED" && s.status !== "RETURNED");
  const latest = shipments?.[0];
  const canSend = ["PENDING", "CONFIRMED", "OUT_FOR_DELIVERY"].includes(order.status);
  const summary = latest ?? latestSummary;

  return (
    <div className="mt-2 pt-2 border-t border-[var(--color-border)]" data-testid="courier-panel">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {summary ? (
          <p className="text-xs text-[var(--color-ink-700)] flex items-center gap-1.5 flex-wrap">
            <TruckIcon />
            <span className="font-medium">{COURIER_NAME[summary.provider] ?? summary.provider}</span>
            <span className="text-[var(--color-ink-500)]">{summary.trackingCode ?? summary.consignmentId}</span>
            <span className={`px-2 py-0.5 rounded-full font-medium ${SHIPMENT_STATUS_STYLE[summary.status]}`}>
              {SHIPMENT_STATUS_LABEL[summary.status]}
            </span>
          </p>
        ) : (
          <p className="text-xs text-[var(--color-ink-500)] flex items-center gap-1.5">
            <TruckIcon />
            Nationwide courier
          </p>
        )}
        {(summary || canSend) && (
          <button
            onClick={() => setOpen((v) => !v)}
            className={`text-xs px-3 py-1.5 rounded-full font-medium ${
              summary
                ? "bg-white border border-[var(--color-border)] text-[var(--color-ink-700)] hover:bg-[var(--color-cream-100)]"
                : "bg-[var(--color-emerald-700)] text-white hover:bg-[var(--color-emerald-900)]"
            }`}
          >
            {open ? "Close" : summary ? "Track parcel" : "Send with courier"}
          </button>
        )}
      </div>

      {open && shipments === null && <p className="text-xs text-[var(--color-ink-500)] mt-3">Loading...</p>}

      {open && shipments !== null && (
        <div className="mt-3">
          {active ? (
            <ShipmentDetail
              shipment={active}
              token={token}
              onUpdated={(s) => {
                setShipments((prev) => (prev ?? []).map((x) => (x.id === s.id ? s : x)));
                onOrderChanged?.();
              }}
            />
          ) : canSend ? (
            <>
              {latest && (
                <p className="text-xs text-[var(--color-ink-500)] mb-2">
                  Previous parcel {latest.trackingCode ?? latest.consignmentId} was{" "}
                  {SHIPMENT_STATUS_LABEL[latest.status].toLowerCase()}. You can send it again.
                </p>
              )}
              <SendForm
                order={order}
                token={token}
                onSent={(s) => {
                  setShipments((prev) => [s, ...(prev ?? [])]);
                  onOrderChanged?.();
                }}
              />
            </>
          ) : latest ? (
            <ShipmentDetail shipment={latest} token={token} onUpdated={() => loadShipments()} />
          ) : null}
        </div>
      )}
    </div>
  );
}

function SendForm({ order, token, onSent }: { order: Order; token: string; onSent: (s: Shipment) => void }) {
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [provider, setProvider] = useState<CourierProviderId | "">("");
  const [form, setForm] = useState({
    recipientName: "",
    recipientPhone: "",
    recipientAddress: "",
    codAmount: "0",
    weightKg: "0.5",
    note: "",
  });
  // Pathao
  const [cities, setCities] = useState<LocationOption[]>([]);
  const [zones, setZones] = useState<LocationOption[]>([]);
  const [areas, setAreas] = useState<LocationOption[]>([]);
  const [cityId, setCityId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [locError, setLocError] = useState<string | null>(null);
  // RedX
  const [redxQuery, setRedxQuery] = useState("");
  const [redxAreas, setRedxAreas] = useState<LocationOption[]>([]);
  const [redxAreaId, setRedxAreaId] = useState("");

  const [quote, setQuote] = useState<{ deliveryCharge: number; codCharge?: number | null } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const orgId = order.organizationId;

  useEffect(() => {
    api
      .get<Prefill>(`/couriers/orders/${order.id}/prefill`, token)
      .then((p) => {
        setPrefill(p);
        setForm((f) => ({
          ...f,
          recipientName: p.recipientName,
          recipientPhone: p.recipientPhone,
          recipientAddress: p.recipientAddress,
          codAmount: String(Math.round(p.codAmount)),
          weightKg: String(Math.max(0.5, Math.min(10, 0.5 * Math.ceil(p.itemQuantity / 2)))),
        }));
        const usable = p.providers.filter((x) => p.connected.some((c) => c.provider === x.id) || x.platformAvailable);
        if (usable.length === 1) setProvider(usable[0].id);
      })
      .catch((e) => setLoadError(errorText(e, "Couldn't load order details")));
  }, [order.id, token]);

  const usable = useMemo(
    () => (prefill ? prefill.providers.filter((x) => prefill.connected.some((c) => c.provider === x.id) || x.platformAvailable) : []),
    [prefill],
  );

  // Pathao cascading pickers
  useEffect(() => {
    setQuote(null);
    if (provider !== "PATHAO") return;
    setLocError(null);
    api
      .get<LocationOption[]>(`/couriers/organizations/${orgId}/pathao/locations?kind=cities`, token)
      .then(setCities)
      .catch((e) => setLocError(errorText(e, "Couldn't load Pathao cities")));
  }, [provider, orgId, token]);

  useEffect(() => {
    setZones([]);
    setZoneId("");
    setAreas([]);
    setAreaId("");
    if (provider !== "PATHAO" || !cityId) return;
    api
      .get<LocationOption[]>(`/couriers/organizations/${orgId}/pathao/locations?kind=zones&cityId=${cityId}`, token)
      .then(setZones)
      .catch((e) => setLocError(errorText(e)));
  }, [cityId, provider, orgId, token]);

  useEffect(() => {
    setAreas([]);
    setAreaId("");
    if (provider !== "PATHAO" || !zoneId) return;
    api
      .get<LocationOption[]>(`/couriers/organizations/${orgId}/pathao/locations?kind=areas&zoneId=${zoneId}`, token)
      .then(setAreas)
      .catch((e) => setLocError(errorText(e)));
  }, [zoneId, provider, orgId, token]);

  // Pathao price check once city + zone are picked
  useEffect(() => {
    setQuote(null);
    if (provider !== "PATHAO" || !cityId || !zoneId) return;
    const t = setTimeout(() => {
      api
        .post<{ deliveryCharge: number; codCharge?: number | null }>(
          `/couriers/organizations/${orgId}/quote`,
          {
            provider: "PATHAO",
            cityId: Number(cityId),
            zoneId: Number(zoneId),
            weightKg: Number(form.weightKg) || 0.5,
            codAmount: Number(form.codAmount) || 0,
          },
          token,
        )
        .then(setQuote)
        .catch(() => setQuote(null));
    }, 400);
    return () => clearTimeout(t);
  }, [provider, cityId, zoneId, form.weightKg, form.codAmount, orgId, token]);

  async function searchRedx() {
    if (!redxQuery.trim()) return;
    setLocError(null);
    const q = /^\d{4}$/.test(redxQuery.trim()) ? `postCode=${redxQuery.trim()}` : `district=${encodeURIComponent(redxQuery.trim())}`;
    try {
      setRedxAreas(await api.get<LocationOption[]>(`/couriers/organizations/${orgId}/redx/locations?kind=areas&${q}`, token));
    } catch (e) {
      setLocError(errorText(e, "Couldn't load RedX areas"));
    }
  }

  const name = (list: LocationOption[], id: string) => list.find((x) => String(x.id) === id)?.name;
  const phoneOk = validPhone(form.recipientPhone);
  const cod = Number(form.codAmount);
  const formReady =
    !!provider &&
    form.recipientName.trim().length >= 3 &&
    phoneOk &&
    form.recipientAddress.trim().length >= 10 &&
    cod >= 0 &&
    (provider !== "PATHAO" || (!!cityId && !!zoneId)) &&
    (provider !== "REDX" || !!redxAreaId);

  async function send() {
    if (!provider) return;
    setSending(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        provider,
        recipientName: form.recipientName.trim(),
        recipientPhone: form.recipientPhone.trim(),
        recipientAddress: form.recipientAddress.trim(),
        codAmount: cod,
        weightKg: Number(form.weightKg) || 0.5,
        note: form.note.trim() || undefined,
        itemDescription: prefill?.itemDescription || undefined,
      };
      if (provider === "PATHAO") {
        Object.assign(body, {
          cityId: Number(cityId),
          zoneId: Number(zoneId),
          areaId: areaId ? Number(areaId) : undefined,
          cityName: name(cities, cityId),
          zoneName: name(zones, zoneId),
          areaName: areaId ? name(areas, areaId) : undefined,
        });
      }
      if (provider === "REDX") {
        Object.assign(body, { deliveryAreaId: Number(redxAreaId), deliveryAreaName: name(redxAreas, redxAreaId) });
      }
      const s = await api.post<Shipment>(`/couriers/orders/${order.id}/shipments`, body, token);
      onSent(s);
    } catch (e) {
      setError(errorText(e, "The courier didn't accept this parcel"));
      setConfirming(false);
    } finally {
      setSending(false);
    }
  }

  if (loadError) return <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{loadError}</p>;
  if (!prefill) return <p className="text-xs text-[var(--color-ink-500)]">Loading...</p>;

  if (usable.length === 0) {
    return (
      <div className="text-xs text-[var(--color-ink-700)] bg-[var(--color-cream-100)] rounded-[12px] px-3.5 py-3" data-testid="courier-not-connected">
        <p className="font-medium text-[var(--color-ink-900)] mb-1">No courier connected yet</p>
        <p>
          Go to <b>Settings → Courier delivery</b> and connect your Steadfast, Pathao or RedX
          merchant account. After that you can send this order anywhere in Bangladesh from here.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[var(--color-cream-50)] border border-[var(--color-border)] rounded-[14px] p-3.5 space-y-3" data-testid="courier-send-form">
      <div>
        <p className={labelClass}>Courier</p>
        <div className="flex flex-wrap gap-1.5">
          {usable.map((p) => {
            const own = prefill.connected.some((c) => c.provider === p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setProvider(p.id)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium border ${
                  provider === p.id
                    ? "bg-[var(--color-emerald-700)] text-white border-[var(--color-emerald-700)]"
                    : "bg-white text-[var(--color-ink-700)] border-[var(--color-border)] hover:bg-[var(--color-emerald-50)]"
                }`}
              >
                {COURIER_NAME[p.id]}
                {!own && " (Muktagacha account)"}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="cs-name">Recipient name</label>
          <input id="cs-name" className={inputClass} value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} />
        </div>
        <div>
          <label className={labelClass} htmlFor="cs-phone">Mobile number</label>
          <input
            id="cs-phone"
            inputMode="tel"
            className={`${inputClass} ${form.recipientPhone && !phoneOk ? "border-red-400" : ""}`}
            value={form.recipientPhone}
            onChange={(e) => setForm({ ...form, recipientPhone: e.target.value })}
            placeholder="01XXXXXXXXX"
          />
          {form.recipientPhone && !phoneOk && <p className="text-[11px] text-red-600 mt-0.5">Must be an 11-digit number starting 01</p>}
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="cs-address">Full delivery address</label>
        <textarea
          id="cs-address"
          rows={2}
          className={inputClass}
          value={form.recipientAddress}
          onChange={(e) => setForm({ ...form, recipientAddress: e.target.value })}
          placeholder="House, road, village/area, thana, district"
        />
      </div>

      {provider === "PATHAO" && (
        <div className="grid gap-3 sm:grid-cols-3" data-testid="pathao-pickers">
          <div>
            <label className={labelClass} htmlFor="cs-city">City / district</label>
            <select id="cs-city" className={inputClass} value={cityId} onChange={(e) => setCityId(e.target.value)}>
              <option value="">{cities.length ? "Choose" : "Loading..."}</option>
              {cities.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="cs-zone">Zone / thana</label>
            <select id="cs-zone" className={inputClass} value={zoneId} disabled={!cityId} onChange={(e) => setZoneId(e.target.value)}>
              <option value="">{cityId && !zones.length ? "Loading..." : "Choose"}</option>
              {zones.map((z) => (
                <option key={z.id} value={String(z.id)}>{z.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="cs-area">Area (optional)</label>
            <select id="cs-area" className={inputClass} value={areaId} disabled={!zoneId} onChange={(e) => setAreaId(e.target.value)}>
              <option value="">Choose</option>
              {areas.map((a) => (
                <option key={a.id} value={String(a.id)}>
                  {a.name}
                  {a.extra?.homeDelivery === false ? " (pickup point only)" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {provider === "REDX" && (
        <div>
          <label className={labelClass} htmlFor="cs-redx">RedX delivery area</label>
          <div className="flex gap-2">
            <input
              id="cs-redx"
              className={inputClass}
              placeholder="Post code (e.g. 2210) or district"
              value={redxQuery}
              onChange={(e) => setRedxQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), searchRedx())}
            />
            <button type="button" onClick={searchRedx} className="text-xs px-3 rounded-[10px] border border-[var(--color-border)] bg-white flex-shrink-0">
              Find
            </button>
          </div>
          {redxAreas.length > 0 && (
            <select className={`${inputClass} mt-2`} value={redxAreaId} onChange={(e) => setRedxAreaId(e.target.value)}>
              <option value="">Choose area</option>
              {redxAreas.map((a) => (
                <option key={a.id} value={String(a.id)}>{a.name}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {locError && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{locError}</p>}

      <div className="grid gap-3 grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="cs-cod">Cash to collect (৳)</label>
          <input id="cs-cod" inputMode="numeric" className={inputClass} value={form.codAmount} onChange={(e) => setForm({ ...form, codAmount: e.target.value.replace(/[^\d.]/g, "") })} />
          <p className="text-[11px] text-[var(--color-ink-500)] mt-0.5">
            {prefill.paymentMethod === "CASH_ON_DELIVERY" ? "Cash on delivery — full order total" : prefill.codAmount > 0 ? "Payment not verified yet — collecting total" : "Already paid — 0 to collect"}
          </p>
        </div>
        <div>
          <label className={labelClass} htmlFor="cs-weight">Weight (kg)</label>
          <input id="cs-weight" inputMode="decimal" className={inputClass} value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value.replace(/[^\d.]/g, "") })} />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="cs-note">Note for the rider (optional)</label>
        <input id="cs-note" className={inputClass} value={form.note} maxLength={240} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Call before coming" />
      </div>

      {quote && (
        <p className="text-xs text-[var(--color-ink-700)] bg-white border border-[var(--color-border)] rounded-lg px-3 py-2">
          Pathao delivery charge: <b>৳{quote.deliveryCharge}</b>
          {quote.codCharge ? <> + COD charge about ৳{quote.codCharge}</> : null} — taken from what Pathao pays you.
        </p>
      )}

      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      {!confirming ? (
        <button
          type="button"
          disabled={!formReady}
          onClick={() => setConfirming(true)}
          className="w-full sm:w-auto bg-[var(--color-emerald-700)] text-white rounded-[var(--radius-pill)] px-5 py-2 text-sm font-medium hover:bg-[var(--color-emerald-900)] disabled:opacity-40"
        >
          Review & send
        </button>
      ) : (
        <div className="bg-white border border-[var(--color-emerald-600)] rounded-[12px] p-3 space-y-2" data-testid="courier-confirm">
          <p className="text-sm text-[var(--color-ink-900)]">
            Book a real <b>{provider && COURIER_NAME[provider]}</b> parcel to <b>{form.recipientName}</b> ({form.recipientPhone}),
            collecting <b>৳{cod || 0}</b>?
          </p>
          <p className="text-xs text-[var(--color-ink-500)]">The courier will come to pick it up. Delivery charges apply from your courier account.</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={send}
              className="bg-[var(--color-emerald-700)] text-white rounded-[var(--radius-pill)] px-4 py-1.5 text-sm font-medium hover:bg-[var(--color-emerald-900)] disabled:opacity-50"
            >
              {sending ? "Booking..." : "Yes, send parcel"}
            </button>
            <button type="button" disabled={sending} onClick={() => setConfirming(false)} className="text-sm px-3 text-[var(--color-ink-500)]">
              Back
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ShipmentDetail({
  shipment,
  token,
  onUpdated,
}: {
  shipment: Shipment;
  token: string;
  onUpdated: (s: Shipment) => void;
}) {
  const [busy, setBusy] = useState<"refresh" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const events = [...(shipment.events ?? [])].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  async function refresh() {
    setBusy("refresh");
    setError(null);
    try {
      onUpdated(await api.post<Shipment>(`/couriers/shipments/${shipment.id}/refresh`, {}, token));
    } catch (e) {
      setError(errorText(e, "Couldn't reach the courier"));
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (!window.confirm("Ask the courier to cancel this parcel?")) return;
    setBusy("cancel");
    setError(null);
    try {
      onUpdated(await api.post<Shipment>(`/couriers/shipments/${shipment.id}/cancel`, {}, token));
    } catch (e) {
      setError(errorText(e, "Couldn't cancel"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="bg-[var(--color-cream-50)] border border-[var(--color-border)] rounded-[14px] p-3.5 space-y-3" data-testid="courier-shipment-detail">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <Info label="Courier" value={shipment.providerLabel ?? COURIER_NAME[shipment.provider]} />
        <Info label="Consignment" value={shipment.consignmentId ?? "—"} mono />
        <Info label="Tracking code" value={shipment.trackingCode ?? "—"} mono />
        <Info label="Cash to collect" value={`৳${shipment.codAmount ?? 0}`} />
        {shipment.deliveryCharge != null && <Info label="Delivery charge" value={`৳${shipment.deliveryCharge}`} />}
        <Info label="To" value={`${shipment.recipientName ?? ""} · ${shipment.recipientPhone ?? ""}`} />
      </div>

      <div>
        <p className="text-xs font-medium text-[var(--color-ink-700)] mb-2">Status</p>
        <ol className="relative border-l-2 border-[var(--color-border)] ml-1.5 space-y-2.5">
          {events.length === 0 && (
            <li className="pl-4 text-xs text-[var(--color-ink-500)]">{SHIPMENT_STATUS_LABEL[shipment.status]}</li>
          )}
          {events.map((ev, i) => (
            <li key={`${ev.at}-${i}`} className="pl-4 relative">
              <span
                className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white ${
                  i === 0 ? "bg-[var(--color-emerald-600)]" : "bg-[var(--color-ink-300)]"
                }`}
              />
              <p className={`text-xs ${i === 0 ? "font-medium text-[var(--color-ink-900)]" : "text-[var(--color-ink-700)]"}`}>
                {SHIPMENT_STATUS_LABEL[ev.status] ?? ev.status}
                {ev.rawStatus && <span className="text-[var(--color-ink-500)] font-normal"> · {ev.rawStatus.replace(/_/g, " ")}</span>}
              </p>
              <p className="text-[11px] text-[var(--color-ink-500)]">{formatWhen(ev.at)}</p>
            </li>
          ))}
        </ol>
      </div>

      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      <div className="flex flex-wrap gap-2 items-center">
        {!shipment.isFinal && (
          <button onClick={refresh} disabled={!!busy} className="text-xs px-3 py-1.5 rounded-full border border-[var(--color-border)] bg-white hover:bg-[var(--color-cream-100)] disabled:opacity-50">
            {busy === "refresh" ? "Checking..." : "Refresh status"}
          </button>
        )}
        {shipment.trackingUrl && (
          <a href={shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-xs px-3 py-1.5 rounded-full border border-[var(--color-border)] bg-white hover:bg-[var(--color-cream-100)]">
            Open courier tracking
          </a>
        )}
        {!shipment.isFinal && shipment.provider === "REDX" && shipment.status === "PENDING" && (
          <button onClick={cancel} disabled={!!busy} className="text-xs px-3 py-1.5 text-red-600 hover:underline disabled:opacity-50">
            {busy === "cancel" ? "Cancelling..." : "Cancel parcel"}
          </button>
        )}
        {!shipment.isFinal && shipment.provider !== "REDX" && (
          <span className="text-[11px] text-[var(--color-ink-500)]">
            To cancel, use your {COURIER_NAME[shipment.provider]} panel before pickup.
          </span>
        )}
        {shipment.lastSyncedAt && (
          <span className="text-[11px] text-[var(--color-ink-300)] sm:ml-auto">Checked {formatWhen(shipment.lastSyncedAt)}</span>
        )}
      </div>
    </div>
  );
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-[var(--color-ink-500)]">{label}</p>
      <p className={`text-[var(--color-ink-900)] truncate ${mono ? "font-mono" : "font-medium"}`}>{value}</p>
    </div>
  );
}

export function TruckIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 7h11v8H3z" />
      <path d="M14 10h4l3 3v2h-7z" />
      <circle cx="7" cy="17" r="1.6" />
      <circle cx="17" cy="17" r="1.6" />
    </svg>
  );
}
