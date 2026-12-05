import { useDeals, useToday } from "../api/hooks";
import { PageHeader } from "../components/PageHeader";
import { StageRibbon } from "../components/StageRibbon";
import { LoadError, Loading } from "../components/States";
import { money } from "../lib/format";
import { pipelineTotals } from "../lib/pipeline";
import { Board } from "../pipeline/Board";

export function Pipeline() {
  const deals = useDeals();
  const today = useToday();
  if (deals.isPending)
    return (
      <>
        <PageHeader title="Pipeline" />
        <Loading />
      </>
    );
  if (deals.isError)
    return (
      <>
        <PageHeader title="Pipeline" />
        <LoadError error={deals.error} />
      </>
    );
  const { byStage, total } = pipelineTotals(deals.data);
  const values = Object.fromEntries(Object.entries(byStage).map(([stage, t]) => [stage, t.value]));

  return (
    <>
      <PageHeader title="Pipeline" />
      <section className="panel board-summary" aria-label="Open pipeline">
        <div>
          <div className="label">Open pipeline</div>
          <div className="figure lg" data-testid="board-open-value">
            {money(total.value)}
          </div>
        </div>
        <div>
          <div className="label">Expected revenue</div>
          <div className="figure lg" data-testid="board-expected">
            {money(total.expected)}
          </div>
        </div>
        <div className="ribbon-slot" style={{ minWidth: 0 }}>
          <StageRibbon values={values} height={44} />
        </div>
      </section>
      <Board deals={deals.data} today={today} />
    </>
  );
}
