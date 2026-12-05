import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useContacts } from "../api/hooks";
import type { Contact, Status } from "../api/types";
import { StatusChip } from "../components/Chips";
import { ConfirmDelete, type DeleteTarget } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { PageHeader } from "../components/PageHeader";
import { RowActions } from "../components/RowActions";
import { Empty, LoadError, Loading } from "../components/States";
import { ContactForm } from "../forms/ContactForm";
import { STATUSES } from "../lib/stages";

const searchText = (c: Contact) =>
  [c.name, c.email, c.phone, c.job_title, c.organization_name].filter(Boolean).join(" ");

const STATUS_ORDER: Record<Status, number> = { lead: 0, qualified: 1, customer: 2 };

export function Contacts() {
  const contacts = useContacts();
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") as Status | null) ?? null;
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const all = useMemo(() => contacts.data ?? [], [contacts.data]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    for (const s of STATUSES) c[s.key] = all.filter((x) => x.status === s.key).length;
    return c;
  }, [all]);
  const shown = useMemo(
    () => (status ? all.filter((c) => c.status === status) : all),
    [all, status],
  );

  const setStatus = (next: Status | null) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (next) p.set("status", next);
        else p.delete("status");
        p.delete("page");
        return p;
      },
      { replace: true },
    );

  const columns: Column<Contact>[] = [
    {
      id: "name",
      accessorFn: (c) => c.name,
      header: "Name",
      sortFn: "text",
      cell: ({ row }) => (
        <Link className="name" to={`/contacts/${row.original.id}`}>
          {row.original.name}
        </Link>
      ),
    },
    {
      id: "status",
      accessorFn: (c) => STATUS_ORDER[c.status],
      header: "Status",
      sortFn: "basic",
      cell: ({ row }) => <StatusChip status={row.original.status} />,
    },
    {
      id: "organization",
      accessorFn: (c) => c.organization_name ?? undefined,
      header: "Organization",
      sortFn: "text",
      sortUndefined: "last",
      cell: ({ row }) =>
        row.original.organization_id ? (
          <Link className="link" to={`/organizations/${row.original.organization_id}`}>
            {row.original.organization_name}
          </Link>
        ) : (
          <span className="muted">None</span>
        ),
    },
    {
      id: "job_title",
      accessorFn: (c) => c.job_title ?? undefined,
      header: "Job title",
      sortFn: "text",
      sortUndefined: "last",
    },
    {
      id: "email",
      accessorFn: (c) => c.email ?? undefined,
      header: "Email",
      sortFn: "text",
      sortUndefined: "last",
    },
    {
      id: "phone",
      accessorFn: (c) => c.phone ?? undefined,
      header: "Phone",
      sortFn: "text",
      sortUndefined: "last",
      cell: ({ row }) => <span className="mono">{row.original.phone}</span>,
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
            setDeleting({ kind: "contacts", id: row.original.id, name: row.original.name })
          }
        />
      ),
    },
  ];

  const filter = (
    <div className="segmented" role="group" aria-label="Filter by status">
      <button type="button" aria-pressed={status === null} onClick={() => setStatus(null)}>
        All <span className="count">{counts.all}</span>
      </button>
      {STATUSES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={status === s.key}
          onClick={() => setStatus(s.key)}
        >
          {s.plural} <span className="count">{counts[s.key]}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Contacts"
        actions={
          <button type="button" className="btn primary" onClick={() => setEditing("new")}>
            <Plus size={16} aria-hidden="true" /> New contact
          </button>
        }
      />
      {contacts.isPending ? (
        <Loading />
      ) : contacts.isError ? (
        <LoadError error={contacts.error} />
      ) : (
        <DataTable
          label="Contacts"
          noun="contacts"
          data={shown}
          columns={columns}
          searchText={searchText}
          searchPlaceholder="Search name, email, phone, job title or organization"
          defaultSort={{ id: "name", desc: false }}
          rowHref={(c) => `/contacts/${c.id}`}
          toolbar={filter}
          empty={
            <Empty
              action={
                <button type="button" className="btn primary" onClick={() => setEditing("new")}>
                  New contact
                </button>
              }
            >
              {status
                ? "No contacts with this status yet."
                : "No contacts yet. Add the people you deal with."}
            </Empty>
          }
        />
      )}
      {editing && (
        <ContactForm
          open
          contact={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
