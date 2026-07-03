import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CheckCircle, XCircle, Loader2, AlertTriangle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreateLead, useCheckWhatsAppNumber } from "@/hooks/useLeads";
import { useWhatsAppInstance } from "@/hooks/useWhatsApp";
import { useAuth } from "@/hooks/useAuth";
import { useDebounce } from "@/hooks/useDebounce";
import { normalizeBrazilianPhone, completePhoneWithDDD, formatPhoneDisplay } from "@/utils/formatters";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId?: string | null;
}

const LeadFormDialog = ({ open, onOpenChange, pipelineId }: Props) => {
  const [name, setName] = useState("");
  const [phoneRaw, setPhoneRaw] = useState("");
  const [ddd, setDdd] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState("whatsapp");
  const [priority, setPriority] = useState("media");
  const [notes, setNotes] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [waCheckResult, setWaCheckResult] = useState<{ exists: boolean; name?: string } | null>(null);
  const [waCheckError, setWaCheckError] = useState(false);

  const navigate = useNavigate();
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const createLead = useCreateLead();
  const checkNumber = useCheckWhatsAppNumber();
  const { data: waInstance } = useWhatsAppInstance();
  const waConnected = waInstance?.status === "connected";

  // Normalize phone
  const phoneResult = useMemo(() => {
    if (!phoneRaw.trim()) return { normalized: null, error: null, needsDDD: false };
    return normalizeBrazilianPhone(phoneRaw);
  }, [phoneRaw]);

  // If needs DDD, try completing with provided DDD
  const normalizedPhone = useMemo(() => {
    if (phoneResult.normalized) return phoneResult.normalized;
    if (phoneResult.needsDDD && ddd.replace(/\D/g, "").length === 2) {
      return completePhoneWithDDD(ddd, phoneRaw);
    }
    return null;
  }, [phoneResult, ddd, phoneRaw]);

  // Debounce the normalized phone for WhatsApp check
  const debouncedPhone = useDebounce(normalizedPhone, 800);

  // Check if lead with this phone already exists
  const { data: existingLead } = useQuery({
    queryKey: ["lead-by-phone", debouncedPhone, clinicId],
    queryFn: async () => {
      if (!debouncedPhone || !clinicId) return null;
      const { data } = await supabase
        .from("leads")
        .select("id, name, phone, stage")
        .eq("clinic_id", clinicId)
        .eq("phone", debouncedPhone)
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!debouncedPhone && !!clinicId,
  });

  // Check WhatsApp number when phone changes
  useEffect(() => {
    setWaCheckResult(null);
    setWaCheckError(false);

    if (!debouncedPhone || !waConnected) return;

    checkNumber.mutate([debouncedPhone], {
      onSuccess: (result) => {
        setWaCheckResult(result);
        setWaCheckError(false);
      },
      onError: () => {
        setWaCheckResult(null);
        setWaCheckError(true);
      },
    });
  }, [debouncedPhone, waConnected]);

  const handleSubmit = () => {
    if (name.length < 3 || !normalizedPhone) return;
    createLead.mutate(
      { name, phone: normalizedPhone, email, source, priority, notes, estimated_value: parseFloat(estimatedValue) || 0, pipeline_id: pipelineId ?? undefined },
      {
        onSuccess: () => {
          onOpenChange(false);
          setName(""); setPhoneRaw(""); setDdd(""); setEmail("");
          setSource("whatsapp"); setPriority("media"); setNotes(""); setEstimatedValue("");
          setWaCheckResult(null); setWaCheckError(false);
        },
      }
    );
  };

  const isChecking = checkNumber.isPending;
  const showPreview = normalizedPhone && !phoneResult.error;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Cadastrar Novo Lead</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Nome completo *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do lead" />
          </div>

          {/* Phone with normalization */}
          <div className="space-y-2">
            <Label>Telefone *</Label>
            <div className="flex gap-2">
              {phoneResult.needsDDD && (
                <Input
                  value={ddd}
                  onChange={(e) => setDdd(e.target.value.replace(/\D/g, "").slice(0, 2))}
                  placeholder="DDD"
                  className="w-20"
                  maxLength={2}
                />
              )}
              <div className="flex-1 relative">
                <Input
                  value={phoneRaw}
                  onChange={(e) => setPhoneRaw(e.target.value)}
                  placeholder="(34) 99999-9999 ou 5534999999999"
                  className={phoneResult.error ? "border-destructive" : ""}
                />
                {/* Status indicator */}
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                  {isChecking && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                  {!isChecking && waCheckResult?.exists && <CheckCircle className="h-4 w-4 text-emerald-500" />}
                  {!isChecking && waCheckResult && !waCheckResult.exists && <XCircle className="h-4 w-4 text-destructive" />}
                </div>
              </div>
            </div>

            {/* Error message */}
            {phoneResult.error && (
              <p className="text-xs text-destructive">{phoneResult.error}</p>
            )}

            {/* DDD prompt */}
            {phoneResult.needsDDD && !ddd && (
              <p className="text-xs text-muted-foreground">Informe o DDD para completar o número</p>
            )}

            {/* Preview */}
            {showPreview && (
              <p className="text-xs text-muted-foreground">
                Será salvo como: <span className="font-medium">{formatPhoneDisplay(normalizedPhone)}</span>
              </p>
            )}

            {/* WhatsApp check results */}
            {!isChecking && waCheckResult?.exists && (
              <p className="text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" />
                Número verificado no WhatsApp
                {waCheckResult.name && <span>— {waCheckResult.name}</span>}
              </p>
            )}
            {!isChecking && waCheckResult && !waCheckResult.exists && (
              <p className="text-xs text-amber-600 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                Número não encontrado no WhatsApp. O lead será criado, mas não receberá mensagens via WhatsApp.
              </p>
            )}
            {waCheckError && (
              <p className="text-xs text-muted-foreground">Não foi possível verificar o número</p>
            )}
            {!waConnected && normalizedPhone && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                WhatsApp desconectado — verificação indisponível
              </p>
            )}
          </div>

          {existingLead && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-800">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <div className="flex-1 text-sm">
                <p className="text-amber-800 dark:text-amber-200">
                  Já existe um lead com este número: <strong>{existingLead.name}</strong> ({existingLead.stage})
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  navigate(`/crm/chat/${existingLead.id}`);
                }}
              >
                Ver Lead
              </Button>
            </div>
          )}

          <div>
            <Label>Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@exemplo.com" type="email" />
          </div>
          <div>
            <Label>Origem *</Label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
                <SelectItem value="telefone">Telefone</SelectItem>
                <SelectItem value="presencial">Presencial</SelectItem>
                <SelectItem value="site">Site</SelectItem>
                <SelectItem value="redes_sociais">Redes Sociais</SelectItem>
                <SelectItem value="indicacao">Indicação</SelectItem>
                <SelectItem value="outro">Outro</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Prioridade</Label>
            <RadioGroup value={priority} onValueChange={setPriority} className="flex gap-4 mt-1">
              <div className="flex items-center gap-1.5">
                <RadioGroupItem value="alta" id="alta" />
                <Label htmlFor="alta">Alta</Label>
              </div>
              <div className="flex items-center gap-1.5">
                <RadioGroupItem value="media" id="media" />
                <Label htmlFor="media">Média</Label>
              </div>
              <div className="flex items-center gap-1.5">
                <RadioGroupItem value="baixa" id="baixa" />
                <Label htmlFor="baixa">Baixa</Label>
              </div>
            </RadioGroup>
          </div>
          <div>
            <Label>Valor potencial (R$)</Label>
            <Input
              value={estimatedValue}
              onChange={(e) => setEstimatedValue(e.target.value.replace(/[^\d.,]/g, ""))}
              placeholder="Ex: 5000"
              type="text"
              inputMode="decimal"
            />
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Como esse lead chegou até nós?" rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={name.length < 3 || !normalizedPhone || !!existingLead || createLead.isPending}>
            {createLead.isPending ? "Salvando..." : "Cadastrar Lead"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LeadFormDialog;
