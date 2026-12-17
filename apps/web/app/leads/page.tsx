"use client";

import Link from "next/link";
import { Icon } from "../components/ui-icon";
import { ContactLabel, DataTable, TableEmpty, useTableData } from "../components/data-table";

type Lead = {
  id: string;
  sourceAdId: string;
  sourceUrl?: string | null;
  headline?: string | null;
  updatedAt: string;
  contact: { name?: string | null; phone: string };
};
type AiLead = { id: string; need: string; createdAt: string; contact: { name?: string | null; phone: string } | null };

export default function LeadsPage() {
  const state = useTableData<{ leads: Lead[] }>("/ad-leads");
  const leads = state.data?.leads;
  const aiState = useTableData<{ leads: AiLead[] }>("/leads");
  const aiLeads = aiState.data?.leads;
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Your audience</p>
          <h1>Leads</h1>
          <p>See leads captured by your AI agent and your Click-to-WhatsApp ads.</p>
        </div>
      </div>
      <DataTable
        title="Referral leads"
        columns={["Contact", "Ad headline", "Ad ID", "Status", "Source"]}
        count={leads?.length}
        state={state}
        empty={
          <TableEmpty
            icon="target"
            title="Waiting for your first ad lead"
            details="Connect your number in Settings. Leads appear when a customer starts a chat from an ad."
          >
            <Link className="btn" href="/settings">
              Open settings
              <Icon name="arrowRight" size={17} />
            </Link>
          </TableEmpty>
        }
      >
        {leads?.map((lead) => (
          <tr key={lead.id}>
            <td>
              <ContactLabel name={lead.contact.name} phone={lead.contact.phone} />
            </td>
            <td>{lead.headline || "Not available"}</td>
            <td>{lead.sourceAdId}</td>
            <td>
              <span className="data-status captured">Captured</span>
              <small>{new Date(lead.updatedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</small>
            </td>
            <td>
              {lead.sourceUrl && /^https?:\/\//i.test(lead.sourceUrl) ? (
                <a
                  className="data-source"
                  href={lead.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View source for ad ${lead.sourceAdId} in a new tab`}
                >
                  View source <Icon name="external" size={14} />
                </a>
              ) : (
                "Not available"
              )}
            </td>
          </tr>
        ))}
      </DataTable>
      <DataTable title="AI-captured leads" columns={["Contact", "Customer need", "Captured"]} count={aiLeads?.length} state={aiState} empty={<TableEmpty icon="target" title="No AI-captured leads yet" details="Leads saved by your AI agent will appear here."><Link className="btn" href="/chatbot">Open AI agent</Link></TableEmpty>}>
        {aiLeads?.map((lead) => <tr key={lead.id}><td>{lead.contact ? <ContactLabel name={lead.contact.name} phone={lead.contact.phone} /> : "Contact unavailable"}</td><td>{lead.need}</td><td>{new Date(lead.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</td></tr>)}
      </DataTable>
    </>
  );
}
