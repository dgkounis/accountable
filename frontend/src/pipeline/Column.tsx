import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import { Link } from "react-router";
import type { Deal, Stage } from "../api/types";
import { money } from "../lib/format";
import { columnTotals } from "../lib/pipeline";
import { isOpen, stageInfo } from "../lib/stages";
import { DealCard } from "./DealCard";

export const columnId = (stage: Stage) => `column:${stage}`;

function SortableCard({
  deal,
  today,
  onOpen,
}: {
  deal: Deal;
  today: string;
  onOpen: (deal: Deal) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  });
  return (
    <DealCard
      deal={deal}
      today={today}
      placeholder={isDragging}
      onOpen={onOpen}
      innerRef={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      dragAttributes={attributes}
      dragListeners={listeners}
    />
  );
}

/**
 * One stage on the board: a white header with the stage's figures, then its cards. The whole
 * column is a drop target, so a card can land below the last card or in an empty column (D8).
 * `totalsFrom` are the deals the header adds up: the saved deals, changed at once by a move.
 */
export function Column({
  stage,
  ids,
  byId,
  totalsFrom,
  today,
  onOpen,
  onAddDeal,
}: {
  stage: Stage;
  ids: number[];
  byId: Map<number, Deal>;
  totalsFrom: Deal[];
  today: string;
  onOpen: (deal: Deal) => void;
  onAddDeal: (stage: Stage) => void;
}) {
  const info = stageInfo(stage);
  const open = isOpen(stage);
  const totals = columnTotals(totalsFrom);
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage) });

  return (
    <section
      ref={setNodeRef}
      className={`column${open ? "" : " closed"}${isOver ? " over" : ""}`}
      aria-label={`${info.label} column`}
      data-testid={`column-${stage}`}
    >
      <header className="column-head">
        <div className="column-title">
          <i className="dot" style={{ background: info.color }} aria-hidden="true" />
          <h2>{info.label}</h2>
          <span className="pill soft" data-testid="column-count">
            {totals.count}
          </span>
        </div>
        <div className="column-figures">
          <span className="mono" data-testid="column-value">
            {money(totals.value)}
          </span>
          {open ? (
            <span className="muted">
              Exp.{" "}
              <span className="mono" data-testid="column-expected">
                {money(totals.expected)}
              </span>
            </span>
          ) : (
            <span className="muted">Last 90 days</span>
          )}
        </div>
      </header>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="column-cards">
          {ids.map((id) => {
            const deal = byId.get(id);
            return deal ? (
              <SortableCard key={id} deal={deal} today={today} onOpen={onOpen} />
            ) : null;
          })}
        </div>
      </SortableContext>
      {open ? (
        <button type="button" className="add-deal" onClick={() => onAddDeal(stage)}>
          <Plus size={15} aria-hidden="true" /> Add deal
        </button>
      ) : (
        <Link to="/deals" className="older-link">
          Older deals in the Deals table
        </Link>
      )}
    </section>
  );
}
