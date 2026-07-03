import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { X, Send, Phone, Mail, Calendar, Tag, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  useLeadNotes,
  useLeadTimeline,
  useAddNote,
  useUpdateLead,
  useFetchLeadProfilePicture,
  type LeadRow,
} from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";
import ScoreSlider from "@/components/crm/cards/ScoreSlider";

interface Props {
  lead: LeadRow;
  onClose: () => void;
}

const LeadProfileSidebar = ({ lead, onClose }: Props) => {
  const { data: notes = [] } = useLeadNotes(lead.id);
  const { data: timeline = [] } = useLeadTimeline(lead.id);
  const addNote = useAddNote();
  const updateLead = useUpdateLead();
  const fetchPicture = useFetchLeadProfilePicture();
  const [noteText, setNoteText] = useState("");
  const [scoreDraft, setScoreDraft] = useState<number | null>(lead.lead_score);

  // Refs mantem os ultimos valores visiveis pro cleanup do effect abaixo sem
  // precisar que ele re-rode a cada mudanca.
  const scoreDraftRef = useRef<number | null>(scoreDraft);
  const persistedScoreRef = useRef<number | null>(lead.lead_score);
  scoreDraftRef.current = scoreDraft;
  persistedScoreRef.current = lead.lead_score;

  useEffect(() => {
    setScoreDraft(lead.lead_score);
  }, [lead.id, lead.lead_score]);

  // Commit de seguranca: se o usuario arrasta o slider e fecha o sidebar ou
  // muda de lead antes do onValueCommit disparar, persistimos aqui.
  useEffect(() => {
    const leadId = lead.id;
    return () => {
      const draft = scoreDraftRef.current;
      const persisted = persistedScoreRef.current;
      if (draft != null && draft !== persisted) {
        updateLead.mutate({ id: leadId, lead_score: draft });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  const handleAddNote = () => {
    if (!noteText.trim()) return;
    addNote.mutate({ leadId: lead.id, content: noteText.trim() });
    setNoteText("");
  };

  const commitScore = (value: number) => {
    if (value === lead.lead_score) return;
    updateLead.mutate({ id: lead.id, lead_score: value });
  };

  const handleRefreshPicture = () => {
    if (!lead.phone) return;
    fetchPicture.mutate({ leadId: lead.id, phone: lead.phone });
  };

  const initials = lead.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-full flex-col border-l bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-semibold">Perfil do Lead</h3>
        <Button variant="ghost" size="icon" onClick={onClose} className="h-7 w-7">
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-5">
          {/* Basic data */}
          <section className="space-y-3">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Dados</h4>
            <div className="flex items-start gap-3">
              <Avatar className="h-14 w-14">
                {lead.profile_picture_url && (
                  <AvatarImage src={lead.profile_picture_url} alt={lead.name} />
                )}
                <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                <p className="font-medium">{lead.name}</p>
                {lead.phone && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Phone className="h-3 w-3" /> {formatPhoneDisplay(lead.phone)}
                  </p>
                )}
                {lead.email && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Mail className="h-3 w-3" /> {lead.email}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1.5 text-xs text-muted-foreground">
              {lead.source && (
                <p className="flex items-center gap-1.5">
                  <Tag className="h-3 w-3" /> {lead.source}
                </p>
              )}
              <p className="flex items-center gap-1.5">
                <Calendar className="h-3 w-3" /> Criado em {format(new Date(lead.created_at), "dd/MM/yyyy", { locale: ptBR })}
              </p>
            </div>
            {lead.phone && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefreshPicture}
                disabled={fetchPicture.isPending}
                className="w-full h-8 text-xs"
              >
                <RefreshCw className={`h-3 w-3 mr-1.5 ${fetchPicture.isPending ? "animate-spin" : ""}`} />
                Atualizar foto do WhatsApp
              </Button>
            )}
          </section>

          {/* Qualification / Lead score */}
          <section className="space-y-2">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Qualificação</h4>
            <ScoreSlider
              value={scoreDraft}
              onChange={setScoreDraft}
              onCommit={commitScore}
            />
          </section>

          {/* Notes */}
          <section className="space-y-2">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notas</h4>
            <div className="flex gap-1.5">
              <Textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Adicionar nota..."
                rows={2}
                className="min-h-[60px] text-xs resize-none"
              />
              <Button
                size="icon"
                variant="outline"
                onClick={handleAddNote}
                disabled={!noteText.trim() || addNote.isPending}
                className="shrink-0 h-[60px] w-9"
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="space-y-2">
              {notes.map((note) => (
                <div key={note.id} className="rounded-md border bg-muted/30 p-2">
                  <p className="text-xs whitespace-pre-wrap">{note.content}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {format(new Date(note.created_at), "dd/MM HH:mm")}
                  </p>
                </div>
              ))}
              {notes.length === 0 && (
                <p className="text-xs text-muted-foreground">Nenhuma nota</p>
              )}
            </div>
          </section>

          {/* Timeline */}
          <section className="space-y-2">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Timeline</h4>
            <div className="space-y-3">
              {timeline.slice(0, 10).map((event) => (
                <div key={event.id} className="flex gap-2">
                  <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                  <div>
                    <p className="text-xs">{event.description}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {format(new Date(event.created_at), "dd/MM HH:mm")}
                    </p>
                  </div>
                </div>
              ))}
              {timeline.length === 0 && (
                <p className="text-xs text-muted-foreground">Nenhum evento</p>
              )}
            </div>
          </section>
        </div>
      </ScrollArea>
    </div>
  );
};

export default LeadProfileSidebar;
