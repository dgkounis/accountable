import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useMoveDeal } from "../api/hooks";
import type { Deal, Stage } from "../api/types";
import { useNewDeal } from "../components/NewDeal";
import { groupIntoColumns, serverIndex } from "../lib/pipeline";
import { STAGES } from "../lib/stages";
import { Column } from "./Column";
import { DealCard } from "./DealCard";

type Items = Record<Stage, number[]>;

const STAGE_KEYS = STAGES.map((s) => s.key);
const isColumn = (id: UniqueIdentifier) => typeof id === "string" && id.startsWith("column:");
const columnStage = (id: UniqueIdentifier) => String(id).slice("column:".length) as Stage;

function stageOf(id: UniqueIdentifier, items: Items): Stage | undefined {
  if (isColumn(id)) return columnStage(id);
  return STAGE_KEYS.find((s) => items[s].includes(id as number));
}

/**
 * The six columns with drag and drop by mouse and keyboard (R18, D8). While a card is dragged
 * its place is kept here; on drop, the move goes through `useMoveDeal`, which changes the
 * saved deals at once (so every total moves) and then saves.
 */
export function Board({ deals, today }: { deals: Deal[]; today: string }) {
  const navigate = useNavigate();
  const openNewDeal = useNewDeal();
  const move = useMoveDeal(today);

  const columns = useMemo(() => groupIntoColumns(deals, today), [deals, today]);
  const base = useMemo(
    () => Object.fromEntries(STAGE_KEYS.map((s) => [s, columns[s].map((d) => d.id)])) as Items,
    [columns],
  );
  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);

  const [dragItems, setDragItems] = useState<Items | null>(null);
  const dragRef = useRef<Items | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const items = dragItems ?? base;

  const setDrag = (next: Items | null) => {
    dragRef.current = next;
    setDragItems(next);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Space picks a card up and Enter opens it (DealCard), so only Space starts a drag.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter", "Tab"] },
    }),
  );

  // Find the column under the pointer, then the closest card in it (dnd-kit's
  // multiple-containers pattern), so the space below the last card still counts.
  // Keyboard moves have no pointer: they use closestCorners, as dnd-kit's keyboard sensor expects.
  const collisionDetection: CollisionDetection = (args) => {
    if (args.pointerCoordinates === null) return closestCorners(args);
    const pointerHits = pointerWithin(args);
    const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args);
    let overId = getFirstCollision(hits, "id");
    if (overId != null) {
      if (isColumn(overId)) {
        const ids = items[columnStage(overId)];
        if (ids.length > 0) {
          const cards = args.droppableContainers.filter((c) => ids.includes(c.id as number));
          overId = closestCenter({ ...args, droppableContainers: cards })[0]?.id ?? overId;
        }
      }
      lastOverId.current = overId;
      return [{ id: overId }];
    }
    return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(active.id as number);
    setDrag(base);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const current = dragRef.current;
    if (!over || !current) return;
    const from = stageOf(active.id, current);
    const to = stageOf(over.id, current);
    if (!from || !to || from === to) return;
    const toIds = [...current[to]];
    let index = toIds.length;
    if (!isColumn(over.id)) {
      const overIndex = toIds.indexOf(over.id as number);
      const translated = active.rect.current.translated;
      const below = translated !== null && translated.top > over.rect.top + over.rect.height / 2;
      if (overIndex >= 0) index = overIndex + (below ? 1 : 0);
    }
    toIds.splice(index, 0, active.id as number);
    setDrag({ ...current, [from]: current[from].filter((id) => id !== active.id), [to]: toIds });
  };

  const finish = () => {
    setActiveId(null);
    setDrag(null);
    lastOverId.current = null;
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = dragRef.current;
    finish();
    if (!over || !current) return;
    const id = active.id as number;
    const stage = stageOf(id, current);
    const deal = byId.get(id);
    if (!stage || !deal) return;
    let list = current[stage];
    if (!isColumn(over.id) && stageOf(over.id, current) === stage) {
      list = arrayMove(list, list.indexOf(id), list.indexOf(over.id as number));
    }
    const index = list.indexOf(id);
    if (stage === deal.stage && index === base[deal.stage].indexOf(id)) return;
    move.mutate({ id, stage, index: serverIndex(deals, id, stage, index, today) });
  };

  const active = activeId !== null ? byId.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={finish}
    >
      <div className="board" data-testid="board">
        {STAGE_KEYS.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            ids={items[stage]}
            byId={byId}
            totalsFrom={columns[stage]}
            today={today}
            onOpen={(d) => navigate(`/deals/${d.id}`)}
            onAddDeal={openNewDeal}
          />
        ))}
      </div>
      <DragOverlay>{active ? <DealCard deal={active} today={today} lifted /> : null}</DragOverlay>
    </DndContext>
  );
}
