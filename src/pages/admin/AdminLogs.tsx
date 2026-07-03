import { useState } from "react";
import { format, parseISO } from "date-fns";
import {
  ScrollText,
  Search,
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import {
  useAuditLogs,
  useErrorLogs,
  type AuditLogRow,
  type ErrorLogRow,
} from "@/hooks/useAdminLogs";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 30;

const ACTION_OPTIONS = [
  { value: "all", label: "Todas as ações" },
  { value: "clinic.created", label: "Clínica criada" },
  { value: "clinic.status_changed", label: "Status da clínica" },
  { value: "clinic.deleted", label: "Clínica excluída" },
  { value: "subscription.status_changed", label: "Status da assinatura" },
  { value: "subscription.plan_changed", label: "Plano alterado" },
  { value: "subscription.trial_changed", label: "Trial alterado" },
  { value: "user.role_granted", label: "Role concedida" },
  { value: "user.role_revoked", label: "Role removida" },
];

const ENTITY_OPTIONS = [
  { value: "all", label: "Todas as entidades" },
  { value: "clinic", label: "Clínica" },
  { value: "subscription", label: "Assinatura" },
  { value: "user_role", label: "Role" },
];

const LEVEL_OPTIONS = [
  { value: "all", label: "Todos os níveis" },
  { value: "error", label: "Erros" },
  { value: "warning", label: "Avisos" },
  { value: "info", label: "Info" },
] as const;

const ACTION_LABEL: Record<string, string> = Object.fromEntries(
  ACTION_OPTIONS.filter((o) => o.value !== "all").map((o) => [o.value, o.label]),
);

const AdminLogs = () => {
  return (
    <div className="space-y-6 motion-safe:animate-fade-in">
      <PageHeader
        title="Logs"
        subtitle="Auditoria de ações críticas e erros do sistema"
        icon={<ScrollText className="h-5 w-5" />}
      />

      <Tabs defaultValue="audit" className="space-y-4">
        <TabsList>
          <TabsTrigger value="audit" className="gap-1.5">
            <Activity className="h-4 w-4" />
            Auditoria
          </TabsTrigger>
          <TabsTrigger value="errors" className="gap-1.5">
            <AlertTriangle className="h-4 w-4" />
            Erros
          </TabsTrigger>
        </TabsList>

        <TabsContent value="audit" className="space-y-4">
          <AuditTab />
        </TabsContent>

        <TabsContent value="errors" className="space-y-4">
          <ErrorTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

// =========== Auditoria ===========

const AuditTab = () => {
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("all");
  const [entityType, setEntityType] = useState("all");
  const [page, setPage] = useState(0);

  const { data, isLoading } = useAuditLogs({
    search: search.trim() || undefined,
    action,
    entityType,
    page,
    pageSize: PAGE_SIZE,
  });

  const rows = data?.data ?? [];
  const total = data?.count ?? 0;
  const hasNext = (page + 1) * PAGE_SIZE < total;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar por email do usuário..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={action}
          onValueChange={(v) => {
            setAction(v);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-[220px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACTION_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={entityType}
          onValueChange={(v) => {
            setEntityType(v);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ENTITY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="card-premium overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Activity}
              title="Nenhum evento de auditoria"
              description="Ajuste os filtros ou aguarde novas ações no sistema."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((r) => (
              <AuditLogItem key={r.id} log={r} />
            ))}
          </ul>
        )}
      </div>

      <Paginator
        page={page}
        hasNext={hasNext}
        onPrev={() => setPage((p) => Math.max(0, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
    </>
  );
};

const AuditLogItem = ({ log }: { log: AuditLogRow }) => {
  const [expanded, setExpanded] = useState(false);
  const date = parseISO(log.created_at);
  const hasMetadata =
    log.metadata && Object.keys(log.metadata).length > 0;

  return (
    <li className="px-5 py-3">
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Activity className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="heading-card">
              {ACTION_LABEL[log.action] ?? log.action}
            </p>
            {log.entity_type && (
              <Badge variant="outline" className="text-[10px] font-normal">
                {log.entity_type}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {log.user_email ?? "sistema"} · {format(date, "dd/MM/yyyy HH:mm:ss")}
          </p>
          {expanded && hasMetadata && (
            <pre className="mt-2 overflow-x-auto rounded-md bg-muted/40 p-3 text-[11px] leading-relaxed">
              {JSON.stringify(log.metadata, null, 2)}
            </pre>
          )}
        </div>
        {hasMetadata && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Recolher detalhes" : "Expandir detalhes"}
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>
    </li>
  );
};

// =========== Erros ===========

const ErrorTab = () => {
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<"all" | "error" | "warning" | "info">("all");
  const [page, setPage] = useState(0);

  const { data, isLoading } = useErrorLogs({
    search: search.trim() || undefined,
    level,
    page,
    pageSize: PAGE_SIZE,
  });

  const rows = data?.data ?? [];
  const total = data?.count ?? 0;
  const hasNext = (page + 1) * PAGE_SIZE < total;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar pela mensagem..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={level}
          onValueChange={(v) => {
            setLevel(v as typeof level);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LEVEL_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="card-premium overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={AlertTriangle}
              title="Nenhum erro registrado"
              description="O sistema ainda não capturou erros nesta janela."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((r) => (
              <ErrorLogItem key={r.id} log={r} />
            ))}
          </ul>
        )}
      </div>

      <Paginator
        page={page}
        hasNext={hasNext}
        onPrev={() => setPage((p) => Math.max(0, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
    </>
  );
};

const LEVEL_CLASSES: Record<string, string> = {
  error: "bg-destructive/10 text-destructive border-destructive/20",
  warning: "bg-pastel-peach text-pastel-peach-foreground border-pastel-peach-foreground/10",
  info: "bg-pastel-sky text-pastel-sky-foreground border-pastel-sky-foreground/10",
};
const LEVEL_LABEL: Record<string, string> = {
  error: "Erro",
  warning: "Aviso",
  info: "Info",
};

const ErrorLogItem = ({ log }: { log: ErrorLogRow }) => {
  const [expanded, setExpanded] = useState(false);
  const date = parseISO(log.created_at);
  const hasDetails =
    !!log.stack || (log.context && Object.keys(log.context).length > 0);

  return (
    <li className="px-5 py-3">
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <Badge
              className={cn(
                "border text-[10px] font-semibold uppercase tracking-wide",
                LEVEL_CLASSES[log.level] ?? LEVEL_CLASSES.error,
              )}
            >
              {LEVEL_LABEL[log.level] ?? log.level}
            </Badge>
            <p className="heading-card truncate">{log.message}</p>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {format(date, "dd/MM/yyyy HH:mm:ss")}
            {log.url && ` · ${truncate(log.url, 60)}`}
          </p>
          {expanded && (
            <div className="mt-2 space-y-2">
              {log.stack && (
                <pre className="overflow-x-auto rounded-md bg-muted/40 p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-words">
                  {log.stack}
                </pre>
              )}
              {log.context && Object.keys(log.context).length > 0 && (
                <pre className="overflow-x-auto rounded-md bg-muted/40 p-3 text-[11px] leading-relaxed">
                  {JSON.stringify(log.context, null, 2)}
                </pre>
              )}
              {log.user_agent && (
                <p className="text-[11px] text-muted-foreground">
                  UA: {log.user_agent}
                </p>
              )}
            </div>
          )}
        </div>
        {hasDetails && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Recolher detalhes" : "Expandir detalhes"}
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>
    </li>
  );
};

// =========== Helpers ===========

const truncate = (s: string, max: number) =>
  s.length > max ? `${s.slice(0, max)}…` : s;

interface PaginatorProps {
  page: number;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

const Paginator = ({ page, hasNext, onPrev, onNext }: PaginatorProps) => {
  if (page === 0 && !hasNext) return null;
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">Página {page + 1}</span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={onPrev}>
          Anterior
        </Button>
        <Button variant="outline" size="sm" disabled={!hasNext} onClick={onNext}>
          Próxima
        </Button>
      </div>
    </div>
  );
};

export default AdminLogs;
