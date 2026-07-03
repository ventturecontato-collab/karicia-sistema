import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CalendarDays, MoreHorizontal, User, DollarSign, Stethoscope, Settings, Power } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ProfessionalRow } from "@/hooks/useProfessionals";

interface Props {
  professional: ProfessionalRow;
  stats?: { consultations: number; revenue: number };
  schedules?: { day_of_week: number; is_working: boolean; start_time: string | null; end_time: string | null }[];
  registration?: { council: string; registration_number: string; state: string } | null;
  onEdit?: () => void;
  onDeactivate?: () => void;
}

const DAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const ProfessionalCard = ({ professional, stats, schedules, registration, onEdit, onDeactivate }: Props) => {
  const navigate = useNavigate();
  const displayName = professional.full_name || professional.name;
  const initials = displayName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();

  const workDays = (schedules || []).filter(s => s.is_working).map(s => DAY_LABELS[s.day_of_week]);
  const firstSchedule = (schedules || []).find(s => s.is_working);
  const timeRange = firstSchedule?.start_time && firstSchedule?.end_time
    ? `${firstSchedule.start_time.slice(0, 5)}-${firstSchedule.end_time.slice(0, 5)}`
    : "";

  const regLabel = registration
    ? `${registration.council} ${registration.registration_number}-${registration.state}`
    : null;

  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex gap-4">
          <div className="relative">
            <Avatar className="h-16 w-16">
              <AvatarImage src={professional.photo_url || undefined} />
              <AvatarFallback className="text-lg font-semibold" style={{ backgroundColor: professional.color_hex || undefined }}>
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card ${professional.is_active ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-foreground truncate">{displayName}</h3>
                {regLabel && <p className="truncate text-xs text-muted-foreground">{regLabel}</p>}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={onEdit}><Settings className="mr-2 h-4 w-4" />Editar dados</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate(`/agenda`)}><CalendarDays className="mr-2 h-4 w-4" />Ver agenda</DropdownMenuItem>
                  <DropdownMenuItem onClick={onDeactivate}><Power className="mr-2 h-4 w-4" />{professional.is_active ? "Desativar" : "Reativar"}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {professional.specialty && (
              <div className="mt-1 flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
                <Stethoscope className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{professional.specialty}</span>
              </div>
            )}

            {workDays.length > 0 && (
              <div className="mt-1 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                <CalendarDays className="h-3 w-3 shrink-0" />
                <span className="truncate">{workDays.join(", ")}{timeRange ? ` | ${timeRange}` : ""}</span>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <div className="flex items-center gap-1">
                <Stethoscope className="h-3 w-3 shrink-0 text-primary" />
                <span className="font-medium">{stats?.consultations ?? 0}</span>
                <span className="text-muted-foreground">consultas</span>
              </div>
              <div className="flex items-center gap-1">
                <DollarSign className="h-3 w-3 shrink-0 text-emerald-500" />
                <span className="font-medium">
                  {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(stats?.revenue ?? 0)}
                </span>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => navigate(`/profissionais/${professional.id}`)}>
                <User className="mr-1 h-3 w-3" />Ver Perfil
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => navigate(`/agenda`)}>
                <CalendarDays className="mr-1 h-3 w-3" />Agenda
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ProfessionalCard;
