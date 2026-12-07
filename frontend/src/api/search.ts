/** Search in the top bar (R29, D15). */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { SearchResults } from "./types";

/** Results for the text, keeping the last ones on screen until the new ones arrive. */
export function useSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ["search", q],
    queryFn: () => api<SearchResults>("GET", `/search?q=${encodeURIComponent(q)}`),
    enabled: q !== "",
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
