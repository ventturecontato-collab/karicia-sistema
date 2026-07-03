import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, CheckCircle, XCircle, Trash2, Clock, StickyNote, ArrowRightLeft, Star, Pencil } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { useLeadById, useLeadTimeline, useLeadNotes, useAddNote, useDeleteLead, useUpdateLead, usePipelineStages } from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";

interface Props {
  leadId: string | null;
  onClose: () => void;
  onConvert: (id: string) => void;
}

const eventIcons: Record<string, typeof MessageSquare> = {
  created: Star,
  stage_change: ArrowRightLeft,
  note: StickyNote,
  message_sent: MessageSquare,
  message_received: MessageSquare,
  converted: CheckCircle,
  lost: XCircle,
};

const LeadDetailsSheet = ({ leadId, onClose, onConvert }: Props) => {
  const { data: lead = null } = useLeadById(leadId || undefined);
  const { data: pipelineStages = [] } = usePipelineStages(lead?.pipeline_id ?? null);
  const { data: timeline = [] } = useLeadTimeline(leadId || undefined);
  const { data: notes = [] } = useLeadNotes(leadId || undefined);
  const addNote = useAddNote();
  const deleteLead = useDeleteLead();
  const updateLead = useUpdateLead();
  const [noteText, setNoteText] = useState("");
  const [editingField, setEditingField] = useState<"value" | "probability" | null>(null);
  const [editValue, setEditValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAddNote = () => {
    if (!leadId || !noteText.trim()) return;
    addNote.mutate({ leadId, content: noteText }, { onSuccess: () => setNoteText("") });
  };

  if (!lead) return null;

  const initials = lead.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <Sheet open={!!leadId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full max-w-xl overflow-hidden p-0 sm:max-w-xl">
        <ScrollArea className="h-full">
          <div className="p-6 space-y-6">
            <SheetHeader className="space-y-0">
              <div className="flex items-center justify-between">
                <SheetTitle className="text-lg">{lead.name}</SheetTitle>
                {(() => {
                  const stageObj = pipelineStages.find((s) => s.name === lead.stage);
                  return (
                    <Badge
                      variant={stageObj?.stage_type === "converted" ? "default" : "secondary"}
                      style={stageObj ? { backgroundColor: `${stageObj.color}20`, color: stageObj.color } : undefined}
                    >
                      {lead.stage}
                    </Badge>
                  );
                })()}
              </div>
            </SheetHeader>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onConvert(lead.id)}>
                <CheckCircle className="h-3.5 w-3.5" /> Converter
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5 text-destructive" onClick={() => { deleteLead.mutate(lead.id); onClose(); }}>
                <Trash2 className="h-3.5 w-3.5" /> Deletar
              </Button>
            </div>

            {/* Basic info */}
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                {initials}
              </div>
              <div>
                <p className="font-semibold">{lead.name}</p>
                {lead.phone && <p className="text-sm text-muted-foreground">📱 {formatPhoneDisplay(lead.phone)}</p>}
                {lead.email && <p className="text-sm text-muted-foreground">📧 {lead.email}</p>}
                <div className="mt-1 flex gap-2 text-xs text-muted-foreground">
                  <span>Origem: {lead.source || "—"}</span>
                  <span>Prioridade: {lead.priority}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Criado: {format(new Date(lead.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                </p>
              </div>
            </div>

            <Separator />

            {/* Timeline */}
            <div>
              <h3 className="mb-3 text-sm font-semibold flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> Timeline
              </h3>
              <div className="space-y-3">
                {timeline.length === 0 && <p className="text-xs text-muted-foreground">Sem eventos</p>}
                {timeline.map((evt) => {
                  const Icon = eventIcons[evt.event_type] || Clock;
                  return (
                    <div key={evt.id} className="flex gap-3">
                      <div className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-muted">
                        <Icon className="h-3 w-3 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm">{evt.description}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatDistanceToNow(new Date(evt.created_at), { addSuffix: true, locale: ptBR })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Separator />

            {/* Notes */}
            <div>
              <h3 className="mb-3 text-sm font-semibold flex items-center gap-1.5">
                <StickyNote className="h-4 w-4" /> Notas Internas
              </h3>
              <div className="flex gap-2">
                <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Adicionar nota..." rows={2} className="flex-1" />
                <Button size="sm" onClick={handleAddNote} disabled={!noteText.trim() || addNote.isPending}>
                  Adicionar
                </Button>
              </div>
              <div className="mt-3 space-y-2">
                {notes.map((n) => (
                  <div key={n.id} className="rounded-md bg-muted p-2.5 text-sm">
                    <p>{n.content}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {format(new Date(n.created_at), "dd/MM HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Commercial info */}
            <div>
              <h3 className="mb-2 text-sm font-semibold">Informações Comerciais</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Valor estimado:</span>
                  {editingField === "value" ? (
                    <Input
                      ref={inputRef}
                      autoFocus
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value.replace(/[^\d.,]/g, ""))}
                      placeholder="0"
                      className="h-7 mt-0.5 text-sm"
                      inputMode="decimal"
                      onBlur={() => {
                        const val = parseFloat(editValue.replace(",", ".")) || 0;
                        updateLead.mutate({ id: lead.id, estimated_value: val });
                        setEditingField(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                        if (e.key === "Escape") setEditingField(null);
                      }}
                    />
                  ) : (
                    <p
                      className="font-medium cursor-pointer hover:text-primary flex items-center gap-1 group"
                      onClick={() => { setEditValue(String(lead.estimated_value || "")); setEditingField("value"); }}
                    >
                      R$ {Number(lead.estimated_value).toLocaleString("pt-BR")}
                      <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-50" />
                    </p>
                  )}
                </div>
                <div>
                  <span className="text-muted-foreground">Probabilidade:</span>
                  {editingField === "probability" ? (
                    <Input
                      autoFocus
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value.replace(/\D/g, ""))}
                      placeholder="0"
                      className="h-7 mt-0.5 text-sm"
                      inputMode="numeric"
                      maxLength={3}
                      onBlur={() => {
                        const val = Math.min(100, Math.max(0, parseInt(editValue) || 0));
                        updateLead.mutate({ id: lead.id, conversion_probability: val });
                        setEditingField(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                        if (e.key === "Escape") setEditingField(null);
                      }}
                    />
                  ) : (
                    <p
                      className="font-medium cursor-pointer hover:text-primary flex items-center gap-1 group"
                      onClick={() => { setEditValue(String(lead.conversion_probability || "")); setEditingField("probability"); }}
                    >
                      {lead.conversion_probability}%
                      <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-50" />
                    </p>
                  )}
                </div>
              </div>
              {lead.objections && (
                <div className="mt-2">
                  <span className="text-xs text-muted-foreground">Objeções:</span>
                  <p className="text-sm">{lead.objections}</p>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};

export default LeadDetailsSheet;
