import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useDashboard } from "../api/hooks";
import type { Dashboard as DashboardData, TimelineEntry } from "../api/types";
import { DealsWonBars } from "../charts/DealsWonBars";
import { Funnel } from "../charts/Funnel";
import { monthRange } from "../charts/months";
import { RevenueLine } from "../charts/RevenueLine";
import { ActivityIcon } from "../components/ActivityIcon";
import { StageDot } from "../components/Chips";
import { DoneCheckbox } from "../components/DoneCheckbox";
import { Panel } from "../components/Panel";
import { StageRibbon } from "../components/StageRibbon";
import { Empty, LoadError, Loading } from "../components/States";
import { countInWords, dueLabel, longToday, money, percent, plural, timeAgo } from "../lib/format";
import { stageInfo } from "../lib/stages";

type FollowUp = DashboardData["follow_ups"]["overdue"][number];

const SHOWN_PER_GROUP = 4;

/** "Twenty open deals, four of them running late." The second half goes when none are late (D7). */
export function summaryLine(open: number, late: number): string {
  const deals = `${countInWords(open)} open ${open === 1 ? "deal" : "deals"}`;
  if (late === 0) return `${deals}.`;
  if (late === open)
    return open === 1 ? `${deals}, and it's running late.` : `${deals}, all of them running late.`;
  return `${deals}, ${countInWords(late).toLowerCase()} of them running late.`;
}

interface Change {
  text: string;
  rest: string;
  down: boolean;
}

const VS = "on the previous 12 months";

/** How a 12-month figure compares with the 12 months before. */
export function revenueChange(now: number, before: number): Change {
  if (before === 0) return { text: "", rest: "Nothing won in the previous 12 months", down: false };
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return { text: "", rest: "The same as the previous 12 months", down: false };
  return { text: `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`, rest: VS, down: pct < 0 };
}

export function countChange(now: number, before: number): Change {
  const diff = now - before;
  if (diff === 0) return { text: "", rest: "The same as the previous 12 months", down: false };
  return { text: `${diff > 0 ? "+" : "−"}${Math.abs(diff)}`, rest: VS, down: diff < 0 };
}

export function winRateChange(now: number | null, before: number | null): Change {
  if (now === null) return { text: "", rest: "No deals closed in the last 12 months", down: false };
  if (before === null)
    return { text: "", rest: "No deals closed in the previous 12 months", down: false };
  const pts = Math.round(now - before);
  if (pts === 0) return { text: "", rest: "The same as the previous 12 months", down: false };
  return { text: `${pts > 0 ? "+" : "−"}${Math.abs(pts)} pts`, rest: VS, down: pts < 0 };
}

function Kpi({
  label,
  figure,
  change,
  testId,
}: {
  label: string;
  figure: string;
  change: Change;
  testId: string;
}) {
  return (
    <div className="kpi">
      <div className="label">{label}</div>
      <div className="figure xl" data-testid={testId}>
        {figure}
      </div>
      <div className={`change${change.down ? " down" : ""}`}>
        {change.text && <>{change.text} </>}
        <span>{change.rest}</span>
      </div>
    </div>
  );
}

function FollowUpRow({
  item,
  today,
  overdue,
}: {
  item: FollowUp;
  today: string;
  overdue: boolean;
}) {
  const link = item.deal
    ? { to: `/deals/${item.deal.id}`, name: item.deal.name }
    : item.contact
      ? { to: `/contacts/${item.contact.id}`, name: item.contact.name }
      : null;
  return (
    <li className={`follow-up${overdue ? " overdue" : ""}`} data-testid="follow-up">
      <DoneCheckbox activityId={item.id} done={false} label={item.description} />
      <div className="follow-up-body">
        <div className="follow-up-text">{item.description}</div>
        {link && (
          <div className="follow-up-link">
            <ActivityIcon type={item.type} size={13} />
            <Link to={link.to}>{link.name}</Link>
          </div>
        )}
      </div>
      <span className={`follow-up-due${overdue ? " late-text" : ""}`}>
        {dueLabel(item.follow_up_date, today)}
      </span>
    </li>
  );
}

function FollowUpGroup({
  title,
  items,
  today,
  overdue,
  limit,
}: {
  title: string;
  items: FollowUp[];
  today: string;
  overdue: boolean;
  limit?: number;
}) {
  if (items.length === 0) return null;
  return (
    <div className="follow-up-group" data-testid={overdue ? "overdue" : "coming-up"}>
      <div className="group-head">
        <span className="eyebrow">{title}</span>
        <span className={`pill ${overdue ? "alert" : "soft"}`} data-testid="group-count">
          {items.length}
        </span>
      </div>
      <ul>
        {(limit ? items.slice(0, limit) : items).map((item) => (
          <FollowUpRow key={item.id} item={item} today={today} overdue={overdue} />
        ))}
      </ul>
    </div>
  );
}

/** Overdue and coming-up follow-ups, 4 of each, with "View all" for the full list (D7, R10). */
export function FollowUps({ data }: { data: DashboardData }) {
  const [open, setOpen] = useState(false);
  const { overdue, coming_up } = data.follow_ups;
  const total = overdue.length + coming_up.length;
  return (
    <Panel title="Follow-ups" subtitle="Overdue and due in the next 7 days" className="follow-ups">
      {total === 0 ? (
        <Empty>Nothing due this week.</Empty>
      ) : (
        <>
          <FollowUpGroup
            title="Overdue"
            items={overdue}
            today={data.today}
            overdue
            limit={SHOWN_PER_GROUP}
          />
          <FollowUpGroup
            title="Coming up"
            items={coming_up}
            today={data.today}
            overdue={false}
            limit={SHOWN_PER_GROUP}
          />
          <button type="button" className="view-all" onClick={() => setOpen(true)}>
            View all {plural(total, "follow-up")}
          </button>
        </>
      )}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="dialog follow-ups" aria-describedby={undefined}>
            <Dialog.Title className="dialog-title">All follow-ups</Dialog.Title>
            <Dialog.Close className="btn icon dialog-close" aria-label="Close">
              <X size={16} aria-hidden="true" />
            </Dialog.Close>
            <FollowUpGroup title="Overdue" items={overdue} today={data.today} overdue />
            <FollowUpGroup title="Coming up" items={coming_up} today={data.today} overdue={false} />
            {total === 0 && <Empty>Nothing due this week.</Empty>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Panel>
  );
}

function RecentEntry({ entry }: { entry: TimelineEntry }) {
  const isStage = entry.kind === "stage_change";
  const link = entry.deal
    ? { to: `/deals/${entry.deal.id}`, name: entry.deal.name }
    : entry.contact
      ? { to: `/contacts/${entry.contact.id}`, name: entry.contact.name }
      : null;
  return (
    <li className="recent" data-testid="recent-entry">
      <div className={`entry-icon${isStage ? " stage" : ""}`}>
        <ActivityIcon type={isStage ? "stage_change" : (entry.type ?? "note")} />
      </div>
      <div className="entry-body">
        <div className="entry-text">{entry.description}</div>
        <div className="recent-meta">
          {link && <Link to={link.to}>{link.name}</Link>}
          {link && " · "}
          <span>{entry.by.name}</span>
          {" · "}
          <span>{timeAgo(entry.at)}</span>
        </div>
      </div>
    </li>
  );
}

export function Dashboard() {
  const dashboard = useDashboard();
  if (dashboard.isPending) return <Loading />;
  if (dashboard.isError) return <LoadError error={dashboard.error} />;
  const d = dashboard.data;
  const ribbon = Object.fromEntries(d.pipeline.map((p) => [p.stage, p.value]));
  const years = monthRange(d.months);

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">{longToday(d.today)}</div>
          <h1>Sales overview</h1>
          <p className="tagline" data-testid="summary-line">
            {summaryLine(d.open_deal_count, d.late_deal_count)}
          </p>
        </div>
      </div>

      <div className="grid dashboard">
        <div className="span-8 col dash-main">
          <Panel label="Revenue won">
            <div className="kpis">
              <Kpi
                label="Revenue won, last 12 months"
                figure={money(d.revenue_won)}
                change={revenueChange(d.revenue_won, d.revenue_won_previous)}
                testId="kpi-revenue"
              />
              <Kpi
                label="Deals won"
                figure={String(d.deals_won)}
                change={countChange(d.deals_won, d.deals_won_previous)}
                testId="kpi-deals-won"
              />
              <Kpi
                label="Win rate"
                figure={d.win_rate === null ? "None" : percent(d.win_rate)}
                change={winRateChange(d.win_rate, d.win_rate_previous)}
                testId="kpi-win-rate"
              />
            </div>
            <div className="label" style={{ margin: "22px 0 8px" }}>
              Revenue won by month, {years}
            </div>
            <RevenueLine months={d.months} />
          </Panel>

          <Panel
            title="Open pipeline"
            subtitle={`${plural(d.open_deal_count, "open deal")} by stage`}
            right={
              <div className="pipeline-figures">
                <div>
                  <div className="label">Total value</div>
                  <div className="figure lg" data-testid="open-value">
                    {money(d.open_value)}
                  </div>
                </div>
                <div>
                  <div className="label">Expected revenue</div>
                  <div className="figure lg" data-testid="expected-revenue">
                    {money(d.expected_revenue)}
                  </div>
                </div>
              </div>
            }
          >
            {d.open_deal_count === 0 ? (
              <Empty>No open deals. Add a deal to start your pipeline.</Empty>
            ) : (
              <>
                <StageRibbon values={ribbon} />
                <div className="table-scroll">
                  <table className="stage-table">
                    <thead>
                      <tr>
                        <th>Stage</th>
                        <th className="num">Deals</th>
                        <th className="num">Usual probability</th>
                        <th className="num">Value</th>
                        <th className="num">Expected revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.pipeline.map((p) => (
                        <tr key={p.stage} data-stage={p.stage}>
                          <td>
                            <span className="stage-name">
                              <StageDot stage={p.stage} /> {stageInfo(p.stage).label}
                            </span>
                          </td>
                          <td className="num mono">{p.count}</td>
                          <td className="num mono">{p.usual_probability}%</td>
                          <td className="num mono">{money(p.value)}</td>
                          <td className="num mono">{money(p.expected_revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Panel>
        </div>

        <div className="span-4 col dash-follow-ups">
          <FollowUps data={d} />
        </div>

        <Panel
          title="Sales funnel"
          subtitle="Value that reached each stage, and the share carried on"
          className="span-5 dash-funnel"
        >
          {d.funnel.every((step) => step.count === 0) ? (
            <Empty>No deals yet. The funnel fills in as deals move through the stages.</Empty>
          ) : (
            <Funnel steps={d.funnel} />
          )}
        </Panel>
        <Panel title="Deals won" subtitle={`By month, ${years}`} className="span-3 dash-won">
          <DealsWonBars months={d.months} />
        </Panel>
        <Panel title="Recent activity" className="span-4 dash-recent">
          {d.recent.length === 0 ? (
            <Empty>Nothing logged yet. Activities and stage changes will show here.</Empty>
          ) : (
            <ul className="recent-list">
              {d.recent.map((entry) => (
                <RecentEntry key={`${entry.kind}-${entry.id}`} entry={entry} />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
