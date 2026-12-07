import type { UseQueryResult } from "@tanstack/react-query";
import { ChevronLeft, Pencil, Trash2 } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { Link } from "react-router";
import { ApiError } from "../api/client";
import type { TimelineEntry, UserRef } from "../api/types";
import { shortDate } from "../lib/format";
import { NotFound } from "../routes/NotFound";
import "../styles/authors.css";
import { Empty, LoadError, Loading } from "./States";
import { Timeline, type Viewing } from "./Timeline";

/** Back link, the record's name as the page title, and its Edit and Delete buttons (D9). */
export function RecordHeader({
  back,
  backLabel,
  title,
  eyebrow,
  onEdit,
  onDelete,
}: {
  back: string;
  backLabel: string;
  title: string;
  eyebrow?: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="page-head">
      <div style={{ minWidth: 0 }}>
        <Link to={back} className="back">
          <ChevronLeft size={14} aria-hidden="true" /> {backLabel}
        </Link>
        <h1>{title}</h1>
        {eyebrow}
      </div>
      <div className="actions">
        <button type="button" className="btn" onClick={onEdit}>
          <Pencil size={15} aria-hidden="true" /> Edit
        </button>
        <button
          type="button"
          className="btn"
          onClick={onDelete}
          style={{ color: "var(--raspberry-text)" }}
        >
          <Trash2 size={15} aria-hidden="true" /> Delete
        </button>
      </div>
    </div>
  );
}

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="details">
      {items.map(([label, value]) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd>{value ?? <span className="muted">Not set</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

interface Authored {
  created_by: UserRef;
  updated_by: UserRef;
  created_at: string;
  updated_at: string;
}

/**
 * Who added the record and who last changed it, at the bottom of its details panel (D9, R26).
 * The second line is left out while nobody has changed it since it was added.
 */
export function Authors({ record, today }: { record: Authored; today: string }) {
  const changed = Date.parse(record.updated_at) !== Date.parse(record.created_at);
  return (
    <div className="authors" data-testid="authors">
      <p>
        Added by {record.created_by.name} on {shortDate(record.created_at, today)}
      </p>
      {changed && (
        <p>
          Last changed by {record.updated_by.name} on {shortDate(record.updated_at, today)}
        </p>
      )}
    </div>
  );
}

export function idParam(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/** What a record page shows until its record is ready: not found, loading or the load error. */
export function recordFallback(
  id: number,
  record: UseQueryResult<unknown>,
  what: string,
): ReactElement | null {
  const notFound = record.error instanceof ApiError && record.error.status === 404;
  if (id === 0 || notFound) return <NotFound what={what} />;
  if (record.isPending) return <Loading />;
  if (record.isError) return <LoadError error={record.error} />;
  return null;
}

/** A record page's timeline, once it has loaded. */
export function RecordTimeline({
  timeline,
  viewing,
  today,
}: {
  timeline: UseQueryResult<TimelineEntry[]>;
  viewing: Viewing;
  today: string;
}) {
  if (timeline.isPending) return <Loading />;
  if (timeline.isError) return <LoadError error={timeline.error} />;
  return <Timeline entries={timeline.data} viewing={viewing} today={today} />;
}

/** The one record a panel links to, or why there isn't one. */
export function LinkedRecord({
  to,
  name,
  empty,
}: {
  to: string | null;
  name: ReactNode;
  empty: ReactNode;
}) {
  if (!to) return <Empty>{empty}</Empty>;
  return (
    <div className="list">
      <div className="list-row">
        <div className="main">
          <Link to={to}>{name}</Link>
        </div>
      </div>
    </div>
  );
}
