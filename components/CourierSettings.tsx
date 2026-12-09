"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { errorText, formatWhen } from "@/lib/courier";
import type {
  CourierAccount,
  CourierProviderId,
  CourierProviderInfo,
  LocationOption,
} from "@/lib/types";

/**
 * Settings → Courier delivery.
 *
 * A shop connects its OWN Steadfast / Pathao / RedX merchant account, so
 * parcels, delivery charges and the cash the courier collects stay between
 * the shop and the courier. Keys are write-only: they are tested, encrypted
 * on the server, and never sent back — only the last 4 characters are shown.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3456";

const inputClass =
  "w-full border border-[var(--color-border)] rounded-[12px] px-4 py-2.5 text-[var(--color-ink-900)] focus:outline-none focus:ring-2 focus:ring-[var(--color-emerald-600)]";
const labelClass = "block text-sm font-medium text-[var(--color-ink-700)] mb-1.5";
const primaryBtn =
  "bg-[var(--color-emerald-700)] text-white rounded-[var(--radius-pill)] px-5 py-2 text-sm font-medium hover:bg-[var(--color-emerald-900)] disabled:opacity-50";
const ghostBtn =
  "text-sm px-3.5 py-1.5 rounded-[var(--radius-pill)] border border-[var(--color-border)] text-[var(--color-ink-700)] hover:bg-[var(--color-cream-100)] disabled:opacity-50";

const WHERE_TO_GET: Record<CourierProviderId, { text: string; href: string }> = {
  STEADFAST: {
    text: "Steadfast merchant panel → API settings (API key + Secret key)",
    href: "https://steadfast.com.bd/login",
  },
  PATHAO: {
    text: "merchant.pathao.com → Courier → Developer API (Client ID + Client secret). Email/password = your Pathao login.",
    href: "https://merchant.pathao.com/courier/developer-api",
  },
  REDX: {
    text: "redx.com.bd merchant panel → Developer API → Request token",
    href: "https://redx.com.bd/developer-api/",
  },
};

const WEBHOOK_HELP: Record<CourierProviderId, string> = {
  STEADFAST:
    "In the Steadfast panel open Tools → Webhook, paste this URL and save. Status updates then arrive instantly.",
  PATHAO:
    "In the Pathao Developer API page, open Webhook integration, paste this URL as the Callback URL, paste the secret below as the Secret, and tick all order events.",
  REDX: "In the RedX Developer API page, paste this URL in the Webhook / callback URL box and save.",
};

export default function CourierSettings({ orgId, token }: { orgId: string; token: string }) {
  const [providers, setProviders] = useState<CourierProviderInfo[]>([]);
  const [accounts, setAccounts] = useState<CourierAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adding, setAdding] = useState<CourierProviderId | null>(null);

  async function load() {
    setLoadError(null);
    try {
      const res = await api.get<{ accounts: CourierAccount[]; providers: CourierProviderInfo[] }>(
        `/couriers/organizations/${orgId}/accounts`,
        token,
      );
      setAccounts(res.accounts);
      setProviders(res.providers);
    } catch (e) {
      setLoadError(errorText(e, "Couldn't load courier settings"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, token]);

  if (loading) {
    return (
      <div className="bg-white rounded-[var(--radius-card)] shadow-card p-5 max-w-xl">
        <div className="h-4 w-40 bg-[var(--color-cream-100)] rounded animate-pulse mb-3" />
        <div className="h-3 w-full bg-[var(--color-cream-100)] rounded animate-pulse mb-2" />
        <div className="h-3 w-2/3 bg-[var(--color-cream-100)] rounded animate-pulse" />
      </div>
    );
  }

  const connectedIds = new Set(accounts.map((a) => a.provider));
  const notConnected = providers.filter((p) => !connectedIds.has(p.id));

  return (
    <div className="space-y-4 max-w-xl" data-testid="courier-settings">
      <div className="bg-white rounded-[var(--radius-card)] shadow-card p-5">
        <h3 className="font-display font-semibold text-[var(--color-ink-900)]">Courier delivery</h3>
        <p className="text-xs text-[var(--color-ink-500)] mt-1 leading-relaxed">
          Send orders anywhere in Bangladesh with Steadfast, Pathao or RedX. Connect your own
          courier merchant account below — the courier picks the parcel up from you, delivers it,
          collects cash on delivery, and pays you through your courier account. Muktagacha never
          holds that money.
        </p>
        {loadError && (
          <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mt-3">{loadError}</p>
        )}
      </div>

      {accounts.map((a) => (
        <ConnectedCard
          key={a.id}
          account={a}
          info={providers.find((p) => p.id === a.provider)}
          orgId={orgId}
          token={token}
          onChanged={load}
        />
      ))}

      {adding ? (
        <ConnectForm
          info={providers.find((p) => p.id === adding)!}
          orgId={orgId}
          token={token}
          onCancel={() => setAdding(null)}
          onConnected={() => {
            setAdding(null);
            load();
          }}
        />
      ) : (
        notConnected.length > 0 && (
          <div className="bg-white rounded-[var(--radius-card)] shadow-card p-5">
            <p className="text-sm font-medium text-[var(--color-ink-900)] mb-3">
              {accounts.length === 0 ? "Connect a courier" : "Add another courier"}
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {notConnected.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setAdding(p.id)}
                  className="text-left border border-[var(--color-border)] rounded-[12px] px-3.5 py-3 hover:border-[var(--color-emerald-600)] hover:bg-[var(--color-emerald-50)] transition-colors"
                >
                  <span className="block text-sm font-medium text-[var(--color-ink-900)]">
                    {p.label.replace(" (beta)", "")}
                    {p.beta && (
                      <span className="ml-1.5 text-[10px] uppercase tracking-wide bg-[var(--color-gold-50)] text-[var(--color-gold-600)] px-1.5 py-0.5 rounded">
                        beta
                      </span>
                    )}
                  </span>
                  <span className="block text-xs text-[var(--color-ink-500)] mt-0.5">
                    {p.id === "PATHAO"
                      ? "Price check + area picker"
                      : p.id === "STEADFAST"
                        ? "Just address + phone"
                        : "Area picker, cancel by API"}
                  </span>
                </button>
              ))}
            </div>
            {providers.some((p) => p.platformAvailable) && (
              <p className="text-xs text-[var(--color-ink-500)] mt-3">
                No courier account? You can also send with Muktagacha&apos;s shared account
                ({providers.filter((p) => p.platformAvailable).map((p) => p.label).join(", ")}).
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}

function ConnectForm({
  info,
  orgId,
  token,
  onCancel,
  onConnected,
}: {
  info: CourierProviderInfo;
  orgId: string;
  token: string;
  onCancel: () => void;
  onConnected: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [sandbox, setSandbox] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const where = WHERE_TO_GET[info.id];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post(
        `/couriers/organizations/${orgId}/accounts`,
        { provider: info.id, credentials: values, sandbox: info.capabilities.sandbox ? sandbox : undefined },
        token,
      );
      setValues({});
      onConnected();
    } catch (err) {
      setError(errorText(err, "Couldn't connect"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="bg-white rounded-[var(--radius-card)] shadow-card p-5 space-y-3"
      data-testid="courier-connect-form"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-display font-semibold text-[var(--color-ink-900)]">Connect {info.label}</h4>
        <button type="button" onClick={onCancel} className="text-xs text-[var(--color-ink-500)] hover:text-[var(--color-ink-900)]">
          Cancel
        </button>
      </div>
      <p className="text-xs text-[var(--color-ink-500)]">
        Where to find these:{" "}
        <a href={where.href} target="_blank" rel="noopener noreferrer" className="underline">
          {where.text}
        </a>
      </p>
      {info.credentialFields.map((f) => (
        <div key={f.key}>
          <label className={labelClass} htmlFor={`cf-${f.key}`}>
            {f.label}
          </label>
          <input
            id={`cf-${f.key}`}
            required={!f.optional}
            type={f.secret ? "password" : f.key === "username" ? "email" : "text"}
            autoComplete="off"
            spellCheck={false}
            value={values[f.key] ?? ""}
            onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            placeholder={f.secret ? "Kept encrypted, never shown again" : ""}
            className={inputClass}
          />
        </div>
      ))}
      {info.capabilities.sandbox && (
        <label className="flex items-start gap-2 text-xs text-[var(--color-ink-700)]">
          <input type="checkbox" checked={sandbox} onChange={(e) => setSandbox(e.target.checked)} className="mt-0.5" />
          <span>
            These are <b>test (sandbox)</b> keys — parcels are not real and no rider comes. Leave
            unticked for your real account.
          </span>
        </label>
      )}
      {info.id === "STEADFAST" && (
        <p className="text-xs text-[var(--color-ink-500)]">
          Steadfast has no test mode, and locks the API after several wrong tries — copy the keys
          carefully.
        </p>
      )}
      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      <button type="submit" disabled={saving} className={primaryBtn}>
        {saving ? "Checking keys..." : "Test & connect"}
      </button>
      <p className="text-xs text-[var(--color-ink-300)]">
        We check the keys with one read-only call before saving. No parcel is created.
      </p>
    </form>
  );
}

function ConnectedCard({
  account,
  info,
  orgId,
  token,
  onChanged,
}: {
  account: CourierAccount;
  info?: CourierProviderInfo;
  orgId: string;
  token: string;
  onChanged: () => void;
}) {
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [stores, setStores] = useState<LocationOption[] | null>(null);
  const [storeId, setStoreId] = useState(account.defaultStoreId ?? "");
  const [savingStore, setSavingStore] = useState(false);
  const [showWebhook, setShowWebhook] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const slug = account.provider.toLowerCase();
  const webhookUrl = account.webhookUrl ?? `${API_URL.replace(/\/+$/, "")}${account.webhookPath}`;

  useEffect(() => {
    if (account.provider !== "PATHAO") return;
    api
      .get<LocationOption[]>(`/couriers/organizations/${orgId}/pathao/locations?kind=stores`, token)
      .then(setStores)
      .catch(() => setStores([]));
  }, [account.provider, orgId, token]);

  async function test() {
    setTesting(true);
    setTestMsg(null);
    try {
      const r = await api.post<{ ok: boolean; message: string }>(
        `/couriers/organizations/${orgId}/accounts/${slug}/test`,
        {},
        token,
      );
      setTestMsg(r);
    } catch (e) {
      setTestMsg({ ok: false, message: errorText(e, "Test failed") });
    } finally {
      setTesting(false);
    }
  }

  async function saveStore(id: string) {
    setStoreId(id);
    setSavingStore(true);
    try {
      await api.patch(`/couriers/organizations/${orgId}/accounts/${slug}`, { defaultStoreId: id || null }, token);
      onChanged();
    } finally {
      setSavingStore(false);
    }
  }

  async function disconnect() {
    if (!window.confirm(`Disconnect ${info?.label ?? account.provider}? Parcels already sent are not affected, but their status will stop updating until you reconnect.`)) return;
    await api.delete(`/couriers/organizations/${orgId}/accounts/${slug}`, token);
    onChanged();
  }

  function copy(text: string, what: string) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    });
  }

  const ok = testMsg ? testMsg.ok : account.lastTestOk !== false;

  return (
    <div className="bg-white rounded-[var(--radius-card)] shadow-card p-5 space-y-3" data-testid={`courier-card-${slug}`}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="font-medium text-[var(--color-ink-900)]">{info?.label ?? account.provider}</p>
          <p className="text-xs text-[var(--color-ink-500)] mt-0.5">
            Key {account.keyHint ?? "••••"}
            {account.lastTestedAt && <> · checked {formatWhen(account.lastTestedAt)}</>}
          </p>
        </div>
        <span
          className={`text-xs font-medium px-2.5 py-1 rounded-full ${
            ok
              ? "bg-[var(--color-emerald-50)] text-[var(--color-emerald-700)]"
              : "bg-red-50 text-red-700"
          }`}
        >
          {ok ? "Connected" : "Needs attention"}
        </span>
      </div>

      {(testMsg?.message || account.lastTestMessage) && (
        <p
          className={`text-xs rounded-lg px-3 py-2 ${
            ok ? "bg-[var(--color-cream-100)] text-[var(--color-ink-700)]" : "bg-red-50 text-red-700"
          }`}
        >
          {testMsg?.message ?? account.lastTestMessage}
        </p>
      )}

      {account.provider === "PATHAO" && (
        <div>
          <label className={labelClass} htmlFor="pathao-store">
            Pickup store
          </label>
          <select
            id="pathao-store"
            value={storeId}
            disabled={savingStore || stores === null}
            onChange={(e) => saveStore(e.target.value)}
            className={inputClass}
          >
            <option value="">{stores === null ? "Loading stores..." : "Choose the store Pathao collects from"}</option>
            {(stores ?? []).map((s) => (
              <option key={s.id} value={String(s.id)} disabled={s.extra?.isActive === false}>
                {s.name}
                {s.extra?.isActive === false ? " (inactive)" : ""}
              </option>
            ))}
          </select>
          {stores && stores.length === 0 && (
            <p className="text-xs text-[var(--color-ink-500)] mt-1">
              No stores yet — add your shop as a store in the Pathao merchant panel (approval takes
              about an hour), then come back.
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={test} disabled={testing} className={ghostBtn}>
          {testing ? "Testing..." : "Test connection"}
        </button>
        <button onClick={() => setShowWebhook((v) => !v)} className={ghostBtn}>
          {showWebhook ? "Hide live updates setup" : "Set up live updates"}
        </button>
        <button onClick={disconnect} className="text-sm px-3.5 py-1.5 text-[var(--color-ink-500)] hover:text-red-600 ml-auto">
          Disconnect
        </button>
      </div>

      {showWebhook && (
        <div className="border border-[var(--color-border)] rounded-[12px] p-3.5 space-y-2.5 bg-[var(--color-cream-50)]">
          <p className="text-xs text-[var(--color-ink-700)]">{WEBHOOK_HELP[account.provider]}</p>
          <CopyRow label="Webhook URL" value={webhookUrl} copied={copied === "url"} onCopy={() => copy(webhookUrl, "url")} />
          {account.provider !== "REDX" && (
            <CopyRow
              label={account.provider === "PATHAO" ? "Secret" : "Auth token (optional)"}
              value={account.webhookToken}
              masked
              copied={copied === "secret"}
              onCopy={() => copy(account.webhookToken, "secret")}
            />
          )}
          <p className="text-[11px] text-[var(--color-ink-500)]">
            Optional — without it, statuses still update automatically about every 30 minutes.
          </p>
        </div>
      )}
    </div>
  );
}

function CopyRow({
  label,
  value,
  masked,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  masked?: boolean;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium text-[var(--color-ink-500)] mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 min-w-0 truncate text-xs bg-white border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-[var(--color-ink-700)]">
          {masked ? `${value.slice(0, 6)}••••••••${value.slice(-4)}` : value}
        </code>
        <button
          type="button"
          onClick={onCopy}
          className="text-xs px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-white hover:bg-[var(--color-cream-100)] flex-shrink-0"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
