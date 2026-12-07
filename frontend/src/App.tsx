import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { NewDealProvider } from "./components/NewDeal";
import { SignIn } from "./components/SignIn";
import { TopBar } from "./components/TopBar";
import { useSession } from "./lib/auth";
import { useTheme } from "./lib/theme";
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
  return (
    <div className="app">
      <TopBar />
      <main className="content">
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

/**
 * The sign-in screen while signed out, at the page's own URL, so after signing in that page
 * opens (R27). Signing out drops every record the page was holding.
 */
function SignInGate() {
  const { status } = useSession();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (status === "signed-out") queryClient.clear();
  }, [status, queryClient]);
  if (status === "loading") return null;
  if (status === "signed-out") return <SignIn />;
  return (
    <NewDealProvider>
      <Shell />
    </NewDealProvider>
  );
}

/** Toasts in Sonner's light or dark look. Only this re-renders when the mode changes. */
function ThemedToaster() {
  const theme = useTheme();
  return <Toaster theme={theme} position="bottom-right" toastOptions={{ duration: 3500 }} />;
}

export default function App({ client = queryClient }: { client?: QueryClient }) {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <SignInGate />
      </BrowserRouter>
      <ThemedToaster />
    </QueryClientProvider>
  );
}
