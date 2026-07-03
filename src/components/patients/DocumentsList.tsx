import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Download, Ban, Eye, Plus } from "lucide-react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCPF } from "@/utils/formatters";
import { useClinicConsents, type ClinicConsent } from "@/hooks/useClinicConsents";
import { useRevokeConsent } from "@/hooks/useConsents";
import { exportConsentsCsv } from "@/utils/exportConsentsCsv";
import CreateDocumentDialog from "./CreateDocumentDialog";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const PAGE_SIZE = 20;

type Filter = "todos" | "assinado" | "revogado";

const FILTERS: { key: Filter; label: string; dot: string }[] = [
  { key: "todos", label: "Tudo", dot: "bg-primary" },
  { key: "assinado", label: "Assinado", dot: "bg-emerald-500" },
  { key: "revogado", label: "Revogado", dot: "bg-red-500" },
];

const DocumentsList = () => {
  const navigate = useNavigate();
  const { data: rows = [], isLoading } = useClinicConsents();
  const revoke = useRevokeConsent();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [toRevoke, setToRevoke] = useState<ClinicConsent | null>(null);
  const [revokeReason, setRevokeReason] = useState("");

  const counts = useMemo(
    () => ({
      todos: rows.length,
      assinado: rows.filter((r) => r.status === "assinado").length,
      revogado: rows.filter((r) => r.status === "revogado").length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    let r = rows;
    if (filter !== "todos") r = r.filter((c) => c.status === filter);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(
        (c) =>
          (c.patient_name || "").toLowerCase().includes(s) ||
          (c.template_title || "").toLowerCase().includes(s) ||
          (c.professional_name || "").toLowerCase().includes(s),
      );
    }
    return r;
  }, [rows, filter, search]);

  useEffect(() => setPage(0), [filter, search]);

  const totalCount = filtered.length;
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleDownload = async (c: ClinicConsent) => {
    if (!c.pdf_url) {
      toast.error("Este documento não tem PDF disponível.");
      return;
    }
    try {
      const { data } = await supabase.storage.from("patient-files").createSignedUrl(c.pdf_url, 3600);
      if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Erro ao gerar link do PDF.");
    }
  };

  const confirmRevoke = () => {
    if (!toRevoke || !revokeReason.trim()) return;
    revoke.mutate(
      { id: toRevoke.id, patientId: toRevoke.patient_id, reason: revokeReason.trim() },
      {
        onSuccess: () => {
          setToRevoke(null);
          setRevokeReason("");
        },
      },
    );
  };

  const columns: DataTableColumn<ClinicConsent>[] = [
    {
      key: "paciente",
      header: "Paciente",
      render: (c) => (
        <div className="min-w-0">
          <span className="block truncate font-medium text-foreground">{c.patient_name ?? "—"}</span>
          {c.patient_cpf && (
            <span className="block truncate font-mono text-xs tabular-nums text-muted-foreground">
              {formatCPF(c.patient_cpf)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "documento",
      header: "Documento",
      render: (c) => <span className="text-sm">{c.template_title ?? "Termo de consentimento"}</span>,
    },
    {
      key: "profissional",
      header: "Profissional",
      render: (c) =>
        c.professional_name ? (
          <span className="text-sm">{c.professional_name}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "data",
      header: "Assinado em",
      render: (c) => (
        <span className="text-sm tabular-nums">
          {c.signed_at ? format(new Date(c.signed_at), "dd/MM/yyyy HH:mm") : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (c) =>
        c.status === "revogado" ? (
          <StatusBadge tone="danger" label="Revogado" />
        ) : (
          <StatusBadge tone="success" label="Assinado" />
        ),
    },
  ];

  const rowActions: RowAction<ClinicConsent>[] = [
    { label: "Baixar PDF", icon: Download, onClick: handleDownload, hidden: (c) => !c.pdf_url },
    {
      label: "Ver ficha",
      icon: Eye,
      onClick: (c) => navigate(`/pacientes/${c.patient_id}?tab=consentimentos`),
    },
    {
      label: "Revogar",
      icon: Ban,
      destructive: true,
      onClick: (c) => setToRevoke(c),
      hidden: (c) => c.status === "revogado",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Filtro segmentado de status + Criar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", f.dot)} />
                {f.label}
                <span className="tabular-nums text-muted-foreground">{counts[f.key]}</span>
              </button>
            );
          })}
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Criar documento
        </Button>
      </div>

      <DataTable
        data={pageRows}
        columns={columns}
        getRowId={(c) => c.id}
        title="Documentos e assinaturas"
        count={totalCount}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por paciente, documento ou profissional..."
        onExport={() => exportConsentsCsv(filtered)}
        rowActions={rowActions}
        rowAccent={(c) => (c.status === "revogado" ? "#ef4444" : undefined)}
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={totalCount}
        onPageChange={setPage}
        emptyIcon={FileText}
        emptyTitle="Nenhum documento assinado"
        emptyDescription="Os termos de consentimento assinados pelos pacientes aparecem aqui."
      />

      <CreateDocumentDialog open={createOpen} onOpenChange={setCreateOpen} />

      <AlertDialog open={!!toRevoke} onOpenChange={(o) => !o && (setToRevoke(null), setRevokeReason(""))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revogar consentimento?</AlertDialogTitle>
            <AlertDialogDescription>
              O consentimento será marcado como revogado. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label className="text-sm">Motivo da revogação</Label>
            <Input
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Ex: Paciente solicitou cancelamento"
              className="mt-1"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={!revokeReason.trim() || revoke.isPending} onClick={confirmRevoke}>
              Revogar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DocumentsList;
