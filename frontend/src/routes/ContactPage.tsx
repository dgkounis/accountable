import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useContact, useTimeline, useToday } from "../api/hooks";
import { ActivityComposer } from "../components/ActivityComposer";
import { LateTag, StageChip, StatusChip } from "../components/Chips";
import { ConfirmDelete, type DeleteTarget } from "../components/ConfirmDelete";
import { Panel } from "../components/Panel";
import {
  Authors,
  Details,
  LinkedRecord,
  RecordHeader,
  RecordTimeline,
  idParam,
  recordFallback,
} from "../components/RecordLayout";
import { Empty } from "../components/States";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { money, plural } from "../lib/format";

export function ContactPage() {
  const id = idParam(useParams().id);
  const navigate = useNavigate();
  const today = useToday();
  const [deleted, setDeleted] = useState(false);
  const contact = useContact(id, id > 0 && !deleted);
  const timeline = useTimeline("contacts", id, id > 0 && !deleted && contact.isSuccess);
  const [editing, setEditing] = useState<"contact" | "deal" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const fallback = recordFallback(id, contact, "contact");
  if (fallback || !contact.data) return fallback;
  const c = contact.data;

  return (
    <>
      <RecordHeader
        back="/contacts"
        backLabel="Contacts"
        title={c.name}
        eyebrow={
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 4 }}>
            <StatusChip status={c.status} />
            {c.job_title && <span className="muted">{c.job_title}</span>}
          </div>
        }
        onEdit={() => setEditing("contact")}
        onDelete={() => setDeleting({ kind: "contacts", id: c.id, name: c.name })}
      />
      <div className="grid record">
        <div className="span-5 col">
          <Panel title="Details">
            <Details
              items={[
                [
                  "Email",
                  c.email ? (
                    <a className="link" href={`mailto:${c.email}`}>
                      {c.email}
                    </a>
                  ) : null,
                ],
                ["Phone", c.phone ? <span className="mono">{c.phone}</span> : null],
                ["Job title", c.job_title],
                ["Status", <StatusChip status={c.status} />],
              ]}
            />
            <Authors record={c} today={today} />
          </Panel>
          <Panel title="Organization">
            <LinkedRecord
              to={c.organization_id ? `/organizations/${c.organization_id}` : null}
              name={c.organization_name}
              empty={<>{c.name} isn't linked to an organization. Edit the contact to add one.</>}
            />
          </Panel>
          <Panel
            title="Deals"
            subtitle={`${plural(c.deals.length, "deal")} as main contact`}
            right={
              <button type="button" className="btn small" onClick={() => setEditing("deal")}>
                <Plus size={14} aria-hidden="true" /> Add deal
              </button>
            }
          >
            {c.deals.length === 0 ? (
              <Empty>No deals here yet. Add one to start tracking it.</Empty>
            ) : (
              <div className="list">
                {c.deals.map((d) => (
                  <div className="list-row" key={d.id}>
                    <div className="main">
                      <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      <div className="meta mono">{money(d.value)}</div>
                    </div>
                    <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      {d.is_late && <LateTag />}
                      <StageChip stage={d.stage} />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <div className="span-7 col">
          <ActivityComposer target={{ contact_id: c.id }} />
          <Panel title="Timeline">
            <RecordTimeline
              timeline={timeline}
              viewing={{ kind: "contact", id: c.id }}
              today={today}
            />
          </Panel>
        </div>
      </div>
      {editing === "contact" && <ContactForm open contact={c} onClose={() => setEditing(null)} />}
      {editing === "deal" && (
        <DealForm
          open
          initialContactId={c.id}
          initialOrganizationId={c.organization_id ?? undefined}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDelete
        target={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          setDeleted(true);
          navigate("/contacts", { replace: true });
        }}
      />
    </>
  );
}
