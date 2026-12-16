"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../lib/api";
import "./inbox.css";

type Contact = { name: string | null; phone: string };
type Message = { id: string; direction: "INBOUND" | "OUTBOUND"; body: string; createdAt: string; source: "whatsapp" | "demo_or_automation" };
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
        {conversations?.map((item) => <button key={item.id} className="inbox-conversation" aria-pressed={selected === item.id} onClick={() => { setDetail(null); setDetailError(""); setSelected(item.id); }}><span><strong>{item.contact.name || item.contact.phone}</strong><small>{item.contact.name && item.contact.phone}</small><small>{item.messages[0]?.body || "Incoming message"}</small></span><time>{item.lastInboundAt ? time(item.lastInboundAt) : ""}</time></button>)}
      </section>
      <section className="panel inbox-detail" aria-label="Conversation messages">
        {!selected && <p>Select a conversation to view its messages.</p>}
        {selected && !detail && !detailError && <p>Loading messages…</p>}
        {detailError && <p className="error" role="alert">{detailError}</p>}
        {detail?.conversation.status === "NEEDS_HUMAN" && <button type="button" className="btn secondary" disabled={resolving} onClick={() => void resolve(detail.conversation.id)}>{resolving ? "Resolving…" : "Resolve handoff"}</button>}
        {detail && <><h2>{detail.conversation.contact.name || detail.conversation.contact.phone}</h2><p className="muted">{detail.conversation.contact.name && detail.conversation.contact.phone}</p><div className="inbox-messages" aria-live="polite">{detail.messages.map((message) => <article className={`inbox-message ${message.direction.toLowerCase()}`} key={message.id}><p>{message.body}</p><small>{message.source === "whatsapp" ? "Received from WhatsApp" : message.direction === "OUTBOUND" ? "Automated/demo record" : "Demo message"} · {time(message.createdAt)}</small></article>)}</div><p className="muted">Automated replies shown here are records; real outbound delivery is not enabled yet.</p></>}
      </section>
    </div>
  </>;
}
