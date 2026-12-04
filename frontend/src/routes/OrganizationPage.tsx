import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useOrganization, useTimeline, useToday } from "../api/hooks";
import { StageChip, StatusChip } from "../components/Chips";
import { ConfirmDelete, type DeleteTarget } from "../components/ConfirmDelete";
import { Panel } from "../components/Panel";
import { Details, RecordHeader, idParam } from "../components/RecordLayout";
import { Empty, LoadError, Loading } from "../components/States";
import { Timeline } from "../components/Timeline";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { OrganizationForm } from "../forms/OrganizationForm";
import { money, plural } from "../lib/format";
import { NotFound } from "./NotFound";

export function OrganizationPage() {
  const id = idParam(useParams().id);
  const navigate = useNavigate();
  const today = useToday();
  const [deleted, setDeleted] = useState(false);
  const org = useOrganization(id, id > 0 && !deleted);
  const timeline = useTimeline("organizations", id, id > 0 && !deleted && org.isSuccess);
  const [editing, setEditing] = useState<"org" | "contact" | "deal" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  if (id === 0 || (org.error instanceof ApiError && org.error.status === 404)) return <NotFound what="organization" />;
  if (org.isPending) return <Loading />;
  if (org.isError) return <LoadError error={org.error} />;
  const o = org.data;
  const openDeals = o.deals.filter((d) => d.stage !== "won" && d.stage !== "lost");

  return (
    <>
      <RecordHeader
        back="/organizations"
        backLabel="Organizations"
        title={o.name}
        eyebrow={o.industry && <div className="muted">{o.industry}</div>}
        onEdit={() => setEditing("org")}
        onDelete={() => setDeleting({ kind: "organizations", id: o.id, name: o.name })}
      />
      <div className="grid record">
        <div className="span-5 col">
          <Panel title="Details">
            <Details
              items={[
                [
                  "Website",
                  o.website ? (
                    <a className="link" href={o.website} target="_blank" rel="noreferrer">
                      {o.website.replace(/^https?:\/\//, "")}
                    </a>
                  ) : null,
                ],
                ["Industry", o.industry],
                ["Open deals", <span className="mono">{openDeals.length}</span>],
                ["Open value", <span className="mono">{money(o.open_value)}</span>],
                ["Notes", o.notes],
              ]}
            />
          </Panel>
          <Panel
            title="Contacts"
            subtitle={plural(o.contacts.length, "contact")}
            right={
              <button type="button" className="btn small" onClick={() => setEditing("contact")}>
                <Plus size={14} aria-hidden="true" /> Add contact
              </button>
            }
          >
            {o.contacts.length === 0 ? (
              <Empty>No contacts here yet. Add the people you deal with at {o.name}.</Empty>
            ) : (
              <div className="list">
                {o.contacts.map((c) => (
                  <div className="list-row" key={c.id}>
                    <div className="main">
                      <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                      <div className="meta">{c.job_title ?? c.email ?? ""}</div>
                    </div>
                    <StatusChip status={c.status} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <Panel
            title="Deals"
            subtitle={plural(o.deals.length, "deal")}
            right={
              <button type="button" className="btn small" onClick={() => setEditing("deal")}>
                <Plus size={14} aria-hidden="true" /> Add deal
              </button>
            }
          >
            {o.deals.length === 0 ? (
              <Empty>No deals here yet. Add one to start tracking it.</Empty>
            ) : (
              <div className="list">
                {o.deals.map((d) => (
                  <div className="list-row" key={d.id}>
                    <div className="main">
                      <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      <div className="meta mono">{money(d.value)}</div>
                    </div>
                    <StageChip stage={d.stage} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <div className="span-7 col">
          <Panel title="Timeline" subtitle="Everything on this organization's contacts and deals">
            {timeline.isPending ? (
              <Loading />
            ) : timeline.isError ? (
              <LoadError error={timeline.error} />
            ) : (
              <Timeline entries={timeline.data} viewing={{ kind: "organization", id: o.id }} today={today} />
            )}
          </Panel>
        </div>
      </div>
      {editing === "org" && <OrganizationForm open organization={o} onClose={() => setEditing(null)} />}
      {editing === "contact" && <ContactForm open initialOrganizationId={o.id} onClose={() => setEditing(null)} />}
      {editing === "deal" && <DealForm open initialOrganizationId={o.id} onClose={() => setEditing(null)} />}
      <ConfirmDelete
        target={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          setDeleted(true);
          navigate("/organizations", { replace: true });
        }}
      />
    </>
  );
}
