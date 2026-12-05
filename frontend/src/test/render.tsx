import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { useEffect, type ReactElement } from "react";
import { MemoryRouter, useLocation } from "react-router";

export let lastLocation = "";

function LocationSpy() {
  const location = useLocation();
  useEffect(() => {
    lastLocation = location.pathname + location.search;
  }, [location]);
  return null;
}

/** Render with a query client (optionally pre-filled) and a router at `url`. */
export function renderWithProviders(
  ui: ReactElement,
  { url = "/", data = {} as Record<string, unknown> } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  for (const [key, value] of Object.entries(data)) client.setQueryData(JSON.parse(key), value);
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>
          {ui}
          <LocationSpy />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}
