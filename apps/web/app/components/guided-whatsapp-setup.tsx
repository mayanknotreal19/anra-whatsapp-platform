"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";

export type WhatsAppAccount = { phoneNumberId: string; wabaId: string; status: string; updatedAt: string; verificationMode: string; displayPhoneNumber: string | null; verifiedName: string | null; nameStatus: string | null; codeVerificationStatus: string | null; metaStatus: string | null };
type SignupConfig = { mode: "mock" | "live" | "disabled"; appId?: string; configId?: string; graphVersion?: string };
type MetaResponse = { authResponse?: { code?: string } | null };
type FacebookSdk = { init: (options: { appId: string; version: string; cookie: boolean; xfbml: boolean; localStorage: boolean }) => void; login: (callback: (response: MetaResponse) => void, options: { config_id: string; response_type: string; override_default_response_type: boolean; extras: { setup: object } }) => void };
type MetaWindow = Window & { FB?: FacebookSdk; fbAsyncInit?: () => void };
type Pending = { state: string; pin: string; code?: string; phoneNumberId?: string; wabaId?: string; submitted: boolean; timer: number };
let sdkPromise: Promise<void> | undefined;

function loadFacebookSdk(): Promise<void> {
  const meta = window as MetaWindow;
  if (meta.FB) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("Facebook could not load. Check your connection and try again.")), 15_000);
      meta.fbAsyncInit = () => { window.clearTimeout(timer); resolve(); };
      const script = document.createElement("script");
      script.src = "https://connect.facebook.net/en_US/sdk.js";
      script.async = true;
      script.crossOrigin = "anonymous";
      script.onerror = () => { window.clearTimeout(timer); reject(new Error("Facebook could not load. Check your connection and try again.")); };
      document.head.appendChild(script);
    }).catch((error: unknown) => { sdkPromise = undefined; throw error; });
  }
  return sdkPromise;
}

const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Setup could not be completed. Please try again.";

export function GuidedWhatsAppSetup({ onConnected }: { onConnected: (account: WhatsAppAccount) => void }) {
  const [config, setConfig] = useState<SignupConfig | null>(null);
  const [status, setStatus] = useState("Checking guided setup…");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pin, setPin] = useState("");
  const [demoStep, setDemoStep] = useState(0);
  const [demoVerified, setDemoVerified] = useState(false);
  const prepared = useRef<string | null>(null);
  const pending = useRef<Pending | null>(null);
  const demoState = useRef<string | null>(null);

  const prepareLive = useCallback(async (settings: SignupConfig) => {
    if (!settings.appId || !settings.configId || !settings.graphVersion) throw new Error("Facebook setup is not configured.");
    setReady(false);
    setStatus("Preparing secure Facebook setup…");
    const [session] = await Promise.all([apiFetch<{ state: string; mode: string }>("/whatsapp/embedded-signup/start", { method: "POST" }), loadFacebookSdk()]);
    if (session.mode !== "live") throw new Error("Facebook setup is not available. Please reload the page.");
    const facebook = (window as MetaWindow).FB;
    if (!facebook) throw new Error("Facebook could not load. Please try again.");
    facebook.init({ appId: settings.appId, version: settings.graphVersion, cookie: false, xfbml: false, localStorage: false });
    prepared.current = session.state;
    setStatus("Ready to connect with Facebook.");
    setReady(true);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<SignupConfig>("/whatsapp/embedded-signup/config").then((settings) => {
      if (!active) return;
      setConfig(settings);
      if (settings.mode === "live") void prepareLive(settings).catch((cause) => { if (active) { setError(errorMessage(cause)); setStatus("Facebook setup is not ready."); } });
      else setStatus(settings.mode === "mock" ? "Demo mode: this does not connect a real Meta account." : "Guided setup is not configured. Manual setup is available below.");
    }).catch((cause) => { if (active) { setError(errorMessage(cause)); setStatus("Guided setup is unavailable."); } });
    return () => { active = false; };
  }, [prepareLive]);

  const finishLive = useCallback(async () => {
    const session = pending.current;
    if (!session || session.submitted || !session.code || !session.phoneNumberId || !session.wabaId) return;
    session.submitted = true;
    setSubmitting(true);
    window.clearTimeout(session.timer);
    setStatus("Verifying the account and finishing setup with Meta…");
    try {
      const result = await apiFetch<{ account: WhatsAppAccount; message: string }>("/whatsapp/embedded-signup/complete", { method: "POST", body: JSON.stringify({ mode: "live", state: session.state, code: session.code, phoneNumberId: session.phoneNumberId, wabaId: session.wabaId, pin: session.pin, event: "FINISH" }) });
      onConnected(result.account);
      setStatus(result.message);
    } catch (cause) { setError(errorMessage(cause)); setStatus("Meta setup was not completed. Prepare a new session to retry."); }
    finally { pending.current = null; setPin(""); setBusy(false); setSubmitting(false); }
  }, [onConnected]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!["https://www.facebook.com", "https://web.facebook.com", "https://business.facebook.com"].includes(event.origin) || !pending.current) return;
      let data: unknown;
      try { data = typeof event.data === "string" ? JSON.parse(event.data) : event.data; } catch { return; }
      if (!data || typeof data !== "object") return;
      const message = data as { type?: unknown; event?: unknown; data?: { phone_number_id?: unknown; waba_id?: unknown } };
      if (message.type !== "WA_EMBEDDED_SIGNUP") return;
      if (message.event === "CANCEL" || message.event === "ERROR" || message.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING") {
        const state = pending.current.state;
        window.clearTimeout(pending.current.timer);
        pending.current = null; setBusy(false); setPin("");
        setStatus(message.event === "CANCEL" ? "Facebook setup was canceled. No account was connected." : message.event === "ERROR" ? "Meta reported an error. No account was connected." : "WhatsApp Business app coexistence is not supported by this setup yet. Choose the Cloud API flow.");
        void apiFetch("/whatsapp/embedded-signup/cancel", { method: "POST", body: JSON.stringify({ state, mode: "live" }) }).catch(() => undefined);
        return;
      }
      if (message.event !== "FINISH" || typeof message.data?.phone_number_id !== "string" || typeof message.data.waba_id !== "string" || !/^\d{1,100}$/.test(message.data.phone_number_id) || !/^\d{1,100}$/.test(message.data.waba_id)) return;
      pending.current.phoneNumberId = message.data.phone_number_id;
      pending.current.wabaId = message.data.waba_id;
      void finishLive();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [finishLive]);

  useEffect(() => () => {
    const session = pending.current;
    if (session && !session.submitted) {
      window.clearTimeout(session.timer);
      void apiFetch("/whatsapp/embedded-signup/cancel", { method: "POST", body: JSON.stringify({ state: session.state, mode: "live" }) }).catch(() => undefined);
    }
    if (demoState.current) void apiFetch("/whatsapp/embedded-signup/cancel", { method: "POST", body: JSON.stringify({ state: demoState.current, mode: "mock" }) }).catch(() => undefined);
  }, []);

  function launchFacebook() {
    if (!config?.configId || !prepared.current || !/^\d{6}$/.test(pin)) { setError("Enter a six-digit WhatsApp registration PIN first."); return; }
    const facebook = (window as MetaWindow).FB;
    if (!facebook) { setError("Facebook could not load. Prepare setup again."); return; }
    const state = prepared.current;
    prepared.current = null;
    const timer = window.setTimeout(() => {
      if (!pending.current || pending.current.state !== state || pending.current.submitted) return;
      pending.current = null; setBusy(false); setPin("");
      setStatus("Facebook did not finish in time. No account was connected; prepare setup again.");
      void apiFetch("/whatsapp/embedded-signup/cancel", { method: "POST", body: JSON.stringify({ state, mode: "live" }) }).catch(() => undefined);
    }, 5 * 60 * 1000);
    pending.current = { state, pin, submitted: false, timer };
    setError(""); setReady(false); setBusy(true); setStatus("Complete the steps in the Facebook window.");
    try {
      facebook.login((response) => {
        const session = pending.current;
        if (!session) return;
        if (!response.authResponse?.code) {
          window.clearTimeout(session.timer);
          pending.current = null; setBusy(false); setPin("");
          setStatus("Facebook setup was canceled or not finished. No account was connected.");
          void apiFetch("/whatsapp/embedded-signup/cancel", { method: "POST", body: JSON.stringify({ state, mode: "live" }) }).catch(() => undefined);
          return;
        }
        session.code = response.authResponse.code;
        setStatus("Waiting for Meta to return the selected account…");
        void finishLive();
      }, { config_id: config.configId, response_type: "code", override_default_response_type: true, extras: { setup: {} } });
    } catch { window.clearTimeout(timer); pending.current = null; setBusy(false); setPin(""); setError("Could not open Facebook. Allow popups and prepare setup again."); }
  }

  function cancelLive() {
    const session = pending.current;
    if (!session || session.submitted) return;
    window.clearTimeout(session.timer);
    pending.current = null; setBusy(false); setPin("");
    setStatus("Facebook setup was canceled. No account was connected.");
    void apiFetch("/whatsapp/embedded-signup/cancel", { method: "POST", body: JSON.stringify({ state: session.state, mode: "live" }) }).catch(() => undefined);
  }

  async function startDemo() {
    setBusy(true); setError("");
    try { const session = await apiFetch<{ state: string }>("/whatsapp/embedded-signup/start", { method: "POST" }); demoState.current = session.state; setDemoVerified(false); setDemoStep(1); setStatus("Demo only: follow the sample steps below."); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  async function cancelDemo() {
    const state = demoState.current; demoState.current = null; setDemoStep(0); setStatus("Demo canceled. No Meta account was connected.");
    if (state) await apiFetch("/whatsapp/embedded-signup/cancel", { method: "POST", body: JSON.stringify({ state, mode: "mock" }) }).catch(() => undefined);
  }
  async function finishDemo() {
    if (!demoState.current) return;
    setBusy(true); setError("");
    try { const result = await apiFetch<{ account: WhatsAppAccount; message: string }>("/whatsapp/embedded-signup/complete", { method: "POST", body: JSON.stringify({ state: demoState.current, mode: "mock" }) }); demoState.current = null; setDemoStep(0); onConnected(result.account); setStatus(result.message); }
    catch (cause) { demoState.current = null; setDemoStep(0); setError(errorMessage(cause)); setStatus("Demo setup did not finish. Start again to retry."); }
    finally { setBusy(false); }
  }

  return <section className="panel af-form" aria-labelledby="guided-whatsapp-title">
    <div className="af-header"><div><h2 id="guided-whatsapp-title">Guided setup with Meta</h2><p>Meta guides you through your business details and phone verification.</p></div></div>
    <p role="status" aria-live="polite">{status}</p>
    {config?.mode === "live" && <>
      <p>In Facebook, sign in, verify your number if needed, and choose your business and WhatsApp account. Approval and billing may still be required by Meta.</p>
      <label className="field">Choose a six-digit WhatsApp registration PIN<input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} disabled={busy} /><small>Keep this two-step verification PIN safe. Anra uses it for registration and does not save it.</small></label>
      <button type="button" className="btn" disabled={!ready || busy || pin.length !== 6} onClick={launchFacebook}>Connect with Facebook</button>
      {busy && !submitting && <button type="button" className="btn secondary" onClick={cancelLive}>Cancel setup</button>}
      {!ready && !busy && <button type="button" className="btn secondary" onClick={() => { setError(""); void prepareLive(config).catch((cause) => setError(errorMessage(cause))); }}>Prepare setup again</button>}
    </>}
    {config?.mode === "mock" && <>
      {demoStep === 0 ? <button type="button" className="btn secondary" onClick={() => void startDemo()} disabled={busy}>Connect with Facebook (demo)</button> : <div>
        <p><strong>Demo step {demoStep} of 3</strong></p>
        <p>{demoStep === 1 ? "Imagine signing in with Facebook. No Facebook login is opened in demo mode." : demoStep === 2 ? "Choose a sample phone number and simulate verification. No real number is used." : "Choose a sample business portfolio and WhatsApp account. These choices are simulated."}</p>
        {demoStep === 2 && <><label className="field">Demo phone number<select defaultValue="existing"><option value="existing">Use a demo number</option><option value="new">Register a new demo number</option></select></label><button type="button" className="btn secondary" onClick={() => setDemoVerified(true)}>{demoVerified ? "Demo number verified" : "Simulate verification"}</button></>}
        {demoStep === 3 && <><label className="field">Demo business portfolio<select defaultValue="existing"><option value="existing">Use a demo portfolio</option><option value="new">Create a demo portfolio</option></select></label><label className="field">Demo WhatsApp account<select defaultValue="existing"><option value="existing">Use a demo account</option><option value="new">Create a demo account</option></select></label></>}
        {demoStep < 3 ? <button type="button" className="btn" disabled={demoStep === 2 && !demoVerified} onClick={() => setDemoStep((step) => step + 1)}>Continue demo</button> : <button type="button" className="btn" disabled={busy} onClick={() => void finishDemo()}>{busy ? "Finishing…" : "Finish demo"}</button>}
        {" "}<button type="button" className="btn secondary" disabled={busy} onClick={() => void cancelDemo()}>Cancel demo</button>
      </div>}
    </>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}
