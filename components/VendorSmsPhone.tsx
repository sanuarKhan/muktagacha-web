"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/**
 * Lets a vendor connect THEIR OWN Android phone to the SMS gateway.
 *
 * Why each vendor needs their own phone:
 *  - Customers see the shop's real number, not an unknown one
 *  - The cost lands on the vendor's own SIM bundle (free for the platform)
 *  - Volume spreads across many phones instead of one, so no carrier flags
 *    the platform number as a spam source
 *
 * The password is write-only: it is encrypted server-side and never sent
 * back to the browser, so this component can show connection status but
 * can never re-display the secret.
 */

type Status = {
  connected: boolean;
  phone: string | null;
  linkedAt: string | null;
  online: boolean;
  /** why it's not working: our server / saved login / the phone itself */
  problem?: "server" | "login" | "phone" | null;
  lastSeen?: string | null;
  message: string;
};

function ago(iso?: string | null) {
  if (!iso) return null;
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} ago`;
  return `${Math.round(h / 24)} days ago`;
}

const GATEWAY_URL =
  process.env.NEXT_PUBLIC_SMS_GATEWAY_URL ?? "https://sms-gw.sanurkhan.tech";

export default function VendorSmsPhone({
  orgId,
  token,
}: {
  orgId: string;
  token: string;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const s = await api.get<Status>(
        `/organizations/${orgId}/marketing/sms-phone`,
        token,
      );
      setStatus(s);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, token]);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.post(
        `/organizations/${orgId}/marketing/sms-phone`,
        { login: login.trim(), password: password.trim(), phone: phone.trim() },
        token,
      );
      setLogin("");
      setPassword("");
      setPhone("");
      setShowForm(false);
      await refresh();
    } catch (err: any) {
      const m = err?.message;
      setError(
        typeof m === "string"
          ? m
          : Array.isArray(m)
            ? m[0]
            : "Could not connect. Check the username and password.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function disconnect() {
    if (!confirm("Disconnect this phone? You won't be able to send campaigns until you connect one again.")) return;
    setSaving(true);
    try {
      await api.delete(`/organizations/${orgId}/marketing/sms-phone`, token);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-[var(--radius-card)] bg-white shadow-card p-6 mb-6">
        <p className="text-sm text-[var(--color-ink-500)]">Checking your SMS phone…</p>
      </div>
    );
  }

  const connected = status?.connected ?? false;
  const online = status?.online ?? false;

  return (
    <div className="rounded-[var(--radius-card)] bg-white shadow-card p-6 mb-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-[var(--color-ink-900)]">
            Your SMS phone
          </h3>
          <p className="text-sm text-[var(--color-ink-500)] mt-1 leading-relaxed">
            Campaigns are sent from your own phone and your own number, so
            customers recognise you. There is no charge from us — it uses your
            normal SIM.
          </p>
        </div>
        <span
          className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
            connected && online
              ? "bg-[var(--color-emerald-50)] text-[var(--color-emerald-700)]"
              : connected
                ? "bg-amber-50 text-amber-700"
                : "bg-[var(--color-cream-100)] text-[var(--color-ink-500)]"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              connected && online
                ? "bg-[var(--color-emerald-600)]"
                : connected
                  ? "bg-amber-500"
                  : "bg-[var(--color-ink-300)]"
            }`}
          />
          {connected ? (online ? "Connected" : "Not responding") : "Not set up"}
        </span>
      </div>

      {connected ? (
        <>
          <div className="rounded-[12px] bg-[var(--color-cream-100)] px-4 py-3 text-sm text-[var(--color-ink-700)] mb-4">
            {status?.phone && (
              <p className="mb-1">
                Sending from <strong>{status.phone}</strong>
              </p>
            )}
            <p className="text-[var(--color-ink-500)]">{status?.message}</p>
          </div>

          {online && status?.lastSeen && (
            <p className="text-xs text-[var(--color-ink-500)] -mt-2 mb-4">
              Phone last checked in {ago(status.lastSeen)}.
            </p>
          )}

          {!online && status?.problem === "server" && (
            <div className="rounded-[12px] bg-sky-50 border border-sky-200 px-4 py-3 text-sm text-sky-900 mb-4 leading-relaxed">
              <strong>Our SMS server is having a problem — not your phone.</strong>{" "}
              You don&apos;t need to change anything. Please tap{" "}
              <em>Check again</em> in a few minutes. If it lasts more than an
              hour, contact Muktagacha support.
            </div>
          )}

          {!online && status?.problem === "login" && (
            <div className="rounded-[12px] bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-900 mb-4 leading-relaxed">
              <strong>The saved username/password stopped working.</strong>{" "}
              This happens when the app on your phone is registered again — it
              then gets a new username and password. Tap{" "}
              <em>Disconnect</em>, then <em>Connect my phone</em> and type the
              new details shown in the app.
            </div>
          )}

          {!online && (status?.problem === "phone" || !status?.problem) && (
            // The most common real failure: Android has put the app to sleep,
            // so messages silently stop going out.
            <div className="rounded-[12px] bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900 mb-4 leading-relaxed">
              <strong>Your phone hasn&apos;t checked in{status?.lastSeen ? ` since ${ago(status.lastSeen)}` : ""}.</strong>
              <ol className="list-decimal pl-5 mt-2 space-y-1">
                <li>Make sure the phone is on and has internet (Wi-Fi or data).</li>
                <li>Open the <strong>SMS Gateway</strong> app — if the big button says <em>Start service</em>, tap it.</li>
                <li>Allow the app to run in the background: phone <em>Settings → Apps → SMS Gateway → Battery → Unrestricted</em> (the name differs a little on each phone).</li>
              </ol>
              <p className="mt-2">Then come back and tap <em>Check again</em>.</p>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowGuide((v) => !v)}
              className="px-4 py-2 rounded-[var(--radius-pill)] border border-[var(--color-border)] text-sm font-medium text-[var(--color-ink-700)] hover:bg-[var(--color-cream-100)] transition-colors"
            >
              {showGuide ? "Hide guide" : "Setup guide & help"}
            </button>
            <button
              onClick={refresh}
              className="px-4 py-2 rounded-[var(--radius-pill)] border border-[var(--color-border)] text-sm font-medium text-[var(--color-ink-700)] hover:bg-[var(--color-cream-100)] transition-colors"
            >
              Check again
            </button>
            <button
              onClick={disconnect}
              disabled={saving}
              className="px-4 py-2 rounded-[var(--radius-pill)] border border-rose-200 text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-50"
            >
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="rounded-[12px] bg-[var(--color-cream-100)] px-4 py-3 text-sm text-[var(--color-ink-700)] mb-4 leading-relaxed">
            You need to connect a phone before you can send campaigns to your
            customers.
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowForm((v) => !v)}
              className="px-5 py-2.5 rounded-[var(--radius-pill)] bg-[var(--color-emerald-700)] text-[var(--color-cream-50)] text-sm font-medium hover:bg-[var(--color-emerald-900)] transition-colors"
            >
              {showForm ? "Cancel" : "Connect my phone"}
            </button>
            <button
              onClick={() => setShowGuide((v) => !v)}
              className="px-5 py-2.5 rounded-[var(--radius-pill)] border border-[var(--color-border)] text-sm font-medium text-[var(--color-ink-700)] hover:bg-[var(--color-cream-100)] transition-colors"
            >
              {showGuide ? "Hide steps" : "How do I do this?"}
            </button>
          </div>
        </>
      )}

      {showGuide && <SetupGuide gatewayUrl={GATEWAY_URL} />}

      {showForm && (
        <form onSubmit={connect} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--color-ink-700)] mb-1.5">
              Username from the app
            </label>
            <input
              required
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              placeholder="e.g. W5UG2S"
              className="w-full border border-[var(--color-border)] rounded-[12px] px-4 py-2.5 text-[var(--color-ink-900)] focus:outline-none focus:ring-2 focus:ring-[var(--color-emerald-600)]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--color-ink-700)] mb-1.5">
              Password from the app
            </label>
            <input
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[var(--color-border)] rounded-[12px] px-4 py-2.5 text-[var(--color-ink-900)] focus:outline-none focus:ring-2 focus:ring-[var(--color-emerald-600)]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--color-ink-700)] mb-1.5">
              Your sending number{" "}
              <span className="font-normal text-[var(--color-ink-500)]">
                (optional)
              </span>
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full border border-[var(--color-border)] rounded-[12px] px-4 py-2.5 text-[var(--color-ink-900)] focus:outline-none focus:ring-2 focus:ring-[var(--color-emerald-600)]"
            />
          </div>

          {error && (
            <p className="text-sm text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-[var(--radius-pill)] bg-[var(--color-emerald-700)] text-[var(--color-cream-50)] font-medium hover:bg-[var(--color-emerald-900)] transition-colors disabled:opacity-50"
          >
            {saving ? "Checking…" : "Connect phone"}
          </button>
        </form>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Step-by-step setup guide. Matches the real SMS Gateway app (v1.7x) screens:
 * HOME tab → "Cloud server" card, SETTINGS tab → "Cloud server" section.
 * ------------------------------------------------------------------------- */
function Copyable({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-[10px] bg-white border border-[var(--color-border)] px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wide text-[var(--color-ink-500)]">{label}</p>
        <p className="font-mono text-xs text-[var(--color-ink-900)] break-all">{value}</p>
      </div>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="shrink-0 px-3 py-1.5 rounded-[var(--radius-pill)] bg-[var(--color-emerald-700)] text-[var(--color-cream-50)] text-xs font-medium"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-7 h-7 rounded-full bg-[var(--color-emerald-700)] text-[var(--color-cream-50)] text-sm font-semibold flex items-center justify-center">
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="font-semibold text-[var(--color-ink-900)]">{title}</p>
        <div className="mt-1 text-[var(--color-ink-700)] space-y-2">{children}</div>
      </div>
    </li>
  );
}

function SetupGuide({ gatewayUrl }: { gatewayUrl: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const faq: { q: string; a: React.ReactNode }[] = [
    {
      q: "The app says “Failed to register device … Error 1033 / Cloudflare Tunnel error / 530”",
      a: (
        <>
          This means <strong>our SMS server was offline</strong> — it is not a
          problem with your phone or your settings. Wait 5 minutes and tap{" "}
          <strong>Start service</strong> again. If it still fails after an
          hour, message Muktagacha support with a screenshot.
        </>
      ),
    },
    {
      q: "The app says “401” or “Unauthorized” when registering",
      a: (
        <>
          The <strong>Private token</strong> is wrong. Open{" "}
          <strong>Settings → Cloud server</strong> and paste the token again
          using the Copy button above (no spaces before or after).
        </>
      ),
    },
    {
      q: "The app says “404” when registering",
      a: (
        <>
          The <strong>API URL</strong> is missing the end part. It must end
          with <code>/api/mobile/v1</code> — copy it again from step 3.
        </>
      ),
    },
    {
      q: "Username shows “not registered”",
      a: (
        <>
          The phone has not joined our server yet. Check steps 3 and 4, then
          tap <strong>Start service</strong>. The username and password appear
          on the Home tab only after it succeeds.
        </>
      ),
    },
    {
      q: "Messages take about 15 minutes to send",
      a: (
        <>
          The phone was registered before <strong>SSE only</strong> was
          chosen. In the app: stop the service, set{" "}
          <strong>Notification channel → SSE only</strong>, then register
          again (you will get a new username and password — reconnect here
          with them).
        </>
      ),
    },
    {
      q: "It worked, then stopped after a day",
      a: (
        <>
          Android put the app to sleep. Set the app&apos;s battery mode to{" "}
          <strong>Unrestricted</strong> (Settings → Apps → SMS Gateway →
          Battery) and turn on <strong>Start on boot</strong> in the app.
        </>
      ),
    },
  ];

  return (
    <div className="mt-5 rounded-[16px] bg-[var(--color-cream-100)] p-4 sm:p-5 text-sm">
      <p className="text-[var(--color-ink-700)] mb-4 leading-relaxed">
        Takes about 5 minutes. You need an <strong>Android phone with a SIM</strong>{" "}
        that has SMS balance — that phone will send the messages, from your
        number.
      </p>

      <ol className="space-y-5">
        <Step n={1} title="Install the SMS Gateway app">
          <p>
            On that phone, open{" "}
            <a
              href="https://github.com/capcom6/android-sms-gateway/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-emerald-700)] font-medium underline"
            >
              this download page
            </a>{" "}
            and tap <strong>app-release.apk</strong>. It is not on Play Store, so
            Android will warn you — tap <strong>Settings → Allow from this
            source</strong>, then <strong>Install</strong>. If Play Protect
            blocks it, tap <strong>More details → Install anyway</strong>.
          </p>
        </Step>

        <Step n={2} title="Open the app and allow SMS">
          <p>
            When the app asks, tap <strong>Allow</strong> for SMS (and
            notifications). Without this it cannot send.
          </p>
        </Step>

        <Step n={3} title="Enter our server details">
          <p>
            Go to the <strong>SETTINGS</strong> tab → <strong>Cloud server</strong>{" "}
            and fill in these two boxes (tap Copy, then paste):
          </p>
          <Copyable label="API URL" value={`${gatewayUrl}/api/mobile/v1`} />
          <Copyable label="Private token" value="SKODE_DEV_REG_TOKEN_2026" />
        </Step>

        <Step n={4} title="Choose “SSE only” — before starting">
          <p>
            In the same Cloud server settings, set{" "}
            <strong>Notification channel</strong> to <strong>SSE only</strong>.
            Do this <em>before</em> step 5, or messages can take 15 minutes.
          </p>
        </Step>

        <Step n={5} title="Turn it on">
          <p>
            Go back to the <strong>HOME</strong> tab. Turn <strong>Local
            server</strong> OFF and <strong>Cloud server</strong> ON, turn on{" "}
            <strong>Start on boot</strong>, then tap{" "}
            <strong>Start service</strong>.
          </p>
          <p>
            After a few seconds the Cloud server card shows a{" "}
            <strong>Username</strong> and <strong>Password</strong> (instead of
            “not registered”).
          </p>
        </Step>

        <Step n={6} title="Connect it here">
          <p>
            Tap <strong>Connect my phone</strong> on this page and type the
            Username and Password exactly as the app shows them (capital letters
            matter). We check them straight away.
          </p>
        </Step>

        <Step n={7} title="Keep it awake">
          <p>
            Phone <strong>Settings → Apps → SMS Gateway → Battery →
            Unrestricted</strong> (on some phones: “No restrictions” or “Allow
            background activity”). Keep the phone charged and online.
          </p>
        </Step>
      </ol>

      <div className="mt-6 border-t border-[var(--color-border)] pt-4">
        <p className="font-semibold text-[var(--color-ink-900)] mb-2">
          Something went wrong?
        </p>
        <div className="space-y-2">
          {faq.map((f) => (
            <div key={f.q} className="rounded-[12px] bg-white border border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => setOpen(open === f.q ? null : f.q)}
                className="w-full text-left px-4 py-3 text-sm font-medium text-[var(--color-ink-900)] flex justify-between gap-3"
              >
                <span>{f.q}</span>
                <span className="shrink-0 text-[var(--color-ink-500)]">{open === f.q ? "−" : "+"}</span>
              </button>
              {open === f.q && (
                <div className="px-4 pb-3 text-sm text-[var(--color-ink-700)] leading-relaxed">{f.a}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
