"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "../components/ui-icon";
import { apiFetch } from "../lib/api";
import { useToast } from "../components/toast";
import {
  DailyChart,
  MetricCards,
  RecentActivity,
  useWorkspaceData,
  type Summary,
} from "../components/metrics";

type Handoff = {
  id: string;
  updatedAt: string;
  contact: { name?: string | null; phone: string };
};

function Handoffs({ count, onResolved }: { count?: number; onResolved: () => void }) {
  const { data, warning, reload } = useWorkspaceData<{ alerts: Handoff[] }>("/handoff-alerts");
  const toast = useToast();
  const [resolving, setResolving] = useState<string | null>(null);
  async function resolve(id: string) {
    setResolving(id);
    try { await apiFetch(`/conversations/${id}/resolve`, { method: "POST" }); reload(); onResolved(); toast("Handoff resolved.", "success"); }
    catch (error) { toast(error instanceof Error ? error.message : "Could not resolve handoff.", "error"); }
    finally { setResolving(null); }
  }
  return (
    <section className="panel metrics-handoffs">
      <div className="metrics-title">
        <h2>Open handoff alerts</h2>
        {count !== undefined && <span className="metrics-open-count">{count}</span>}
      </div>
      {warning}
      {!data ? (
        !warning && <div className="skeleton metrics-placeholder" />
      ) : data.alerts.length ? (
        <ul className="metrics-list">
          {data.alerts.map(({ id, contact }) => (
            <li key={id}>
              <div>
                <span className="metric-symbol metric-gold">
                  <Icon name="bell" size={17} />
                </span>
                <span>
                  <b>{contact.name || contact.phone}</b>
                  <small>{contact.name ? contact.phone : "Waiting for a team member"}</small>
                </span>
              </div>
              <button type="button" className="btn secondary" disabled={resolving !== null} onClick={() => void resolve(id)}>{resolving === id ? "Resolving…" : "Resolve"}</button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="metrics-empty">
          <span className="metric-symbol metric-mint">
            <Icon name="checkCheck" size={20} />
          </span>
          <p>No conversations need human attention right now.</p>
        </div>
      )}
      <Link className="metrics-link" href="/settings">
        Handoff settings <Icon name="arrowRight" size={15} />
      </Link>
    </section>
  );
}

function NextStep() {
  return (
    <aside className="panel metrics-next">
      <div className="metrics-art" aria-hidden="true">
        <span>
          <Icon name="message" size={35} />
        </span>
        <span>
          <Icon name="checkCheck" size={24} />
        </span>
        <Icon name="sparkles" size={24} />
      </div>
      <p className="eyebrow">Next step</p>
      <h2>Connect your test number</h2>
      <p>Add your phone number ID and WhatsApp Business account in Settings to receive messages.</p>
      <Link className="btn" href="/settings">
        Open settings <Icon name="arrowRight" size={16} />
      </Link>
    </aside>
  );
}

export default function Dashboard() {
  const [greeting, setGreeting] = useState("Welcome");
  const { data, warning, reload } = useWorkspaceData<Summary>("/dashboard/summary");

  useEffect(() => {
    const timer = window.setTimeout(() => { const hour = new Date().getHours(); setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <header className="page-heading">
        <div>
          <p className="eyebrow">Workspace overview</p>
          <h1>{greeting}</h1>
          <p>Track your campaigns, conversations and leads.</p>
        </div>
        <Link className="btn" href="/settings">
          <Icon name="link" size={17} /> Connect WhatsApp
        </Link>
      </header>
      {warning}
      <div className="stack metrics-workspace">
        {(data || !warning) && <MetricCards data={data} />}
        <div className="metrics-layout">
          {(data || !warning) && <DailyChart data={data} showTotals />}
          <NextStep />
          {(data || !warning) && <RecentActivity data={data} stale={Boolean(warning)} />}
          <Handoffs count={data?.handoffs} onResolved={reload} />
        </div>
      </div>
    </>
  );
}
