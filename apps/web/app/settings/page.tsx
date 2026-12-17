"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "../components/ui-icon";
import { useToast } from "../components/toast";
import { apiFetch } from "../lib/api";
import { GuidedWhatsAppSetup, type WhatsAppAccount } from "../components/guided-whatsapp-setup";

type Account = WhatsAppAccount;
type HandoffSetting = { alertWhatsappNumber: string; emailEnabled: boolean };
const messageFor = (error: unknown) =>
  error instanceof Error ? error.message : "Could not complete the settings request.";

function HandoffSettings() {
  const toast = useToast();
  const [handoff, setHandoff] = useState<HandoffSetting | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    apiFetch<{ setting: HandoffSetting | null }>("/handoff-settings")
      .then(({ setting }) => {
        if (current) setHandoff(setting ?? { alertWhatsappNumber: "+919217178159", emailEnabled: false });
      })
      .catch((cause) => {
        if (current) setError(messageFor(cause));
      });
    return () => {
      current = false;
    };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!handoff) return;
    setBusy(true);
    setError("");
    try {
      const result = await apiFetch<{ setting: HandoffSetting }>("/handoff-settings", {
        method: "PUT",
        body: JSON.stringify(handoff),
      });
      setHandoff(result.setting);
      toast("Handoff alert number saved.", "success");
    } catch (cause) {
      setError(messageFor(cause));
      toast(messageFor(cause), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel af-form" onSubmit={save}>
      <div className="af-header">
        <span className="af-icon">
          <Icon name="bell" size={21} />
        </span>
        <div>
          <h2>Human handoff alerts</h2>
          <p>Choose who handles conversations that need a person.</p>
        </div>
      </div>
      {handoff ? (
        <>
          <label className="field">
            Alert WhatsApp number
            <input
              type="tel"
              value={handoff.alertWhatsappNumber}
              onChange={(event) => setHandoff({ ...handoff, alertWhatsappNumber: event.target.value })}
              required
              pattern="[+][1-9][0-9]{7,14}"
              title="Use a plus sign and 8–15 digits including the country code"
              placeholder="+919217178159"
              readOnly={busy}
            />
            <small>Use E.164 format with a country code. Demo alerts appear in the dashboard.</small>
          </label>
          <button className="btn secondary" disabled={busy}>
            {busy ? "Saving…" : "Save handoff settings"}
          </button>
        </>
      ) : (
        !error && <div className="skeleton af-loading" />
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}

export default function SettingsPage() {
  const toast = useToast();
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    apiFetch<{ account: Account | null }>("/whatsapp/account")
      .then((data) => {
        if (current) setAccount(data.account);
      })
      .catch((cause) => {
        if (current) setError(messageFor(cause));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    try {
      const result = await apiFetch<{ account: Account }>("/whatsapp/account", {
        method: "PUT",
        body: JSON.stringify(data),
      });
      setAccount(result.account);
      form.reset();
      toast(result.account.verificationMode === "live" ? "Meta verified access to this phone number and WhatsApp account." : "Demo connection saved; credentials were not verified with Meta.", "success");
    } catch (cause) {
      setError(messageFor(cause));
      toast(messageFor(cause), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Configuration</p>
          <h1>WhatsApp settings</h1>
          <p>Manage the test number and handoff alerts for this workspace.</p>
        </div>
        {loading ? <span className="af-tag">Checking connection…</span> : account ? (
          <span className={`af-tag ${account.verificationMode === "live" && ["NEEDS_ATTENTION", "VERIFICATION_UNAVAILABLE"].includes(account.status) ? "" : "af-connected"}`}>
            <Icon name={account.verificationMode === "live" && ["NEEDS_ATTENTION", "VERIFICATION_UNAVAILABLE"].includes(account.status) ? "alert" : "check"} size={15} />
            {account.verificationMode !== "live" ? "Demo mode" : account.status === "NEEDS_ATTENTION" ? "Meta access needs attention" : account.status === "VERIFICATION_UNAVAILABLE" ? "Meta verification unavailable" : account.status === "CONNECTED" ? "Connected to Meta" : "Meta access verified"}
          </span>
        ) : <span className="af-tag">{error ? "Connection status unavailable" : "Not connected"}</span>}
      </div>
      <div className="af-grid af-split">
        <form className="panel af-form" onSubmit={save}>
          <div className="af-header">
            <span className="af-icon">
              <Icon name="link" size={21} />
            </span>
            <div>
              <h2>Meta Cloud API connection</h2>
              <p>Copy the details from your Meta developer dashboard.</p>
            </div>
          </div>
          {account && (
            <div className="af-note">
              <Icon name="phone" size={18} />
              <span>
                Saved phone number ID <strong>{account.phoneNumberId}</strong>
                {account.displayPhoneNumber && <> · {account.displayPhoneNumber}</>}
                {account.verifiedName && <> · {account.verifiedName}</>}
                {account.metaStatus && <> · Number status: {account.metaStatus}</>}
                {account.codeVerificationStatus && <> · Code verification: {account.codeVerificationStatus}</>}
                {account.nameStatus && <> · Display name: {account.nameStatus}</>}
                {account.verificationMode !== "live" && <> · Demo only; Meta credentials were not checked.</>}
                {account.verificationMode === "live" && account.status === "NEEDS_ATTENTION" && <> · Check the number status, account details and Meta permissions, then reconnect if needed.</>}
                {account.verificationMode === "live" && account.status === "VERIFICATION_UNAVAILABLE" && <> · Meta could not be reached or verification is disabled in demo mode. Try again later.</>}
              </span>
            </div>
          )}
          <label className="field">
            Phone number ID
            <input
              name="phoneNumberId"
              required
              pattern="[0-9]+"
              maxLength={100}
              placeholder="Example: 123456789012345"
              readOnly={busy}
            />
            <small>Use the ID Meta assigned to your WhatsApp number.</small>
          </label>
          <label className="field">
            WhatsApp Business Account ID (WABA)
            <input
              name="wabaId"
              required
              pattern="[0-9]+"
              maxLength={100}
              placeholder="Example: 123456789012345"
              readOnly={busy}
            />
            <small>Find this in your WhatsApp Business Account settings.</small>
          </label>
          <label className="field">
            Access token
            <input
              name="accessToken"
              type="password"
              autoComplete="off"
              required
              minLength={10}
              maxLength={4096}
              placeholder="Example: EAAG..."
              readOnly={busy}
            />
            <small>Anra encrypts your token with AES-256-GCM and never sends it back to the browser.</small>
          </label>
          <button className="btn" disabled={loading || busy}>
            <Icon name="lock" size={17} />
            {busy ? "Saving…" : "Save secure connection"}
          </button>
          <p><Link href="/conversations" className="link">View recent incoming messages →</Link></p>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </form>
        <div className="stack">
          <GuidedWhatsAppSetup onConnected={setAccount} />
          <aside className="panel af-guide af-dark">
            <div className="af-header">
              <span className="af-icon">
                <Icon name="workflow" size={22} />
              </span>
              <h2>Webhook setup</h2>
            </div>
            <ol className="af-steps">
              <li>
                Set <code>META_APP_SECRET</code> and <code>META_WEBHOOK_VERIFY_TOKEN</code> in{" "}
                <code>.env</code>.
              </li>
              <li>Set <code>WHATSAPP_MODE=live</code> to verify the phone number and token with Meta.</li>
              <li>Expose the API with ngrok as described in the README.</li>
              <li>
                In Meta, set the callback URL ending in <code>/api/v1/whatsapp/webhook</code>.
              </li>
              <li>Subscribe to WhatsApp message events.</li>
            </ol>
            <p>
              Anra checks <code>X-Hub-Signature-256</code> on every incoming POST before queuing it.
            </p>
          </aside>
          <HandoffSettings />
        </div>
      </div>
    </>
  );
}
