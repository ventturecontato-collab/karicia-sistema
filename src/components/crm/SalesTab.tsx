import { useState } from "react";
import { cn } from "@/lib/utils";
import SalesOverview from "./SalesOverview";
import SalesReport from "./SalesReport";

type SalesView = "overview" | "report";

const SalesTab = () => {
  const [view, setView] = useState<SalesView>("overview");
  const [refDate, setRefDate] = useState(new Date());

  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
        {([
          { key: "overview", label: "Visão geral" },
          { key: "report", label: "Relatório" },
        ] as { key: SalesView; label: string }[]).map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => setView(v.key)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              view === v.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === "overview" ? (
        <SalesOverview refDate={refDate} onChangeMonth={setRefDate} />
      ) : (
        <SalesReport refDate={refDate} onChangeMonth={setRefDate} />
      )}
    </div>
  );
};

export default SalesTab;
