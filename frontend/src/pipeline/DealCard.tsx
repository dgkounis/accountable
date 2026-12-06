import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import type { CSSProperties, KeyboardEvent, MouseEvent, Ref } from "react";
import { Link } from "react-router";
import type { Deal } from "../api/types";
import { LateTag } from "../components/Chips";
import { money, moneyShort, shortDate } from "../lib/format";
import { isOpen, stageInfo } from "../lib/stages";

export interface DealCardProps {
  deal: Deal;
  today: string;
  /** Shown in the drag overlay, lifted with a shadow. */
  lifted?: boolean;
  /** The gap left where the card will land while it's dragged. */
  placeholder?: boolean;
  onOpen?: (deal: Deal) => void;
  innerRef?: Ref<HTMLDivElement>;
  style?: CSSProperties;
  /** dnd-kit's attributes and listeners, spread onto the card. */
  dragAttributes?: DraggableAttributes;
  dragListeners?: DraggableSyntheticListeners;
}

/**
 * A deal on the board (D8). Open deals show name, short value, organization and contact,
 * a probability bar and the close date; a late deal gets a Raspberry ring, date and tag.
 * Won and Lost cards are compact: name, full value and close date.
 */
export function DealCard({
  deal,
  today,
  lifted,
  placeholder,
  onOpen,
  innerRef,
  style,
  dragAttributes,
  dragListeners,
}: DealCardProps) {
  const open = isOpen(deal.stage);
  const stage = stageInfo(deal.stage);
  const late = open && deal.is_late;
  const classes = [
    "deal-card",
    open ? "" : "compact",
    late ? "late" : "",
    lifted ? "lifted" : "",
    placeholder ? "placeholder" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const onClick = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest("a")) return;
    onOpen?.(deal);
  };
  // Enter opens the deal, as a click does; Space picks the card up (the board's keyboard
  // sensor). While the card is being dragged, Enter drops it instead.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" && !placeholder) {
      onOpen?.(deal);
      return;
    }
    dragListeners?.onKeyDown?.(event);
  };
  const date = deal.close_date ? shortDate(deal.close_date, today) : null;
  const who = [deal.organization_name, deal.contact_name].filter(Boolean).join(" · ");

  return (
    <div
      ref={innerRef}
      className={classes}
      style={style}
      data-testid="deal-card"
      data-deal-id={deal.id}
      data-late={late ? "" : undefined}
      role="button"
      tabIndex={0}
      onClick={onClick}
      {...dragAttributes}
      {...dragListeners}
      onKeyDown={onKeyDown}
      aria-label={`${deal.name}, ${money(deal.value)}${late ? ", late" : ""}`}
    >
      {open ? (
        <>
          <div className="card-top">
            <Link to={`/deals/${deal.id}`} className="card-name" tabIndex={-1} draggable={false}>
              {deal.name}
            </Link>
            <span className="mono card-value">{moneyShort(deal.value)}</span>
          </div>
          {who && <div className="card-who">{who}</div>}
          <div className="card-foot">
            <span className="prob-bar" aria-hidden="true">
              <i style={{ width: `${deal.probability}%`, background: stage.color }} />
            </span>
            <span className="mono">{deal.probability}%</span>
            {date && <span className={`mono${late ? " late-text" : ""}`}>{date}</span>}
            {late && <LateTag />}
          </div>
        </>
      ) : (
        <>
          <Link to={`/deals/${deal.id}`} className="card-name" tabIndex={-1} draggable={false}>
            {deal.name}
          </Link>
          <div className="card-who">
            <span className="mono" style={{ color: "var(--ink)" }}>
              {money(deal.value)}
            </span>
            {date && (
              <>
                {" · "}
                <span className="mono">{date}</span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
