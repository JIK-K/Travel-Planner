import { useState } from "react";
import { Shell } from "./components/Shell";
import { StoreProvider } from "./components/StoreProvider";
import { Toaster } from "./components/Toaster";
import { WhoAmI } from "./components/WhoAmI";
import type { TabId } from "./lib/types";
import { CalendarView } from "./views/CalendarView";
import { ExpensesView } from "./views/ExpensesView";
import { ItineraryView } from "./views/ItineraryView";
import { MembersView } from "./views/MembersView";
import { OverviewView } from "./views/OverviewView";
import { PlacesView } from "./views/PlacesView";

export default function App() {
  const [tab, setTab] = useState<TabId>("overview");

  const navigate = (next: TabId) => {
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <StoreProvider fallback={<Loading />}>
        <Shell tab={tab} onTab={navigate}>
          {tab === "overview" && <OverviewView onNavigate={navigate} />}
          {tab === "members" && <MembersView onNavigate={navigate} />}
          {tab === "calendar" && <CalendarView onNavigate={navigate} />}
          {tab === "places" && <PlacesView onNavigate={navigate} />}
          {tab === "itinerary" && <ItineraryView onNavigate={navigate} />}
          {tab === "expenses" && <ExpensesView onNavigate={navigate} />}
        </Shell>
        <WhoAmI onAddSelf={() => navigate("members")} />
      </StoreProvider>
      <Toaster />
    </>
  );
}

function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <span className="flex items-center justify-center w-[44px] h-[44px] rounded-[14px] bg-accent text-accent-ink text-[20px] font-black animate-pulse">
        N
      </span>
    </div>
  );
}
