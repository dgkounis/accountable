import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useDeals, useToday } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateTag, StageChip } from "../components/Chips";
import { ConfirmDelete, type DeleteTarget } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { useNewDeal } from "../components/NewDeal";
import { PageHeader } from "../components/PageHeader";
import { RowActions } from "../components/RowActions";
import { Empty, LoadError, Loading } from "../components/States";
import { DealForm } from "../forms/DealForm";
import { money, shortDate } from "../lib/format";
import { STAGES, stageInfo } from "../lib/stages";

const searchText = (d: Deal) =>
  [d.name, d.organization_name, d.contact_name, stageInfo(d.stage).label].filter(Boolean).join(" ");

const STAGE_ORDER = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));

export function Deals() {
  const deals = useDeals();
  const today = useToday();
  const newDeal = useNewDeal();
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const columns: Column<Deal>[] = [
    {
      id: "close_date",
      accessorFn: (d) => d.close_date ?? undefined,
      header: "Close date",
      sortFn: "basic",
      sortUndefined: "last",
      cell: ({ row }) => {
        const d = row.original;
        if (!d.close_date) return <span className="muted">No date</span>;
        return (
          <span
            style={{ display: "inline-flex", gap: 8, alignItems: "center" }}
            data-late={d.is_late || undefined}
          >
            <span className={`mono${d.is_late ? " late-text" : ""}`}>
              {shortDate(d.close_date, today, true)}
            </span>
            {d.is_late && <LateTag />}
          </span>
        );
      },
    },
    {
      id: "name",
      accessorFn: (d) => d.name,
      header: "Name",
      sortFn: "text",
      cell: ({ row }) => (
        <Link className="name" to={`/deals/${row.original.id}`}>
          {row.original.name}
        </Link>
      ),
    },
    {
      id: "stage",
      accessorFn: (d) => STAGE_ORDER[d.stage],
      header: "Stage",
      sortFn: "basic",
      cell: ({ row }) => <StageChip stage={row.original.stage} />,
    },
    {
      id: "organization",
      accessorFn: (d) => d.organization_name ?? undefined,
      header: "Organization",
      sortFn: "text",
      sortUndefined: "last",
      cell: ({ row }) =>
        row.original.organization_id ? (
          <Link className="link" to={`/organizations/${row.original.organization_id}`}>
            {row.original.organization_name}
          </Link>
        ) : null,
    },
    {
      id: "contact",
      accessorFn: (d) => d.contact_name ?? undefined,
      header: "Main contact",
      sortFn: "text",
      sortUndefined: "last",
      cell: ({ row }) =>
        row.original.contact_id ? (
          <Link className="link" to={`/contacts/${row.original.contact_id}`}>
            {row.original.contact_name}
          </Link>
        ) : null,
    },
    {
      id: "value",
      accessorFn: (d) => d.value,
      header: "Value",
      sortFn: "basic",
      meta: { numeric: true },
      cell: ({ row }) => money(row.original.value),
    },
    {
      id: "probability",
      accessorFn: (d) => d.probability,
      header: "Probability",
      sortFn: "basic",
      meta: { numeric: true },
      cell: ({ row }) => `${row.original.probability}%`,
    },
    {
      id: "expected",
      accessorFn: (d) => d.expected_revenue,
      header: "Expected revenue",
      sortFn: "basic",
      meta: { numeric: true },
      cell: ({ row }) => money(row.original.expected_revenue),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      meta: { className: "actions" },
      cell: ({ row }) => (
        <RowActions
          label={row.original.name}
          onEdit={() => setEditing(row.original)}
          onDelete={() =>
            setDeleting({ kind: "deals", id: row.original.id, name: row.original.name })
          }
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Deals"
        actions={
          <button type="button" className="btn primary" onClick={() => newDeal()}>
            <Plus size={16} aria-hidden="true" /> New deal
          </button>
        }
      />
      {deals.isPending ? (
        <Loading />
      ) : deals.isError ? (
        <LoadError error={deals.error} />
      ) : (
        <DataTable
          label="Deals"
          noun="deals"
          data={deals.data}
          columns={columns}
          searchText={searchText}
          searchPlaceholder="Search name, organization, contact or stage"
          defaultSort={{ id: "close_date", desc: false }}
          rowHref={(d) => `/deals/${d.id}`}
          empty={
            <Empty
              action={
                <button type="button" className="btn primary" onClick={() => newDeal()}>
                  New deal
                </button>
              }
            >
              No deals here yet. Add one to start tracking it.
            </Empty>
          }
        />
      )}
      {editing && <DealForm open deal={editing} onClose={() => setEditing(null)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
