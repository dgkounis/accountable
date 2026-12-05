import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { Stage } from "../api/types";
import { DealForm } from "../forms/DealForm";

type OpenNewDeal = (stage?: Stage) => void;

const NewDealContext = createContext<OpenNewDeal>(() => {});

/** "New deal" works from any page: the top bar, the Deals table and each pipeline column. */
export function NewDealProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; stage?: Stage; key: number }>({
    open: false,
    key: 0,
  });
  const open = useCallback<OpenNewDeal>(
    (stage) => setState((s) => ({ open: true, stage, key: s.key + 1 })),
    [],
  );
  return (
    <NewDealContext.Provider value={open}>
      {children}
      {state.open && (
        <DealForm
          key={state.key}
          open={state.open}
          initialStage={state.stage}
          onClose={() => setState((s) => ({ ...s, open: false }))}
        />
      )}
    </NewDealContext.Provider>
  );
}

export function useNewDeal(): OpenNewDeal {
  return useContext(NewDealContext);
}
