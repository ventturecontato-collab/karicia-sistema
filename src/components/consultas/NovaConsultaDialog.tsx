import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarDays, Search, User } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useActiveProfessionals } from "@/hooks/useAppointments";
import { useCreateConsultation } from "@/hooks/useConsultations";
import { useDentalProcedures } from "@/hooks/useDentalProcedures";

interface NovaConsultaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DURATIONS = [
  { value: "15", label: "15 min" },
  { value: "30", label: "30 min" },
  { value: "45", label: "45 min" },
  { value: "60", label: "1 hora" },
  { value: "90", label: "1h30" },
  { value: "120", label: "2 horas" },
];

const PAYMENT_METHODS = [
  "Dinheiro", "Cartão de Crédito", "Cartão de Débito", "PIX", "Plano de Saúde", "Boleto",
];

const NovaConsultaDialog = ({ open, onOpenChange }: NovaConsultaDialogProps) => {
  const { profile } = useAuth();
  const { data: professionals = [] } = useActiveProfessionals();
  const { data: procedures = [] } = useDentalProcedures();
  const createConsultation = useCreateConsultation();

  // Patient search
  const [patientSearch, setPatientSearch] = useState("");
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);

  // Form state
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [time, setTime] = useState("08:00");
  const [duration, setDuration] = useState("30");
  const [professionalId, setProfessionalId] = useState("");
  const [procedureId, setProcedureId] = useState("");
  const [appointmentType, setAppointmentType] = useState("Consulta");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [value, setValue] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("pendente");
  const [createFinancial, setCreateFinancial] = useState(false);

  // Patient search effect - load patients on open, filter as user types
  useEffect(() => {
    if (!profile?.clinic_id || selectedPatient) return;

    const timer = setTimeout(async () => {
      let query = supabase
        .from("patients")
        .select("id, full_name, cpf, phone, email, date_of_birth, insurance_name")
        .eq("clinic_id", profile.clinic_id!)
        .order("full_name", { ascending: true })
        .limit(20);

      if (patientSearch.trim()) {
        query = query.or(`full_name.ilike.%${patientSearch}%,cpf.ilike.%${patientSearch}%,phone.ilike.%${patientSearch}%`);
      }

      const { data } = await query;
      setPatients(data || []);
    }, patientSearch ? 300 : 0);
    return () => clearTimeout(timer);
  }, [patientSearch, profile?.clinic_id, selectedPatient, open]);

  // Ao escolher um procedimento do catálogo, preenche tipo, valor e duração.
  const handlePickProcedure = (id: string) => {
    if (id === "__free__") {
      setProcedureId("");
      return;
    }
    const proc = procedures.find((p) => p.id === id);
    setProcedureId(id);
    if (proc) {
      setAppointmentType(proc.name);
      setValue(proc.default_price != null ? String(proc.default_price) : "");
      // Tempo médio do procedimento; se não configurado, cai para 30 min.
      setDuration(String(proc.duration_minutes ?? 30));
    }
  };

  // Inclui a duração do procedimento nas opções, caso não esteja na lista padrão.
  const durationOptions = DURATIONS.some((d) => d.value === duration)
    ? DURATIONS
    : [...DURATIONS, { value: duration, label: `${duration} min` }];

  const resetForm = () => {
    setPatientSearch("");
    setSelectedPatient(null);
    setDate(undefined);
    setTime("08:00");
    setDuration("30");
    setProfessionalId("");
    setProcedureId("");
    setAppointmentType("Consulta");
    setReason("");
    setNotes("");
    setValue("");
    setPaymentMethod("");
    setPaymentStatus("pendente");
    setCreateFinancial(false);
  };

  const handleSubmit = async () => {
    if (!selectedPatient || !date) return;

    const dateStr = `${format(date, "yyyy-MM-dd")}T${time}:00`;
    await createConsultation.mutateAsync({
      patient_id: selectedPatient.id,
      professional_id: professionalId || undefined,
      date: dateStr,
      duration_minutes: parseInt(duration),
      reason,
      notes,
      appointment_type: appointmentType,
      procedure_id: procedureId || null,
      value: value ? parseFloat(value) : undefined,
      payment_method: paymentMethod || undefined,
      payment_status: paymentStatus,
      create_financial: createFinancial,
    });

    resetForm();
    onOpenChange(false);
  };

  // Generate time slots
  const timeSlots: string[] = [];
  for (let h = 7; h < 21; h++) {
    for (let m = 0; m < 60; m += 15) {
      timeSlots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Agendar Nova Consulta</DialogTitle>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-6">
            {/* Patient */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">Paciente</Label>
              {!selectedPatient ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nome, CPF ou telefone..."
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  {patients.length > 0 && (
                    <div className="max-h-60 overflow-y-auto rounded-lg border">
                      {patients.map((p) => (
                        <button
                          key={p.id}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50"
                          onClick={() => { setSelectedPatient(p); setPatientSearch(""); setPatients([]); }}
                        >
                          <User className="h-4 w-4 text-muted-foreground shrink-0" />
                          <div>
                            <p className="font-medium">{p.full_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {p.cpf && `CPF: ${p.cpf}`} {p.phone && `| ${p.phone}`}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex items-center gap-3 p-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">{selectedPatient.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedPatient.cpf && `CPF: ${selectedPatient.cpf}`}
                        {selectedPatient.phone && ` | ${selectedPatient.phone}`}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedPatient(null)}>Alterar</Button>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Date & Time */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Data *</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start gap-2 font-normal">
                      <CalendarDays className="h-4 w-4" />
                      {date ? format(date, "dd/MM/yyyy") : "Selecionar"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={date} onSelect={setDate} locale={ptBR} />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>Horário *</Label>
                <Select value={time} onValueChange={setTime}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-60">
                    {timeSlots.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Duração *</Label>
                <Select value={duration} onValueChange={setDuration}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {durationOptions.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Professional & Type */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Profissional</Label>
                <Select value={professionalId} onValueChange={setProfessionalId}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    {professionals.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}{p.specialty ? ` - ${p.specialty}` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tipo de Procedimento</Label>
                <Select value={procedureId || "__free__"} onValueChange={handlePickProcedure}>
                  <SelectTrigger><SelectValue placeholder="Selecionar procedimento" /></SelectTrigger>
                  <SelectContent className="max-h-60">
                    <SelectItem value="__free__">Outro (livre)</SelectItem>
                    {procedures.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Tipo livre quando não há procedimento do catálogo */}
            {!procedureId && (
              <div className="space-y-2">
                <Label>Descrição do tipo</Label>
                <Input
                  value={appointmentType}
                  onChange={(e) => setAppointmentType(e.target.value)}
                  placeholder="Ex: Avaliação, Retorno, Manutenção..."
                />
              </div>
            )}

            {/* Reason & Notes */}
            <div className="space-y-2">
              <Label>Motivo da Consulta</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex: Dor no peito, check-up..." rows={2} />
            </div>
            <div className="space-y-2">
              <Label>Observações (internas)</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notas visíveis só para equipe" rows={2} />
            </div>

            {/* Payment */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">Valores e Pagamento</Label>
              <div className="grid grid-cols-3 items-start gap-3">
                <div className="space-y-2">
                  <Label className="whitespace-nowrap">Valor (R$)</Label>
                  <Input type="number" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0,00" />
                </div>
                <div className="space-y-2">
                  <Label className="whitespace-nowrap">Pagamento</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="whitespace-nowrap">Status</Label>
                  <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pendente">A receber</SelectItem>
                      <SelectItem value="pago">Pago</SelectItem>
                      <SelectItem value="plano_saude">Plano de Saúde</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="createFinancial"
                  checked={createFinancial}
                  onCheckedChange={(v) => setCreateFinancial(!!v)}
                  className="data-[state=checked]:border-emerald-500 data-[state=checked]:bg-emerald-500 data-[state=checked]:text-white"
                />
                <Label htmlFor="createFinancial" className="text-sm font-normal">Criar lançamento no financeiro</Label>
              </div>
            </div>
          </div>

          {/* Summary sidebar */}
          <Card className="hidden md:block h-fit sticky top-0">
            <CardContent className="p-4 space-y-3">
              <h4 className="font-semibold text-sm">📋 Resumo</h4>
              <div className="space-y-2 text-sm">
                <div><span className="text-muted-foreground">Paciente:</span> <span className="font-medium">{selectedPatient?.full_name || "-"}</span></div>
                <div><span className="text-muted-foreground">Data:</span> <span className="font-medium">{date ? format(date, "dd/MM/yyyy") : "-"} às {time}</span></div>
                <div><span className="text-muted-foreground">Duração:</span> <span className="font-medium">{DURATIONS.find((d) => d.value === duration)?.label}</span></div>
                <div><span className="text-muted-foreground">Profissional:</span> <span className="font-medium">{professionals.find((p) => p.id === professionalId)?.name || "-"}</span></div>
                <div><span className="text-muted-foreground">Tipo:</span> <span className="font-medium">{appointmentType}</span></div>
                {value && <div><span className="text-muted-foreground">Valor:</span> <span className="font-medium">R$ {parseFloat(value).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span></div>}
              </div>
            </CardContent>
          </Card>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!selectedPatient || !date || createConsultation.isPending}>
            {createConsultation.isPending ? "Agendando..." : "Agendar Consulta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default NovaConsultaDialog;
