import { useEffect, useMemo, useState } from "react";
import { Bell, MessageCircle, Mail, MessageSquareText } from "lucide-react";
import { format } from "date-fns";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatPhone } from "@/utils/formatters";
import { NOTIFICATION_TYPE_LABELS } from "@/hooks/useNotifications";
import { useClinicNotifications, type ClinicNotification } from "@/hooks/useClinicNotifications";
import type { DataTableColumn, StatusTone } from "@/components/shared/types";

const STATUS_META: Record<string, { tone: StatusTone; label: string }> = {
  sent: { tone: "success", label: "Entregue" },
  scheduled: { tone: "info", label: "Agendada" },
  failed: { tone: "danger", label: "Falhou" },
  cancelled: { tone: "neutral", label: "Cancelada" },
};

const CHANNEL_META: Record<string, { label: string; icon: typeof MessageCircle }> = {
  whatsapp: { label: "WhatsApp", icon: MessageCircle },
  email: { label: "E-mail", icon: Mail },
  sms: { label: "SMS", icon: MessageSquareText },
};

const PAGE_SIZE = 25;

const ComunicacaoNotificacoes = () => {
  const { data: rows = [], isLoading } = useClinicNotifications();
  const [sub, setSub] = useState<"enviadas" | "agendadas">("enviadas");
  const [channel, setChannel] = useState("todos");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    let r = rows;
    // Enviadas = já saiu (sent/failed); Agendadas = ainda pendente/cancelada.
    r = sub === "enviadas"
      ? r.filter((n) => n.status === "sent" || n.status === "failed")
      : r.filter((n) => n.status === "scheduled" || n.status === "cancelled");
    if (channel !== "todos") r = r.filter((n) => n.channel === channel);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(
        (n) =>
          (n.recipient_name || "").toLowerCase().includes(s) ||
          (n.recipient_phone || "").includes(s),
      );
    }
    return r;
  }, [rows, sub, channel, search]);

  // Reseta a página ao trocar de sub-aba/filtro.
  useEffect(() => setPage(0), [sub, channel, search]);

  const totalCount = filtered.length;
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const columns: DataTableColumn<ClinicNotification>[] = [
    {
      key: "destinatario",
      header: "Destinatário",
      render: (n) => (
        <div className="min-w-0">
          <span className="block truncate font-medium text-foreground">
            {n.recipient_name ?? "—"}
          </span>
          {n.recipient_phone && (
            <span className="block truncate text-xs tabular-nums text-muted-foreground">
              {formatPhone(n.recipient_phone)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "canal",
      header: "Canal",
      render: (n) => {
        const meta = CHANNEL_META[n.channel] ?? { label: n.channel, icon: MessageCircle };
        const Icon = meta.icon;
        return (
          <span className="inline-flex items-center gap-1.5 text-sm">
            <Icon className="h-3.5 w-3.5 text-muted-foreground" />
            {meta.label}
          </span>
        );
      },
    },
    {
      key: "tipo",
      header: "Tipo",
      render: (n) => (
        <span className="text-sm">{NOTIFICATION_TYPE_LABELS[n.type] ?? n.type}</span>
      ),
    },
    {
      key: "data",
      header: "Data",
      render: (n) => {
        const d = sub === "enviadas" ? n.sent_at ?? n.scheduled_for : n.scheduled_for;
        return <span className="text-sm tabular-nums">{format(new Date(d), "dd/MM/yyyy HH:mm")}</span>;
      },
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (n) => {
        const meta = STATUS_META[n.status] ?? { tone: "neutral" as StatusTone, label: n.status };
        return <StatusBadge tone={meta.tone} label={meta.label} />;
      },
    },
  ];

  return (
    <Tabs value={sub} onValueChange={(v) => setSub(v as typeof sub)} className="space-y-4">
      <TabsList>
        <TabsTrigger value="enviadas">Enviadas</TabsTrigger>
        <TabsTrigger value="agendadas">Agendadas</TabsTrigger>
      </TabsList>

      <TabsContent value={sub} className="mt-0 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Select value={channel} onValueChange={setChannel}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Canal" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os canais</SelectItem>
              <SelectItem value="whatsapp">WhatsApp</SelectItem>
              <SelectItem value="email">E-mail</SelectItem>
              <SelectItem value="sms">SMS</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <DataTable
          data={pageRows}
          columns={columns}
          getRowId={(n) => n.id}
          title={sub === "enviadas" ? "Notificações enviadas" : "Notificações agendadas"}
          count={totalCount}
          isLoading={isLoading}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Buscar por destinatário ou telefone..."
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={totalCount}
          onPageChange={setPage}
          emptyIcon={Bell}
          emptyTitle="Nenhuma notificação"
          emptyDescription={
            sub === "enviadas"
              ? "As notificações enviadas aos pacientes aparecem aqui."
              : "As notificações programadas aparecem aqui."
          }
        />
      </TabsContent>
    </Tabs>
  );
};

export default ComunicacaoNotificacoes;
