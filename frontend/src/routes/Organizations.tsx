import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { ConfirmDelete, type DeleteTarget } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { PageHeader } from "../components/PageHeader";
import { RowActions } from "../components/RowActions";
import { Empty, LoadError, Loading } from "../components/States";
import { OrganizationForm } from "../forms/OrganizationForm";
import { money } from "../lib/format";

const searchText = (o: Organization) => [o.name, o.industry, o.website].filter(Boolean).join(" ");

export function Organizations() {
  const organizations = useOrganizations();
  const [editing, setEditing] = useState<Organization | "new" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const columns: Column<Organization>[] = [
    {
      id: "name",
      accessorFn: (o) => o.name,
      header: "Name",
      sortFn: "text",
      cell: ({ row }) => (
        <Link className="name" to={`/organizations/${row.original.id}`}>
          {row.original.name}
        </Link>
      ),
    },
    {
      id: "industry",
      accessorFn: (o) => o.industry ?? undefined,
      header: "Industry",
      sortFn: "text",
      sortUndefined: "last",
    },
    {
      id: "website",
      accessorFn: (o) => o.website ?? undefined,
      header: "Website",
      sortFn: "text",
      sortUndefined: "last",
      cell: ({ row }) =>
        row.original.website ? (
          <a className="link" href={row.original.website} target="_blank" rel="noreferrer">
            {row.original.website.replace(/^https?:\/\//, "")}
          </a>
        ) : null,
    },
    {
      id: "contacts",
      accessorFn: (o) => o.contact_count,
      header: "Contacts",
      sortFn: "basic",
      meta: { numeric: true },
    },
    {
      id: "open_deals",
      accessorFn: (o) => o.open_deal_count,
      header: "Open deals",
      sortFn: "basic",
      meta: { numeric: true },
    },
    {
      id: "open_value",
      accessorFn: (o) => o.open_value,
      header: "Open value",
      sortFn: "basic",
      meta: { numeric: true },
      cell: ({ row }) => money(row.original.open_value),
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
            setDeleting({ kind: "organizations", id: row.original.id, name: row.original.name })
          }
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Organizations"
        actions={
          <button type="button" className="btn primary" onClick={() => setEditing("new")}>
            <Plus size={16} aria-hidden="true" /> New organization
          </button>
        }
      />
      {organizations.isPending ? (
        <Loading />
      ) : organizations.isError ? (
        <LoadError error={organizations.error} />
      ) : (
        <DataTable
          label="Organizations"
          noun="organizations"
          data={organizations.data}
          columns={columns}
          searchText={searchText}
          searchPlaceholder="Search name, industry or website"
          defaultSort={{ id: "name", desc: false }}
          rowHref={(o) => `/organizations/${o.id}`}
          empty={
            <Empty
              action={
                <button type="button" className="btn primary" onClick={() => setEditing("new")}>
                  New organization
                </button>
              }
            >
              No organizations yet. Add the companies you do business with.
            </Empty>
          }
        />
      )}
      {editing && (
        <OrganizationForm
          open
          organization={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
