import { ChevronLeft, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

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
        <button type="button" className="btn" onClick={onDelete} style={{ color: "var(--raspberry-text)" }}>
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

export function idParam(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 0;
}
