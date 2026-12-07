/** TanStack Query hooks for every endpoint. After any change, everything shown is loaded again. */
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { localToday } from "../lib/format";
import { applyMove } from "../lib/pipeline";
import { api } from "./client";
import type {
  ActivityCreate,
  ActivityUpdate,
  Activity,
  Contact,
  ContactCreate,
  ContactDeleteImpact,
  ContactDetail,
  Dashboard,
  Deal,
  DealCreate,
  DealDeleteImpact,
  DealDetail,
  DealUpdate,
  Me,
  Meta,
  Organization,
  OrganizationCreate,
  OrganizationDeleteImpact,
  OrganizationDetail,
  Stage,
  StageChangeUpdate,
  TimelineEntry,
} from "./types";

export type RecordKind = "organizations" | "contacts" | "deals";

export const keys = {
  me: ["me"] as const,
  meta: ["meta"] as const,
  dashboard: ["dashboard"] as const,
  list: (kind: RecordKind) => [kind] as const,
  record: (kind: RecordKind, id: number) => [kind, id] as const,
  timeline: (kind: RecordKind, id: number) => [kind, id, "timeline"] as const,
  deleteImpact: (kind: RecordKind, id: number) => [kind, id, "delete-impact"] as const,
};

/** Load everything shown again after a change, so every figure stays in step with the database. */
export function refreshAll(qc: QueryClient) {
  return qc.invalidateQueries();
}

// Reading

/** The signed-in user, for the user menu (D14). */
export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>("GET", "/me"), staleTime: 60_000 });
}

export function useMeta() {
  return useQuery({
    queryKey: keys.meta,
    queryFn: () => api<Meta>("GET", "/meta"),
    staleTime: 60_000,
  });
}

/** The backend's today, so late and due labels match the backend's groups (risk 2). */
export function useToday(): string {
  return useMeta().data?.today ?? localToday();
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>("GET", "/dashboard") });
}

export function useOrganizations() {
  return useQuery({
    queryKey: keys.list("organizations"),
    queryFn: () => api<Organization[]>("GET", "/organizations"),
  });
}

export function useOrganization(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.record("organizations", id),
    queryFn: () => api<OrganizationDetail>("GET", `/organizations/${id}`),
    enabled,
  });
}

export function useContacts() {
  return useQuery({
    queryKey: keys.list("contacts"),
    queryFn: () => api<Contact[]>("GET", "/contacts"),
  });
}

export function useContact(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.record("contacts", id),
    queryFn: () => api<ContactDetail>("GET", `/contacts/${id}`),
    enabled,
  });
}

export function useDeals() {
  return useQuery({ queryKey: keys.list("deals"), queryFn: () => api<Deal[]>("GET", "/deals") });
}

export function useDeal(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.record("deals", id),
    queryFn: () => api<DealDetail>("GET", `/deals/${id}`),
    enabled,
  });
}

export function useTimeline(kind: RecordKind, id: number, enabled = true) {
  return useQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: () => api<TimelineEntry[]>("GET", `/${kind}/${id}/timeline`),
    enabled,
  });
}

type Impact = OrganizationDeleteImpact | ContactDeleteImpact | DealDeleteImpact;

export function useDeleteImpact<T extends Impact>(kind: RecordKind, id: number | null) {
  return useQuery({
    queryKey: keys.deleteImpact(kind, id ?? 0),
    queryFn: () => api<T>("GET", `/${kind}/${id}/delete-impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

// Changing

function useSave<TBody, TResult>(kind: RecordKind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: TBody }) =>
      id === undefined
        ? api<TResult>("POST", `/${kind}`, body)
        : api<TResult>("PATCH", `/${kind}/${id}`, body),
    onSuccess: () => refreshAll(qc),
  });
}

export const useSaveOrganization = () => useSave<OrganizationCreate, Organization>("organizations");
export const useSaveContact = () => useSave<ContactCreate, Contact>("contacts");
export const useSaveDeal = () => useSave<DealCreate | DealUpdate, Deal>("deals");

/**
 * Delete a record. Its own queries are dropped rather than loaded again (which would ask
 * for a record that no longer exists); everything else is refreshed.
 */
export function useDeleteRecord(kind: RecordKind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>("DELETE", `/${kind}/${id}`),
    onSettled: (_data, error, id) => {
      if (error) return;
      qc.removeQueries({ queryKey: keys.record(kind, id) });
      return qc.invalidateQueries({
        predicate: (q) => !(q.queryKey[0] === kind && q.queryKey[1] === id),
      });
    },
  });
}

const MOVE_KEY = ["move-deal"] as const;

/**
 * Move a deal on the pipeline board (R18). The board changes first, then the move is saved;
 * if saving fails, the deals from before the move are put back and a toast says so (D8).
 * `index` is the place in the full column the server keeps (see `serverIndex`).
 */
export function useMoveDeal(today: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: ({ id, stage, index }: { id: number; stage: Stage; index: number }) =>
      api<Deal>("POST", `/deals/${id}/move`, { stage, index }),
    onMutate: async ({ id, stage, index }) => {
      await qc.cancelQueries({ queryKey: keys.list("deals") });
      const previous = qc.getQueryData<Deal[]>(keys.list("deals"));
      if (previous)
        qc.setQueryData(keys.list("deals"), applyMove(previous, id, stage, index, today));
      return { previous };
    },
    onError: (_error, _move, context) => {
      if (context?.previous) qc.setQueryData(keys.list("deals"), context.previous);
      toast.error("Couldn't move the deal. Try again.");
    },
    onSettled: () => {
      // Wait for the last of several quick moves before loading fresh data, so an earlier
      // reply can't undo a later move on screen.
      if (qc.isMutating({ mutationKey: MOVE_KEY }) === 1) return refreshAll(qc);
    },
  });
}

export function useSaveActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ActivityCreate | ActivityUpdate }) =>
      id === undefined
        ? api<Activity>("POST", "/activities", body)
        : api<Activity>("PATCH", `/activities/${id}`, body),
    onSuccess: () => refreshAll(qc),
  });
}

export function useDeleteActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>("DELETE", `/activities/${id}`),
    onSuccess: () => refreshAll(qc),
  });
}

export function useSaveStageChange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: StageChangeUpdate }) =>
      api<unknown>("PATCH", `/stage-changes/${id}`, body),
    onSuccess: () => refreshAll(qc),
  });
}

export function useDeleteStageChange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>("DELETE", `/stage-changes/${id}`),
    onSuccess: () => refreshAll(qc),
  });
}
