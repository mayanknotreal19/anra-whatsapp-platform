"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Icon } from "../components/ui-icon";
import { useToast } from "../components/toast";
import { apiFetch } from "../lib/api";

type Config = { active: boolean; systemInstructions: string };
type Flow = { id: string; keyword: string; replyMessage: string; handoff: boolean; active: boolean };
type Entry = { kind: "customer" | "agent" | "notice"; text: string };
type PendingAction = { id: string; payload: { name: string; arguments: Record<string, string> } };
const requestError = (error: unknown) =>
  error instanceof Error ? error.message : "The request could not be completed.";

function DemoChat() {
  const toast = useToast();
  const transcript = useRef<HTMLDivElement>(null);
  const [history, setHistory] = useState<Entry[]>([]);
  const [phone, setPhone] = useState("+919999999999");
  const [message, setMessage] = useState("What services do you offer?");
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const log = transcript.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [history, waiting]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (waiting || !text) return;
    setWaiting(true);
    setHistory((items) => [...items, { kind: "customer", text }]);
    setMessage("");
    try {
      const output = await apiFetch<{ body?: string; reason?: string }>("/agent/demo-chat", {
        method: "POST",
        body: JSON.stringify({ phone, message: text }),
      });
      setHistory((items) => [
        ...items,
        {
          kind: output.body ? "agent" : "notice",
          text: output.body ?? output.reason ?? "No reply",
        },
      ]);
    } catch (error) {
      toast(requestError(error), "error");
      setHistory((items) => [...items, { kind: "notice", text: "Message failed. Please try again." }]);
      setMessage(text);
    } finally {
      setWaiting(false);
    }
  }

  return (
    <form onSubmit={send} className="panel af-chat">
      <div className="af-header af-dark">
        <span className="af-icon">
          <Icon name="bot" size={23} />
        </span>
        <div>
          <h2>Live demo console</h2>
          <p>Uses your saved AI settings. The default provider is a mock.</p>
        </div>
      </div>
      <label className="af-phone">
        Test contact
        <input
          type="tel"
          required
          minLength={3}
          maxLength={30}
          value={phone}
          readOnly={waiting}
          onChange={(event) => {
            setPhone(event.target.value);
            setHistory([]);
          }}
        />
      </label>
      <div className="af-log" ref={transcript} role="log" aria-label="Test conversation" tabIndex={0}>
        {history.length === 0 && (
          <div className="af-empty">
            <span className="af-icon">
              <Icon name="message" size={23} />
            </span>
            <strong>Try a customer question</strong>
            <p>Preview a reply here without sending a WhatsApp message.</p>
          </div>
        )}
        {history.map((item, index) => (
          <div key={index} className={`af-bubble af-${item.kind}`}>
            {item.kind !== "notice" && <strong>{item.kind === "customer" ? "Customer" : "AI agent"}</strong>}
            {item.text}
          </div>
        ))}
        {waiting && (
          <div className="af-bubble af-agent af-dots" role="status" aria-label="Agent is typing">
            <span />
            <span />
            <span />
          </div>
        )}
      </div>
      <div className="af-compose">
        <label className="field">
          Inbound message
          <textarea
            rows={2}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Ask a question…"
            maxLength={2000}
            required
            readOnly={waiting}
          />
        </label>
        <button className="btn" disabled={waiting || !message.trim()}>
          <Icon name="send" size={16} /> {waiting ? "Sending…" : "Send test message"}
        </button>
      </div>
    </form>
  );
}

function KeywordFlows() {
  const toast = useToast();
  const [flows, setFlows] = useState<Flow[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    apiFetch<{ flows: Flow[] }>("/flows")
      .then((data) => {
        if (current) setFlows(data.flows);
      })
      .catch((error) => {
        if (current) setLoadError(requestError(error));
      });
    return () => {
      current = false;
    };
  }, []);

  async function saveFlow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const keyword = String(values.get("keyword")).trim();
    const replyMessage = String(values.get("replyMessage")).trim();
    if (!keyword || !replyMessage) return toast("Enter a keyword and a reply.", "error");
    if (flows?.some((flow) => flow.keyword.toLowerCase() === keyword.toLowerCase())) {
      return toast("That keyword already has a reply.", "error");
    }
    setSaving(true);
    try {
      const data = await apiFetch<{ flow: Flow }>("/flows", {
        method: "POST",
        body: JSON.stringify({ keyword, replyMessage, handoff: values.has("handoff") }),
      });
      setFlows((current) => [data.flow, ...(current ?? [])]);
      form.reset();
      toast("Keyword flow saved.", "success");
    } catch (error) {
      toast(requestError(error), "error");
    } finally {
      setSaving(false);
    }
  }

  async function changeFlow(flow: Flow, remove: boolean) {
    if (remove && !window.confirm(`Delete the "${flow.keyword}" flow?`)) return;
    setChanging(flow.id);
    try {
      if (remove) {
        await apiFetch(`/flows/${flow.id}`, { method: "DELETE" });
        setFlows((current) => current?.filter((item) => item.id !== flow.id) ?? null);
      } else {
        const result = await apiFetch<{ flow: Flow }>(`/flows/${flow.id}`, { method: "PUT", body: JSON.stringify({ active: !flow.active }) });
        setFlows((current) => current?.map((item) => item.id === flow.id ? result.flow : item) ?? null);
      }
      toast(remove ? "Flow deleted." : flow.active ? "Flow paused." : "Flow resumed.", "success");
    } catch (error) { toast(requestError(error), "error"); }
    finally { setChanging(null); }
  }

  return (
    <section className="af-grid">
      <form className="panel af-form" onSubmit={saveFlow}>
        <div className="af-header">
          <span className="af-icon">
            <Icon name="workflow" size={22} />
          </span>
          <div>
            <h2>Keyword flow</h2>
            <p>Send a fixed reply when a message matches.</p>
          </div>
        </div>
        <label className="field">
          Keyword
          <input name="keyword" required maxLength={80} placeholder="pricing" readOnly={saving} />
          <small>Matches the entire message, ignoring capitalisation.</small>
        </label>
        <label className="field">
          Reply text
          <textarea
            name="replyMessage"
            required
            rows={4}
            maxLength={1000}
            readOnly={saving}
            placeholder="Thanks for asking. Would you like a quick pricing call?"
          />
        </label>
        <label className="af-check">
          <input name="handoff" type="checkbox" disabled={saving} /> Request a human handoff after replying
        </label>
        <button className="btn" disabled={saving || (!flows && !loadError)}>
          <Icon name="plus" size={17} />
          {saving ? "Saving…" : "Save keyword flow"}
        </button>
      </form>
      <aside className="panel af-saved">
        <div className="af-header">
          <span className="af-icon">
            <Icon name="zap" size={21} />
          </span>
          <h2>Saved flows</h2>
          {flows && <span className="af-tag">{flows.length}</span>}
        </div>
        {loadError && (
          <p className="error" role="alert">
            {loadError}
          </p>
        )}
        {!flows && !loadError && <div className="skeleton af-loading" />}
        {flows?.length === 0 && (
          <div className="af-empty">
            <Icon name="workflow" size={32} />
            <strong>No keyword flows yet</strong>
            <p>Save your first flow to see the keyword, reply and handoff setting here.</p>
          </div>
        )}
        {flows && flows.length > 0 && (
          <ul className="af-flow-list">
            {flows.map((flow) => (
              <li key={flow.id}>
                <div>
                  <strong>{flow.keyword}</strong>
                  <span className="af-tag">{flow.handoff ? "Reply + handoff" : "Reply"}</span>
                </div>
                <p>{flow.replyMessage}</p>
                <span className="af-tag">{flow.active ? "Active" : "Paused"}</span>
                <div className="data-actions"><button type="button" className="btn secondary" disabled={changing !== null} onClick={() => void changeFlow(flow, false)}>{flow.active ? "Pause" : "Resume"}</button><button type="button" className="btn secondary" disabled={changing !== null} onClick={() => void changeFlow(flow, true)}>Delete</button></div>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </section>
  );
}

function PendingActions() {
  const toast = useToast();
  const [actions, setActions] = useState<PendingAction[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  async function load() {
    try { const result = await apiFetch<{ actions: PendingAction[] }>("/agent/actions"); setActions(result.actions); }
    catch (error) { toast(requestError(error), "error"); }
  }
  useEffect(() => {
    let active = true;
    apiFetch<{ actions: PendingAction[] }>("/agent/actions").then((result) => { if (active) setActions(result.actions); }).catch((error) => { if (active) toast(requestError(error), "error"); });
    return () => { active = false; };
  }, [toast]);
  async function confirm(id: string) {
    setBusy(id);
    try { await apiFetch(`/agent/actions/${id}/confirm`, { method: "POST" }); await load(); toast("Action approved.", "success"); }
    catch (error) { toast(requestError(error), "error"); }
    finally { setBusy(null); }
  }
  return <section className="panel af-form"><h2>AI actions awaiting approval</h2><p>Review suggested changes before they are applied to your workspace.</p>{actions.length === 0 ? <p>No actions awaiting approval.</p> : <ul>{actions.map((action) => <li key={action.id}><strong>{action.payload.name.replaceAll("_", " ")}</strong><dl>{Object.entries(action.payload.arguments).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><button className="btn secondary" disabled={busy !== null} onClick={() => void confirm(action.id)}>Approve action</button></li>)}</ul>}</section>;
}

export default function ChatbotPage() {
  const toast = useToast();
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    apiFetch<{ config: Config }>("/agent")
      .then((data) => {
        if (current) setConfig(data.config);
      })
      .catch((error) => {
        if (current) setError(requestError(error));
      });
    return () => {
      current = false;
    };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!config) return;
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ config: Config }>("/agent", {
        method: "PUT",
        body: JSON.stringify({ active: config.active, systemInstructions: config.systemInstructions }),
      });
      setConfig(data.config);
      toast("AI agent configuration saved.", "success");
    } catch (error) {
      setError(requestError(error));
      toast(requestError(error), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Automation</p>
          <h1>Chatbot</h1>
          <p>Set up AI replies and keyword flows for your workspace.</p>
        </div>
        <Link className="btn secondary" href="/knowledge">
          <Icon name="book" size={18} /> Edit knowledge
        </Link>
      </div>
      <div className="stack">
        <section className="af-grid">
          <form className="panel af-form" onSubmit={save}>
            <div className="af-header">
              <span className="af-icon">
                <Icon name="sparkles" size={22} />
              </span>
              <div>
                <h2>AI agent mode</h2>
                <p>Use your workspace knowledge to answer questions.</p>
              </div>
              {config && <span className="af-tag">{config.active ? "Active" : "Off"}</span>}
            </div>
            {!config && !error && <div className="skeleton af-loading" />}
            {config && (
              <>
                <label className="af-toggle">
                  Enable AI agent replies
                  <input
                    type="checkbox"
                    role="switch"
                    checked={config.active}
                    disabled={busy}
                    onChange={(event) => setConfig({ ...config, active: event.target.checked })}
                  />
                </label>
                <label className="field af-instructions">
                  Workspace instructions
                  <textarea
                    value={config.systemInstructions}
                    onChange={(event) => setConfig({ ...config, systemInstructions: event.target.value })}
                    rows={7}
                    minLength={20}
                    maxLength={4000}
                    required
                    readOnly={busy}
                  />
                  <small>Describe the tone and next steps for the agent in 20–4,000 characters.</small>
                </label>
                <button className="btn" disabled={busy}>
                  <Icon name="check" size={18} />
                  {busy ? "Saving…" : "Save AI agent"}
                </button>
              </>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </form>
          <DemoChat />
        </section>
        <KeywordFlows />
        <PendingActions />
      </div>
    </>
  );
}
