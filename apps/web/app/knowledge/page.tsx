"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Icon } from "../components/ui-icon";
import { useToast } from "../components/toast";
import { apiFetch } from "../lib/api";

type KnowledgeDocument = { content: string; chunkCount: number };
const messageFor = (error: unknown) =>
  error instanceof Error ? error.message : "Could not complete the knowledge request.";

export default function KnowledgePage() {
  const toast = useToast();
  const [content, setContent] = useState("");
  const [saved, setSaved] = useState<KnowledgeDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    apiFetch<{ document: KnowledgeDocument | null }>("/knowledge")
      .then(({ document }) => {
        if (current) {
          setContent(document?.content ?? "");
          setSaved(document);
        }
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

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await apiFetch<{ document: KnowledgeDocument }>("/knowledge", {
        method: "PUT",
        body: JSON.stringify({ content }),
      });
      setSaved(result.document);
      setContent(result.document.content);
      toast("Knowledge saved and ready for the AI agent.", "success");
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
          <p className="eyebrow">AI agent</p>
          <h1>Knowledge</h1>
          <p>Give your agent the information it needs to answer customer questions.</p>
        </div>
        <Link className="btn secondary" href="/chatbot">
          Test in Chatbot <Icon name="arrowRight" size={17} />
        </Link>
      </div>
      <div className="af-grid af-split">
        <form className="panel af-form" onSubmit={save}>
          <div className="af-header">
            <span className="af-icon">
              <Icon name="book" size={21} />
            </span>
            <div>
              <h2>Business knowledge</h2>
              <p>Keep your approved answers together in one document.</p>
            </div>
          </div>
          {loading ? (
            <div className="skeleton af-loading" />
          ) : (
            <>
              <label className="field">
                Workspace document
                <textarea
                  className="af-document"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  maxLength={50000}
                  required
                  rows={15}
                  readOnly={busy}
                  placeholder={
                    "Services\nWhat do you offer?\n\nPricing\nList your approved rates.\n\nFrequently asked questions\nInclude common questions and answers.\n\nTone\nHow should replies sound?"
                  }
                />
                <small>{content.length.toLocaleString("en-IN")} / 50,000 characters</small>
              </label>
              <div className="af-save-line">
                <button className="btn" disabled={busy || !content.trim()}>
                  <Icon name="check" size={17} />
                  {busy ? "Saving…" : "Save knowledge"}
                </button>
                {saved && (
                  <span className="muted" role="status">
                    {saved.content === content
                      ? `${saved.chunkCount} retrieval chunk${saved.chunkCount === 1 ? "" : "s"} ready`
                      : "Unsaved changes"}
                  </span>
                )}
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </form>
        <aside className="stack">
          <section className="panel af-guide af-dark">
            <div className="af-header">
              <span className="af-icon">
                <Icon name="sparkles" size={21} />
              </span>
              <h2>Writing for your agent</h2>
            </div>
            <ol className="af-steps">
              <li>
                <strong>Describe your services</strong>Include what each service covers and who can use it.
              </li>
              <li>
                <strong>Be precise about pricing</strong>Specify the currency, billing period and any
                exclusions.
              </li>
              <li>
                <strong>Answer common questions</strong>Cover opening hours, delivery and refund policies.
              </li>
              <li>
                <strong>Give an example of your tone</strong>Write a short reply as you would send it to a
                customer.
              </li>
            </ol>
          </section>
          <section className="panel af-header">
            <span className="af-icon">
              <Icon name="shield" size={21} />
            </span>
            <div>
              <h2>Keep details private</h2>
              <p>Leave out passwords, access tokens and customer records.</p>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
