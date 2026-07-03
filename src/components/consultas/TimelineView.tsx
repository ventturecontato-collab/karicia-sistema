import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface TimelineEntry {
  id: string;
  event_type: string;
  description: string;
  created_at: string;
  created_by?: string | null;
}

interface TimelineViewProps {
  entries: TimelineEntry[];
}

const EVENT_ICONS: Record<string, string> = {
  agendada: "📅",
  confirmada: "✅",
  iniciada: "▶️",
  anamnese: "📋",
  prescricao: "💊",
  finalizada: "🏁",
  cancelada: "❌",
  assinatura: "✍️",
  pagamento: "💰",
  anexo: "📎",
};

const TimelineView = ({ entries }: TimelineViewProps) => {
  if (entries.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Nenhum evento registrado</p>;
  }

  return (
    <div className="space-y-0">
      {entries.map((entry, i) => (
        <div key={entry.id} className="flex gap-3">
          {/* Line */}
          <div className="flex flex-col items-center">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm">
              {EVENT_ICONS[entry.event_type] || "●"}
            </div>
            {i < entries.length - 1 && <div className="w-px flex-1 bg-border" />}
          </div>

          {/* Content */}
          <div className="pb-6">
            <p className="text-sm font-medium">{entry.description}</p>
            <p className="text-xs text-muted-foreground">
              {format(parseISO(entry.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default TimelineView;
