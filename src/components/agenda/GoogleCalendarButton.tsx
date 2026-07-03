import { useState } from "react";
import { Cloud, CloudOff, RefreshCw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  useGoogleCalendarStatus,
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useSyncGoogleCalendar,
} from "@/hooks/useGoogleCalendar";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export function GoogleCalendarButton() {
  const [open, setOpen] = useState(false);
  const { data: status, isLoading } = useGoogleCalendarStatus();
  const connectMut = useConnectGoogleCalendar();
  const disconnectMut = useDisconnectGoogleCalendar();
  const syncMut = useSyncGoogleCalendar();

  const connected = status?.connected ?? false;

  if (isLoading) {
    return (
      <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled>
        <Cloud className="h-3.5 w-3.5 text-muted-foreground animate-pulse" />
        <span className="hidden sm:inline">Google Agenda</span>
      </Button>
    );
  }

  if (!connected) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 text-xs"
        onClick={() => connectMut.mutate()}
        disabled={connectMut.isPending}
      >
        <Cloud className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="hidden sm:inline">
          {connectMut.isPending ? "Conectando..." : "Conectar Google Agenda"}
        </span>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {/* Sync button — always visible */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => syncMut.mutate()}
            disabled={syncMut.isPending}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncMut.isPending ? "animate-spin" : ""}`} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Sincronizar Google Agenda</TooltipContent>
      </Tooltip>

      {/* Status + settings popover */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs border-green-200 bg-green-50 hover:bg-green-100 dark:border-green-800 dark:bg-green-950 dark:hover:bg-green-900">
            <Check className="h-3.5 w-3.5 text-green-600" />
            <span className="hidden sm:inline text-green-700 dark:text-green-400">Google Agenda</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-3" align="end">
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-medium">Google Calendar conectado</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {status?.google_email}
              </p>
              {status?.last_sync_at && (
                <p className="text-[10px] text-muted-foreground">
                  Sincronizado {formatDistanceToNow(new Date(status.last_sync_at), { addSuffix: true, locale: ptBR })}
                </p>
              )}
            </div>

            <Button
              variant="ghost"
              size="sm"
              className="w-full h-7 text-xs gap-1.5 justify-start text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
              onClick={() => {
                disconnectMut.mutate();
                setOpen(false);
              }}
              disabled={disconnectMut.isPending}
            >
              <CloudOff className="h-3 w-3" />
              Desconectar
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
