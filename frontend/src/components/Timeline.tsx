import { CalendarClock } from "lucide-react";
import { Fragment, useState } from "react";
import { Link } from "react-router";
import type { TimelineEntry } from "../api/types";
import { ActivityForm } from "../forms/ActivityForm";
import { clockTime, dayHeading, dueLabel, isOverdue } from "../lib/format";
import { ActivityIcon } from "./ActivityIcon";
import { ConfirmEntryDelete } from "./ConfirmEntryDelete";
import { DoneCheckbox } from "./DoneCheckbox";
import { RowActions } from "./RowActions";
import { StageChangeDialog } from "./StageChangeDialog";

export interface Viewing {
  kind: "contact" | "deal" | "organization";
  id: number;
}

/** The records an entry belongs to that aren't the one being viewed (R12). */
export function otherRecords(entry: TimelineEntry, viewing: Viewing) {
  const links: { to: string; name: string }[] = [];
  if (entry.deal && !(viewing.kind === "deal" && viewing.id === entry.deal.id)) {
    links.push({ to: `/deals/${entry.deal.id}`, name: entry.deal.name });
  }
  if (entry.contact && !(viewing.kind === "contact" && viewing.id === entry.contact.id)) {
    links.push({ to: `/contacts/${entry.contact.id}`, name: entry.contact.name });
  }
  return links;
}

/** Group entries, newest first, under day headings. */
export function groupByDay(entries: TimelineEntry[], now: Date = new Date()) {
  const sorted = [...entries].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const groups: { heading: string; entries: TimelineEntry[] }[] = [];
  for (const entry of sorted) {
    const heading = dayHeading(entry.at, now);
    const last = groups[groups.length - 1];
    if (last && last.heading === heading) last.entries.push(entry);
    else groups.push({ heading, entries: [entry] });
  }
  return groups;
}

/** A record's timeline: icons on a line, day headings, follow-ups with Done, and Edit and Delete (D9). */
export function Timeline({
  entries,
  viewing,
  today,
  now,
}: {
  entries: TimelineEntry[];
  viewing: Viewing;
  today: string;
  now?: Date;
}) {
  const [editing, setEditing] = useState<TimelineEntry | null>(null);
  const [deleting, setDeleting] = useState<TimelineEntry | null>(null);

  if (entries.length === 0) {
    return (
      <div className="empty">
        <p>
          {viewing.kind === "organization"
            ? "No activity yet. Log activities on this organization's contacts and deals."
            : "Nothing logged yet. Log a note, call or email above."}
        </p>
      </div>
    );
  }

  return (
    <div className="timeline" data-testid="timeline">
      {groupByDay(entries, now).map((group) => (
        <Fragment key={group.heading}>
          <div className="day-head">{group.heading}</div>
          {group.entries.map((entry) => {
            const isStage = entry.kind === "stage_change";
            const followUp = !isStage && entry.follow_up_date ? entry.follow_up_date : null;
            const overdue = followUp !== null && !entry.done && isOverdue(followUp, today);
            return (
              <article
                className="entry"
                key={`${entry.kind}-${entry.id}`}
                data-testid="timeline-entry"
                data-kind={entry.kind}
              >
                <div className={`entry-icon${isStage ? " stage" : ""}`}>
                  <ActivityIcon type={isStage ? "stage_change" : (entry.type ?? "note")} />
                </div>
                <div className="entry-body">
                  <div className="entry-text">{entry.description}</div>
                  <div className="entry-meta">
                    <span>
                      <span className="mono">{clockTime(entry.at)}</span> · {entry.by.name}
                    </span>
                    {otherRecords(entry, viewing).map((link) => (
                      <Link key={link.to} to={link.to}>
                        {link.name}
                      </Link>
                    ))}
                    {followUp && (
                      <span
                        className={`due${overdue ? " overdue" : ""}${entry.done ? " done" : ""}`}
                      >
                        <CalendarClock size={12} aria-hidden="true" />
                        {dueLabel(followUp, today)}
                      </span>
                    )}
                    {followUp && (
                      <label className="entry-done" htmlFor={`done-${entry.id}`}>
                        <DoneCheckbox
                          id={`done-${entry.id}`}
                          activityId={entry.id}
                          done={entry.done ?? false}
                          label={entry.description}
                        />
                        Done
                      </label>
                    )}
                  </div>
                </div>
                <RowActions
                  label={entry.description}
                  onEdit={() => setEditing(entry)}
                  onDelete={() => setDeleting(entry)}
                />
              </article>
            );
          })}
        </Fragment>
      ))}
      {editing &&
        (editing.kind === "stage_change" ? (
          <StageChangeDialog entry={editing} onClose={() => setEditing(null)} />
        ) : (
          <ActivityForm entry={editing} onClose={() => setEditing(null)} />
        ))}
      <ConfirmEntryDelete entry={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}
