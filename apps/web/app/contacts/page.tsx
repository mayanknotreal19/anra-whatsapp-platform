"use client";

import { type FormEvent, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { Icon } from "../components/ui-icon";
import { useToast } from "../components/toast";
import { ContactLabel, DataDialog, DataTable, TableEmpty, useTableData } from "../components/data-table";

const consentLabels = { OPTED_IN: "Opted in", OPTED_OUT: "Opted out", UNKNOWN: "Unknown" };
type Contact = {
  id: string;
  name?: string | null;
  phone: string;
  tags: string[];
  optInStatus: keyof typeof consentLabels;
  optInSource?: string | null;
};
type ImportRow = {
  row: number;
  status: "imported" | "invalid_phone" | "duplicate" | "invalid";
  message: string;
};
type ImportResult = { imported: number; report: ImportRow[] };

function ConsentOptions() {
  return Object.entries(consentLabels).map(([key, value]) => (
    <option key={key} value={key}>
      {value}
    </option>
  ));
}

export default function ContactsPage() {
  const toast = useToast();
  const addDialog = useRef<HTMLDialogElement>(null);
  const csvDialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [report, setReport] = useState<ImportResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Contact | null>(null);
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (status) params.set("optInStatus", status);
  const state = useTableData<{ contacts: Contact[] }>(`/contacts?${params}`, search ? 180 : 0);
  const contacts = state.data?.contacts;
  const openAdd = () => {
    setError("");
    setEditing(null);
    addDialog.current?.showModal();
  };
  const openEdit = (contact: Contact) => {
    setError("");
    setEditing(contact);
    addDialog.current?.showModal();
  };
  async function removeContact(contact: Contact) {
    if (!window.confirm(`Delete ${contact.name || contact.phone}? Their conversations and lead records will also be removed.`)) return;
    setBusy(true);
    try { await apiFetch(`/contacts/${contact.id}`, { method: "DELETE" }); state.reload(); toast("Contact deleted.", "success"); }
    catch (cause) { toast(cause instanceof Error ? cause.message : "Could not delete contact.", "error"); }
    finally { setBusy(false); }
  }
  const openCsv = () => {
    setError("");
    csvDialog.current?.showModal();
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    try {
      if ("csv" in values) {
        const output = await apiFetch<ImportResult>("/contacts/import", {
          method: "POST",
          body: JSON.stringify({ csv: values.csv }),
        });
        setReport(output);
        if (output.report.length && output.imported === output.report.length) form.reset();
        csvDialog.current?.close();
        toast(
          `${output.imported} contact${output.imported === 1 ? "" : "s"} imported.`,
          output.imported ? "success" : "error",
        );
      } else {
        await apiFetch(editing ? `/contacts/${editing.id}` : "/contacts", {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify({
            name: values.name || undefined,
            phone: String(values.phone).trim(),
            tags: String(values.tags)
              .split("|")
              .map((tag) => tag.trim())
              .filter(Boolean),
            optInStatus: values.optInStatus,
            optInSource: values.optInSource || undefined,
          }),
        });
        setReport(undefined);
        form.reset();
        addDialog.current?.close();
        toast(editing ? "Contact updated." : "Contact added.", "success");
      }
      state.reload();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not save contacts.";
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
          <p className="eyebrow">Audience</p>
          <h1>Contacts</h1>
          <p>Manage customer details, tags and WhatsApp consent.</p>
        </div>
        <div className="data-actions">
          <button className="btn secondary" onClick={openCsv} disabled={busy}>
            <Icon name="upload" size={17} />
            Import CSV
          </button>
          <button className="btn" onClick={openAdd} disabled={busy}>
            <Icon name="userPlus" size={17} />
            Add contact
          </button>
        </div>
      </div>
      {report && (
        <section className="panel csv-report" aria-label="Import report">
          <div className="data-dialog-title">
            <h2>
              Import report · {report.imported} of {report.report.length} imported
            </h2>
            <button
              type="button"
              className="btn secondary"
              aria-label="Dismiss report"
              onClick={() => setReport(undefined)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
          {report.report.length ? (
            <ul>
              {report.report.map((item) => (
                <li key={item.row}>
                  Row {item.row}
                  <span className={`data-status ${item.status}`}>{item.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No data rows found. Include the contacts below your column headers.</p>
          )}
        </section>
      )}
      <DataTable
        title="Workspace contacts"
        columns={["Contact", "Tags", "Consent", "Opt-in source", "Actions"]}
        count={contacts?.length}
        state={state}
        controls={
          <div className="data-filters">
            <label className="data-search">
              <Icon name="search" size={17} />
              <input
                type="search"
                value={search}
                aria-label="Search name or phone"
                placeholder="Search name or phone"
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <select
              aria-label="Filter by opt-in status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">All opt-in statuses</option>
              <ConsentOptions />
            </select>
          </div>
        }
        empty={
          search || status ? (
            <TableEmpty
              icon="search"
              title="No matching contacts"
              details="Try another name or phone number, or clear the consent filter."
            >
              <button
                className="btn secondary"
                onClick={() => {
                  setSearch("");
                  setStatus("");
                }}
              >
                Clear filters
              </button>
            </TableEmpty>
          ) : (
            <TableEmpty
              icon="users"
              title="Build your audience"
              details="Start with one customer or import a CSV of your existing contacts."
            >
              <button className="btn" onClick={openAdd} disabled={busy}>
                <Icon name="plus" size={16} />
                Add first contact
              </button>
            </TableEmpty>
          )
        }
      >
        {contacts?.map((contact) => (
          <tr key={contact.id}>
            <td>
              <ContactLabel name={contact.name} phone={contact.phone} />
            </td>
            <td>
              <div className="data-tags">
                {contact.tags.length ? contact.tags.map((tag, i) => <span key={i}>{tag}</span>) : "None"}
              </div>
            </td>
            <td>
              <span className={`data-status ${contact.optInStatus.toLowerCase()}`}>
                {consentLabels[contact.optInStatus]}
              </span>
            </td>
            <td>{contact.optInSource || "Not available"}</td>
            <td><div className="data-actions"><button type="button" className="btn secondary" disabled={busy} onClick={() => openEdit(contact)}>Edit</button><button type="button" className="btn secondary" disabled={busy} onClick={() => void removeContact(contact)}>Delete</button></div></td>
          </tr>
        ))}
      </DataTable>
      <DataDialog title={editing ? "Edit contact" : "Add contact"} id="add-contact" dialog={addDialog}>
        <form key={editing?.id ?? "new"} onSubmit={submit} className="stack">
          <div className="data-form-row">
            <label className="field">
              Name
              <input name="name" defaultValue={editing?.name ?? ""} placeholder="Asha Sharma" maxLength={100} autoComplete="name" />
            </label>
            <label className="field">
              Phone (E.164)
              <input
                name="phone"
                defaultValue={editing?.phone ?? ""}
                required
                type="tel"
                autoComplete="tel"
                placeholder="+919876543210"
                pattern="[+][1-9][0-9]{7,14}"
                title="Enter +, country code and number, with no spaces."
              />
            </label>
          </div>
          <label className="field">
            Tags
            <input name="tags" defaultValue={editing?.tags.join("|") ?? ""} placeholder="prospect|website" />
            <small>Separate tags with a vertical bar (|).</small>
          </label>
          <div className="data-form-row">
            <label className="field">
              Opt-in status
              <select name="optInStatus" defaultValue={editing?.optInStatus ?? "OPTED_IN"}>
                <ConsentOptions />
              </select>
            </label>
            <label className="field">
              Opt-in source
              <input name="optInSource" defaultValue={editing?.optInSource ?? ""} placeholder="Website form" maxLength={100} />
            </label>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Add contact"}
          </button>
        </form>
      </DataDialog>
      <DataDialog title="Import CSV" id="import-contacts" dialog={csvDialog}>
        <form onSubmit={submit} className="stack">
          <p>Paste your rows including these column headers. Use E.164 numbers with a country code.</p>
          <code className="data-code">name,phone,tags,opt_in_status,opt_in_source</code>
          <label className="field">
            CSV data
            <textarea
              name="csv"
              required
              rows={6}
              maxLength={1000000}
              spellCheck={false}
              placeholder={
                "name,phone,tags,opt_in_status,opt_in_source\nAsha,+919876543210,prospect|website,OPTED_IN,Website form"
              }
            />
            <small>Each row gets a result. Duplicates and invalid phone numbers are skipped.</small>
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn" disabled={busy}>
            <Icon name="upload" size={17} />
            {busy ? "Importing…" : "Import contacts"}
          </button>
        </form>
      </DataDialog>
    </>
  );
}
