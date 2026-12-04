import { differenceInCalendarDays, parseISO } from "date-fns";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useDeal, useTimeline, useToday } from "../api/hooks";
import { ActivityComposer } from "../components/ActivityComposer";
import { StageChip } from "../components/Chips";
import { ConfirmDelete, type DeleteTarget } from "../components/ConfirmDelete";
import { Panel } from "../components/Panel";
import { Details, RecordHeader, idParam } from "../components/RecordLayout";
import { Empty, LoadError, Loading } from "../components/States";
import { Timeline } from "../components/Timeline";
import { DealForm } from "../forms/DealForm";
import { fullDate, money, plural } from "../lib/format";
import { isOpen } from "../lib/stages";
import { NotFound } from "./NotFound";

export function DealPage() {
  const id = idParam(useParams().id);
  const navigate = useNavigate();
  const today = useToday();
  const [deleted, setDeleted] = useState(false);
  const deal = useDeal(id, id > 0 && !deleted);
  const timeline = useTimeline("deals", id, id > 0 && !deleted && deal.isSuccess);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  if (id === 0 || (deal.error instanceof ApiError && deal.error.status === 404)) return <NotFound what="deal" />;
  if (deal.isPending) return <Loading />;
  if (deal.isError) return <LoadError error={deal.error} />;
  const d = deal.data;
  const daysLate = d.close_date ? differenceInCalendarDays(parseISO(today), parseISO(d.close_date)) : 0;

  return (
    <>
      <RecordHeader
        back="/deals"
        backLabel="Deals"
        title={d.name}
        eyebrow={d.organization_name && <div className="muted">{d.organization_name}</div>}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting({ kind: "deals", id: d.id, name: d.name })}
      />
      <div className="grid record">
        <div className="span-5 col">
          <Panel title="Details" label="Deal details">
            <div className="deal-stats" data-testid="deal-stats">
              <div>
                <div className="label">Stage</div>
                <div style={{ marginTop: 4 }}>
                  <StageChip stage={d.stage} />
                </div>
              </div>
              <div>
                <div className="label">Probability</div>
                <div className="figure lg" data-testid="deal-probability">{d.probability}%</div>
              </div>
              <div>
                <div className="label">Expected revenue</div>
                <div className="figure lg" data-testid="deal-expected">{money(d.expected_revenue)}</div>
              </div>
            </div>
            {d.is_late && (
              <div className="banner-late" role="status" data-testid="late-banner">
                <TriangleAlert size={16} aria-hidden="true" />
                Late: still open {plural(daysLate, "day")} after its expected close date.
              </div>
            )}
            <Details
              items={[
                ["Value (USD)", <span className="mono">{money(d.value)}</span>],
                [
                  isOpen(d.stage) ? "Expected close" : "Closed on",
                  d.close_date ? (
                    <span className={`mono${d.is_late ? " late-text" : ""}`}>{fullDate(d.close_date)}</span>
                  ) : null,
                ],
              ]}
            />
          </Panel>
          <Panel title="Organization">
            {d.organization_id ? (
              <div className="list">
                <div className="list-row">
                  <div className="main">
                    <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
                  </div>
                </div>
              </div>
            ) : (
              <Empty>No organization yet. Edit the deal to add one.</Empty>
            )}
          </Panel>
          <Panel title="Main contact">
            {d.contact_id ? (
              <div className="list">
                <div className="list-row">
                  <div className="main">
                    <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>
                  </div>
                </div>
              </div>
            ) : (
              <Empty>No main contact yet. Edit the deal to add one.</Empty>
            )}
          </Panel>
        </div>
        <div className="span-7 col">
          <ActivityComposer target={{ deal_id: d.id }} />
          <Panel title="Timeline">
            {timeline.isPending ? (
              <Loading />
            ) : timeline.isError ? (
              <LoadError error={timeline.error} />
            ) : (
              <Timeline entries={timeline.data} viewing={{ kind: "deal", id: d.id }} today={today} />
            )}
          </Panel>
        </div>
      </div>
      {editing && <DealForm open deal={d} onClose={() => setEditing(false)} />}
      <ConfirmDelete
        target={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          setDeleted(true);
          navigate("/deals", { replace: true });
        }}
      />
    </>
  );
}
