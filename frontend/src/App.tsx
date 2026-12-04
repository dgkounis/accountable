import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import { Toaster } from "sonner";
import { NewDealProvider } from "./components/NewDeal";
import { TopBar } from "./components/TopBar";
import { ContactPage } from "./routes/ContactPage";
import { Contacts } from "./routes/Contacts";
import { Dashboard } from "./routes/Dashboard";
import { DealPage } from "./routes/DealPage";
import { Deals } from "./routes/Deals";
import { NotFound } from "./routes/NotFound";
import { OrganizationPage } from "./routes/OrganizationPage";
import { Organizations } from "./routes/Organizations";
import { Pipeline } from "./routes/Pipeline";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false, staleTime: 5_000 },
      mutations: { retry: false },
    },
  });
}

const queryClient = createQueryClient();

function Shell() {
  const wide = useLocation().pathname === "/pipeline";
  return (
    <div className="app">
      <TopBar wide={wide} />
      <main className={`content${wide ? " wide" : ""}`}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<DealPage />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactPage />} />
          <Route path="/organizations" element={<Organizations />} />
          <Route path="/organizations/:id" element={<OrganizationPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <NewDealProvider>
          <Shell />
        </NewDealProvider>
      </BrowserRouter>
      <Toaster position="bottom-right" toastOptions={{ duration: 3500 }} />
    </QueryClientProvider>
  );
}
