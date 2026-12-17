"use client";

import Link from "next/link";
import { Icon } from "../components/ui-icon";
import { DataTable, TableEmpty, useTableData } from "../components/data-table";

type Wallet = { balanceMinorUnits: number; currency: string };
type Transaction = {
  id: string;
  amountMinorUnits: number;
  type: string;
  reference?: string | null;
  createdAt: string;
};

export default function WalletPage() {
  const state = useTableData<{ wallet: Wallet; transactions: Transaction[] }>("/wallet");
  const { wallet, transactions } = state.data ?? {};
  const money = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: wallet?.currency ?? "INR",
    minimumFractionDigits: 2,
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Billing</p>
          <h1>Wallet</h1>
          <p>Review your workspace balance and recent charges.</p>
        </div>
      </div>
      <section className="data-balance">
        <article className="panel wallet-total">
          <h2>
            <Icon name="wallet" size={20} />
            Available balance
          </h2>
          {state.loading ? (
            <span className="skeleton data-skeleton" />
          ) : (
            <strong>{wallet ? money.format(wallet.balanceMinorUnits / 100) : "Not available"}</strong>
          )}
          <p>Demo balance · Top-ups are disabled</p>
        </article>
        <article className="panel wallet-info">
          <h2>How charges work</h2>
          <p>
            <Icon name="megaphone" size={18} />
            Campaigns cost a fixed amount per opted-in recipient. Your balance must cover the full audience.
          </p>
          <p>
            <Icon name="sparkles" size={18} />
            Each AI reply also uses wallet credit.
          </p>
        </article>
      </section>
      <DataTable
        title="Transaction history"
        columns={["Date", "Type", "Reference", "Amount"]}
        count={transactions?.length}
        state={state}
        empty={
          <TableEmpty
            icon="wallet"
            title="No transactions yet"
            details="Your first campaign debit will appear here."
          >
            <Link className="btn" href="/campaigns">
              View campaigns
              <Icon name="arrowRight" size={17} />
            </Link>
          </TableEmpty>
        }
      >
        {transactions?.map((transaction) => (
          <tr key={transaction.id}>
            <td>
              {new Date(transaction.createdAt).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </td>
            <td>
              <span className={`data-status ${transaction.amountMinorUnits < 0 ? "debit" : "credit"}`}>
                {transaction.type.replaceAll("_", " ").toLowerCase()}
              </span>
            </td>
            <td>
              <code>{transaction.reference || "Not available"}</code>
            </td>
            <td className="data-amount">
              <strong>{money.format(transaction.amountMinorUnits / 100)}</strong>
            </td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
