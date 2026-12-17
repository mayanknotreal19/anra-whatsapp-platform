"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../lib/api";
import "./inbox.css";

type Contact = { name: string | null; phone: string };
type Message = { id: string; direction: "INBOUND" | "OUTBOUND"; body: string; createdAt: string; source: "whatsapp" | "demo_or_automation"; deliveryStatus?: string };
type Conversation = { id: string; status: string; lastInboundAt: string | null; contact: Contact; messages: Pick<Message, "body" | "direction" | "createdAt">[] };
type Detail = { conversation: { id: string; status: string; contact: Contact }; messages: Message[] };
const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Unable to load the inbox.";
const time = (value: string) => new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [version, setVersion] = useState(0);
  const [resolving, setResolving] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendNotice, setSendNotice] = useState("");
  async function sendReply() {
    if (!selected || !detail || !draft.trim() || !window.confirm(`Send this WhatsApp reply to ${detail.conversation.contact.name || detail.conversation.contact.phone} (${detail.conversation.contact.phone})?\n\n${draft.trim()}\n\nIn live mode this sends a real message.`)) return;
    setSending(true); setSendNotice("");
    try {
      const result = await apiFetch<{ message: { deliveryStatus: string } }>(`/conversations/${selected}/messages`, { method: "POST", body: JSON.stringify({ body: draft.trim(), requestId: crypto.randomUUID() }) });
      setDraft(""); setSendNotice(result.message.deliveryStatus === "DEMO" ? "Demo reply recorded. No WhatsApp message was sent." : "Submitted to Meta. Check the delivery status below."); setVersion((value) => value + 1);
    } catch (cause) { setSendNotice(`${errorMessage(cause)} Check the inbox and recipient before trying again.`); setVersion((value) => value + 1); }
    finally { setSending(false); }
  }
  async function resolve(id: string) {
    setResolving(true);
    try { await apiFetch(`/conversations/${id}/resolve`, { method: "POST" }); setVersion((value) => value + 1); }
    catch (cause) { setDetailError(errorMessage(cause)); }
    finally { setResolving(false); }
  }
  useEffect(() => {
    let active = true, pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try { const result = await apiFetch<{ conversations: Conversation[] }>("/conversations"); if (active) { setConversations(result.conversations); setError(""); } }
      catch (cause) { if (active) setError(errorMessage(cause)); }
      finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [version]);
  useEffect(() => {
    if (!selected) return;
    let active = true, pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try { const result = await apiFetch<Detail>(`/conversations/${selected}/messages`); if (active) { setDetail(result); setDetailError(""); } }
      catch (cause) { if (active) setDetailError(errorMessage(cause)); }
      finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [selected, version]);

  return <>
    <header className="page-heading"><div><p className="eyebrow">WhatsApp</p><h1>Inbox</h1><p>Recent incoming messages for this workspace. Refreshes every five seconds.</p></div><button className="btn secondary" onClick={() => setVersion((value) => value + 1)}>Refresh</button></header>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="inbox-layout">
      <section className="panel inbox-list" aria-label="Recent conversations">
        <h2>Recent conversations</h2>
        {!conversations && !error && <p>Loading conversations…</p>}
        {conversations?.length === 0 && <p>No incoming WhatsApp messages yet. Connect your number in <Link className="link" href="/settings">Settings</Link>, then send it a test message.</p>}
        {conversations?.map((item) => <button key={item.id} className="inbox-conversation" aria-pressed={selected === item.id} onClick={() => { setDetail(null); setDetailError(""); setDraft(""); setSendNotice(""); setSelected(item.id); }}><span><strong>{item.contact.name || item.contact.phone}</strong><small>{item.contact.name && item.contact.phone}</small><small>{item.messages[0]?.body || "Incoming message"}</small></span><time>{item.lastInboundAt ? time(item.lastInboundAt) : ""}</time></button>)}
      </section>
      <section className="panel inbox-detail" aria-label="Conversation messages">
        {!selected && <p>Select a conversation to view its messages.</p>}
        {selected && !detail && !detailError && <p>Loading messages…</p>}
        {detailError && <p className="error" role="alert">{detailError}</p>}
        {detail?.conversation.status === "NEEDS_HUMAN" && <button type="button" className="btn secondary" disabled={resolving} onClick={() => void resolve(detail.conversation.id)}>{resolving ? "Resolving…" : "Resolve handoff"}</button>}
        {detail && <><h2>{detail.conversation.contact.name || detail.conversation.contact.phone}</h2><p className="muted">{detail.conversation.contact.name && detail.conversation.contact.phone}</p><div className="inbox-messages" aria-live="polite">{detail.messages.map((message) => <article className={`inbox-message ${message.direction.toLowerCase()}`} key={message.id}><p>{message.body}</p><small>{message.direction === "INBOUND" ? (message.source === "whatsapp" ? "Received from WhatsApp" : "Demo message") : message.deliveryStatus && message.deliveryStatus !== "RECORDED" ? `Reply: ${message.deliveryStatus.toLowerCase()}` : "Unsent AI, flow or demo suggestion"} · {time(message.createdAt)}</small>{message.direction === "OUTBOUND" && (!message.deliveryStatus || message.deliveryStatus === "RECORDED") && <button type="button" className="btn secondary" onClick={() => { setDraft(message.body); setSendNotice("Review this suggestion before sending."); }}>Use as reply</button>}</article>)}</div><p className="muted">Live replies require recorded consent and an incoming WhatsApp message within 24 hours. AI and flow suggestions are not sent automatically.</p><label htmlFor="inbox-reply">Reply</label><textarea id="inbox-reply" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4096} rows={3} /><button className="btn" type="button" disabled={sending || !draft.trim()} onClick={() => void sendReply()}>{sending ? "Sending…" : "Send reply"}</button>{sendNotice && <p role="status">{sendNotice}</p>}</>}
      </section>
    </div>
  </>;
}
