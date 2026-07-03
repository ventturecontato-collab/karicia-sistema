import type { ScheduleRow } from "@/hooks/useProfessionals";

const DAY_LABELS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

interface Props {
  schedules: ScheduleRow[];
}

const ScheduleGrid = ({ schedules }: Props) => {
  const orderedDays = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="space-y-2">
      {orderedDays.map(day => {
        const s = schedules.find(sc => sc.day_of_week === day);
        const isWorking = s?.is_working;
        return (
          <div key={day} className="flex items-center gap-3 rounded-lg border p-3">
            <span className={`h-2.5 w-2.5 rounded-full ${isWorking ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
            <span className="w-36 text-sm font-medium">{DAY_LABELS[day]}</span>
            {isWorking ? (
              <span className="text-sm text-muted-foreground">
                {s?.start_time?.slice(0, 5)} - {s?.end_time?.slice(0, 5)}
                {s?.break_start_time && s?.break_end_time && (
                  <span className="ml-2 text-xs">(Intervalo: {s.break_start_time.slice(0, 5)}-{s.break_end_time.slice(0, 5)})</span>
                )}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">Não atende</span>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default ScheduleGrid;
