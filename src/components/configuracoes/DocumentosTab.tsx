import { useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { FileText, Plus, Pencil, Eye, Power } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  useManageConsentTemplates,
  useCreateConsentTemplate,
  useUpdateConsentTemplate,
} from "@/hooks/useConsents";
import { CONSENT_VARIABLES, type ConsentTemplate } from "@/types/consent";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

interface Draft {
  id?: string;
  title: string;
  procedureType: string;
  contentHtml: string;
}

const emptyDraft: Draft = { title: "", procedureType: "", contentHtml: "" };

const DocumentosTab = () => {
  // Gestão: traz todos (inclui inativos), toggle ativa/desativa nos 2 sentidos.
  const { data: templates = [], isLoading } = useManageConsentTemplates();
  const createTemplate = useCreateConsentTemplate();
  const updateTemplate = useUpdateConsentTemplate();

  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [preview, setPreview] = useState<ConsentTemplate | null>(null);

  const filtered = useMemo(() => {
    if (!search) return templates;
    const s = search.toLowerCase();
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(s) || (t.procedure_type || "").toLowerCase().includes(s),
    );
  }, [templates, search]);

  const isSystem = (t: ConsentTemplate) => !t.clinic_id;

  const openNew = () => setEditing({ ...emptyDraft });
  const openEdit = (t: ConsentTemplate) =>
    setEditing({
      id: t.id,
      title: t.title,
      procedureType: t.procedure_type ?? "",
      contentHtml: t.content_html,
    });

  const handleSave = () => {
    if (!editing || !editing.title.trim() || !editing.contentHtml.trim()) return;
    if (editing.id) {
      updateTemplate.mutate(
        {
          id: editing.id,
          title: editing.title,
          procedureType: editing.procedureType || undefined,
          contentHtml: editing.contentHtml,
        },
        { onSuccess: () => setEditing(null) },
      );
    } else {
      createTemplate.mutate(
        {
          title: editing.title,
          procedureType: editing.procedureType || undefined,
          contentHtml: editing.contentHtml,
        },
        { onSuccess: () => setEditing(null) },
      );
    }
  };

  const columns: DataTableColumn<ConsentTemplate>[] = [
    {
      key: "titulo",
      header: "Título",
      render: (t) => <span className="font-medium text-foreground">{t.title}</span>,
    },
    {
      key: "tipo",
      header: "Tipo de procedimento",
      render: (t) =>
        t.procedure_type ? (
          <span className="text-sm">{t.procedure_type}</span>
        ) : (
          <span className="text-sm text-muted-foreground">Geral</span>
        ),
    },
    {
      key: "origem",
      header: "Origem",
      render: (t) =>
        isSystem(t) ? (
          <Badge variant="secondary" className="text-[10px]">
            Padrão do sistema
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[10px]">
            Personalizado
          </Badge>
        ),
    },
    {
      key: "versao",
      header: "Versão",
      align: "right",
      render: (t) => <span className="text-sm tabular-nums text-muted-foreground">v{t.version}</span>,
    },
    {
      key: "ativo",
      header: "Status",
      align: "right",
      render: (t) => (
        <StatusBadge tone={t.is_active ? "success" : "neutral"} label={t.is_active ? "Ativo" : "Inativo"} />
      ),
    },
  ];

  const rowActions: RowAction<ConsentTemplate>[] = [
    { label: "Pré-visualizar", icon: Eye, onClick: (t) => setPreview(t) },
    { label: "Editar", icon: Pencil, onClick: openEdit, hidden: (t) => isSystem(t) },
    {
      label: "Desativar",
      icon: Power,
      onClick: (t) => updateTemplate.mutate({ id: t.id, isActive: false }),
      hidden: (t) => isSystem(t) || !t.is_active,
    },
    {
      label: "Ativar",
      icon: Power,
      onClick: (t) => updateTemplate.mutate({ id: t.id, isActive: true }),
      hidden: (t) => isSystem(t) || t.is_active,
    },
  ];

  const previewHtml = useMemo(
    () => (preview ? DOMPurify.sanitize(preview.content_html, { USE_PROFILES: { html: true } }) : ""),
    [preview],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold">Modelos de documentos</h2>
            <p className="text-sm text-muted-foreground">
              Termos de consentimento usados nas assinaturas. Os modelos padrão do sistema são
              somente leitura — crie versões personalizadas da sua clínica.
            </p>
          </div>
        </div>
        <Button onClick={openNew} className="gap-2">
          <Plus className="h-4 w-4" /> Novo modelo
        </Button>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(t) => t.id}
        title="Modelos"
        count={filtered.length}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por título ou tipo..."
        rowActions={rowActions}
        emptyIcon={FileText}
        emptyTitle="Nenhum modelo"
        emptyDescription="Crie um modelo de documento para usar nas assinaturas."
      />

      {/* Dialog criar/editar */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editing?.id ? "Editar modelo" : "Novo modelo de documento"}
            </DialogTitle>
          </DialogHeader>

          {editing && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Título *</Label>
                  <Input
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    placeholder="Ex: Termo de consentimento — Toxina botulínica"
                  />
                </div>
                <div>
                  <Label>Tipo de procedimento</Label>
                  <Input
                    value={editing.procedureType}
                    onChange={(e) => setEditing({ ...editing, procedureType: e.target.value })}
                    placeholder="Ex: Botox (opcional)"
                  />
                </div>
              </div>

              <div>
                <Label>Conteúdo (HTML)</Label>
                <Textarea
                  value={editing.contentHtml}
                  onChange={(e) => setEditing({ ...editing, contentHtml: e.target.value })}
                  className="min-h-[200px] font-mono text-xs"
                  placeholder="<h2>Termo de Consentimento</h2><p>Eu, {{patient_name}}...</p>"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                  Variáveis disponíveis (substituídas na assinatura)
                </p>
                <div className="flex flex-wrap gap-1">
                  {CONSENT_VARIABLES.map((v) => (
                    <Badge key={v.key} variant="outline" className="cursor-help text-[10px]" title={v.label}>
                      {v.key}
                    </Badge>
                  ))}
                </div>
              </div>

              {editing.contentHtml.trim() && (
                <>
                  <Separator />
                  <div>
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" /> Pré-visualização
                    </p>
                    <div
                      className="prose prose-sm max-w-none rounded-lg border bg-muted/30 p-3"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(editing.contentHtml, { USE_PROFILES: { html: true } }),
                      }}
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 border-t pt-4">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancelar
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={
                    !editing.title.trim() ||
                    !editing.contentHtml.trim() ||
                    createTemplate.isPending ||
                    updateTemplate.isPending
                  }
                >
                  {editing.id ? "Salvar alterações" : "Criar modelo"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog pré-visualização (read-only, sanitizado) */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">{preview?.title}</DialogTitle>
          </DialogHeader>
          <div
            className="prose prose-sm max-w-none rounded-lg border bg-muted/30 p-4"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DocumentosTab;
