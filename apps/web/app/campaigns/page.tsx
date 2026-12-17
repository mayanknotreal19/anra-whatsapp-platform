"use client";

import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { Icon } from "../components/ui-icon";
import { useToast } from "../components/toast";
import { DataDialog, DataTable, TableEmpty, useTableData } from "../components/data-table";

type Campaign = {
  id: string;
  name: string;
  audienceTag?: string | null;
  status: string;
  createdAt: string;
  scheduledAt: string | null;
  _count: { messages: number };
};

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function CampaignsPage() {
  const state = useTableData<{ campaigns: Campaign[] }>("/campaigns");
  const campaigns = state.data?.campaigns;
  const dialog = useRef<HTMLDialogElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [templateInfo, setTemplateInfo] = useState<{ mode: string; templates: { name: string; language: string; category: string; body: string }[]; hasMore: boolean } | null>(null);
  const [templateError, setTemplateError] = useState("");
  async function loadTemplates() {
    setTemplateError("");
    try { setTemplateInfo(await apiFetch("/whatsapp/templates")); }
    catch (cause) { setTemplateError(cause instanceof Error ? cause.message : "Could not load templates."); }
  }
  const open = () => {
    setError("");
    dialog.current?.showModal();
  };

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setError("");
    setBusy(true);
    try {
      const scheduledAt = values.scheduledAt ? new Date(String(values.scheduledAt)).toISOString() : undefined;
      const output = await apiFetch<{ audienceCount: number }>("/campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: values.name,
          audienceTag: values.audienceTag || undefined,
          body: values.body,
          scheduledAt,
        }),
      });
      dialog.current?.close();
      toast(
        `Campaign ${scheduledAt ? "scheduled" : "queued"} for ${output.audienceCount} opted-in contact${output.audienceCount === 1 ? "" : "s"}.`,
        "success",
      );
      form.reset();
      state.reload();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not save the campaign.";
      setError(message);
      toast(message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Outbound</p>
          <h1>Campaigns</h1>
          <p>Plan broadcasts and track sends to opted-in contacts.</p>
        </div>
        <button className="btn" onClick={open} disabled={busy}>
          <Icon name="plus" size={18} />
          Create campaign
        </button>
      </div>
      <DataTable
        title="Campaign history"
        columns={["Campaign", "Recipients", "Status", "Created"]}
        count={campaigns?.length}
        state={state}
        empty={
          <TableEmpty
            icon="megaphone"
            title="Plan your first broadcast"
            details="Choose an audience, write a personal message and send it now or later."
          >
            <button className="btn" onClick={open} disabled={busy}>
              <Icon name="send" size={17} />
              Start a campaign
            </button>
          </TableEmpty>
        }
      >
        {campaigns?.map((campaign) => (
          <tr key={campaign.id}>
            <td>
              <div className="data-primary">
                <span className="data-emblem">
                  <Icon name="megaphone" size={18} />
                </span>
                <div>
                  <strong>{campaign.name}</strong>
                  <small>{campaign.audienceTag || "All opted-in contacts"}</small>
                </div>
              </div>
            </td>
            <td className="data-amount">{campaign._count.messages.toLocaleString("en-IN")}</td>
            <td>
              <span className={`data-status ${campaign.status.toLowerCase()}`}>
                {campaign.status.toLowerCase()}
              </span>
              {campaign.scheduledAt && campaign.status === "SCHEDULED" && (
                <small>{dateTime.format(new Date(campaign.scheduledAt))}</small>
              )}
            </td>
            <td>{dateTime.format(new Date(campaign.createdAt))}</td>
          </tr>
        ))}
      </DataTable>
      <aside className="panel data-note">
        <span className="data-emblem">
          <Icon name="users" size={19} />
        </span>
        <div>
          <h2>Campaign audience</h2>
          <p>Only opted-in contacts receive campaigns. In mock mode, delivery is simulated.</p>
        </div>
        <Link href="/contacts" className="btn secondary">
          Manage contacts
          <Icon name="arrowRight" size={16} />
        </Link>
      </aside>
      <section className="panel">
        <h2>Meta-approved templates</h2>
        <p>Live campaigns require an approved template and recipient approval. Campaign sending is not available yet.</p>
        <button type="button" className="btn secondary" onClick={() => void loadTemplates()}>Check approved templates</button>
        {templateError && <p className="error" role="alert">{templateError}</p>}
        {templateInfo?.mode === "mock" && <p>Demo mode: no Meta templates were fetched.</p>}
        {templateInfo?.mode === "live" && templateInfo.templates.length === 0 && <p>No approved templates were found.</p>}
        {templateInfo?.templates.map((template) => <article key={`${template.name}:${template.language}`}><strong>{template.name}</strong> <span>{template.language} {template.category}</span>{template.body && <p>{template.body}</p>}</article>)}
        {templateInfo?.hasMore && <p>Only the first 100 templates are shown. View the full list in Meta Business Manager.</p>}
      </section>
      <DataDialog title="Create campaign" dialog={dialog} id="new-campaign">
        <form onSubmit={create} className="stack">
          <div className="data-form-row">
            <label className="field">
              Campaign name
              <input name="name" required maxLength={100} placeholder="Summer follow-up" />
            </label>
            <label className="field">
              Audience tag (optional)
              <input name="audienceTag" maxLength={50} placeholder="All opted-in contacts" />
            </label>
          </div>
          <label className="field">
            Message body
            <textarea
              name="body"
              required
              maxLength={2000}
              placeholder="Hi {{name}}, thanks for your interest in Anra Solutions."
            />
            <small>
              Use <code>{"{{name}}"}</code> for the contact’s name.
            </small>
          </label>
          <label className="field">
            Send now or schedule later
            <input name="scheduledAt" type="datetime-local" />
            <small>Choose a local time or leave blank to send immediately.</small>
          </label>
          <p className="data-hint">
            <Icon name="wallet" size={18} />
            Your wallet is charged per opted-in recipient. Insufficient balance blocks the campaign.
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn" disabled={busy}>
            <Icon name="send" size={17} />
            {busy ? "Saving…" : "Save campaign"}
          </button>
        </form>
      </DataDialog>
    </>
  );
}
