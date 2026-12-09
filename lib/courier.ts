import type { ShipmentStatus } from "./types";

// Plain-language labels + colours for courier parcel statuses, shared by
// vendor, buyer and admin screens.
export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  PENDING: "Booked — waiting for pickup",
  PICKED_UP: "Picked up by courier",
  IN_TRANSIT: "On the way",
  OUT_FOR_DELIVERY: "Out for delivery",
  ON_HOLD: "On hold",
  DELIVERED: "Delivered",
  PARTIAL_DELIVERED: "Partly delivered",
  RETURNING: "Returning to shop",
  RETURNED: "Returned to shop",
  CANCELLED: "Cancelled",
  UNKNOWN: "Status unclear — check courier",
};

export const SHIPMENT_STATUS_STYLE: Record<ShipmentStatus, string> = {
  PENDING: "bg-[var(--color-gold-50)] text-[var(--color-gold-600)]",
  PICKED_UP: "bg-sky-50 text-sky-700",
  IN_TRANSIT: "bg-sky-50 text-sky-700",
  OUT_FOR_DELIVERY: "bg-sky-50 text-sky-700",
  ON_HOLD: "bg-amber-50 text-amber-700",
  DELIVERED: "bg-[var(--color-emerald-50)] text-[var(--color-emerald-700)]",
  PARTIAL_DELIVERED: "bg-[var(--color-emerald-50)] text-[var(--color-emerald-700)]",
  RETURNING: "bg-red-50 text-red-700",
  RETURNED: "bg-red-50 text-red-700",
  CANCELLED: "bg-neutral-100 text-neutral-600",
  UNKNOWN: "bg-neutral-100 text-neutral-600",
};

export const COURIER_NAME: Record<string, string> = {
  STEADFAST: "Steadfast",
  PATHAO: "Pathao",
  REDX: "RedX",
};

export function errorText(e: unknown, fallback = "Something went wrong"): string {
  const m = (e as { message?: string | string[] })?.message;
  if (Array.isArray(m)) return m.join(", ");
  return m || fallback;
}

export function formatWhen(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });
}
