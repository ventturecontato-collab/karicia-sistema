import { useState, useMemo, useEffect } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

import { CalendarIcon, Search, Clock, User, CalendarPlus, Ban, Bell, CalendarRange } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { usePatients } from "@/hooks/usePatients";
import {
  useCreateAppointment,
  useActiveProfessionals,
  useConflictCheck,
  KIND_LABELS,
  type AppointmentKind,
} from "@/hooks/useAppointments";
import { useAgendaSettings } from "@/hooks/useAgendaSettings";
import { ConflictAlert } from "@/components/agenda/ConflictAlert";
import { toast } from "sonner";

/** Tipos de item do calendário com ícone (FAB / seletor no topo do form). */
const KIND_OPTIONS: { value: AppointmentKind; label: string; icon: typeof CalendarPlus }[] = [
  { value: "appointment", label: KIND_LABELS.appointment, icon: CalendarPlus },
  { value: "block", label: KIND_LABELS.block, icon: Ban },
  { value: "reminder", label: KIND_LABELS.reminder, icon: Bell },
  { value: "event", label: KIND_LABELS.event, icon: CalendarRange },
];

/** Gera os horários de 07:00 a 20:00 no intervalo configurado (15/30/60min). */
function buildTimeSlots(intervalMin: number): string[] {
  const slots: string[] = [];
  const step = [15, 30, 60].includes(intervalMin) ? intervalMin : 15;
  for (let mins = 7 * 60; mins <= 20 * 60; mins += step) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return slots;
}

const DURATIONS = [
  { value: "15", label: "15 min" },
  { value: "30", label: "30 min" },
  { value: "45", label: "45 min" },
  { value: "60", label: "1 hora" },
  { value: "90", label: "1h 30min" },
  { value: "120", label: "2 horas" },
];

const APPOINTMENT_TYPES = [
  "Consulta",
  "Retorno",
  "Exame",
  "Procedimento",
  "Avaliação",
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDate?: Date;
  /** Tipo inicial — o FAB abre o form já no tipo escolhido. */
  initialKind?: AppointmentKind;
}

export function AppointmentFormDialog({ open, onOpenChange, initialDate, initialKind }: Props) {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const { data: professionals = [] } = useActiveProfessionals();
  const { data: agendaSettings } = useAgendaSettings();
  const createMut = useCreateAppointment();

  const timeSlots = useMemo(
    () => buildTimeSlots(agendaSettings?.slotInterval ?? 15),
    [agendaSettings?.slotInterval],
  );

  // Form state
  const [kind, setKind] = useState<AppointmentKind>(initialKind ?? "appointment");
  const [title, setTitle] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [date, setDate] = useState<Date | undefined>(initialDate || new Date());
  const [time, setTime] = useState<string>("08:00");
  const [duration, setDuration] = useState<string>("30");
  const [professionalId, setProfessionalId] = useState<string>("");
  const [appointmentType, setAppointmentType] = useState<string>("Consulta");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<string>("agendada");
  const [internalNotes, setInternalNotes] = useState("");
  const [calOpen, setCalOpen] = useState(false);
  const [acknowledgedConflict, setAcknowledgedConflict] = useState(false);

  const isAppointment = kind === "appointment";

  // Sincroniza o tipo quando o dialog abre vindo do FAB (initialKind).
  useEffect(() => {
    if (open) setKind(initialKind ?? "appointment");
  }, [open, initialKind]);

  // Merge de tipos default + custom salvos no localStorage da clinica
  // (cresce com o uso — quando user digita "Botox" uma vez, vira sugestao)
  const savedTypes = useMemo(() => {
    if (!clinicId) return [] as string[];
    try {
      const raw = localStorage.getItem(`venttture_apt_types_${clinicId}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  }, [clinicId, open]);
  const suggestedTypes = useMemo(() => {
    const set = new Set<string>([...APPOINTMENT_TYPES, ...savedTypes]);
    return Array.from(set);
  }, [savedTypes]);

  const { data: patientsResult } = usePatients(patientSearch);
  const patients = patientsResult?.data ?? [];
  const selectedPatient = patients.find((p) => p.id === selectedPatientId);

  const dateStr = date ? format(date, "yyyy-MM-dd") : undefined;
  const conflictResult = useConflictCheck(
    professionalId || undefined,
    dateStr,
    time,
    parseInt(duration)
  );

  // Reset acknowledge when key fields change
  useEffect(() => {
    setAcknowledgedConflict(false);
  }, [time, professionalId, date, duration]);

  const hasIdentifier = !!(title.trim() || selectedPatientId || reason.trim());
  const canSubmit = (() => {
    if (!date || !time || createMut.isPending) return false;
    if (!hasIdentifier) return false;
    if (conflictResult.exceedsMaxOverlap) return false;
    if (conflictResult.hasConflict && !acknowledgedConflict) return false;
    return true;
  })();

  const endTime = useMemo(() => {
    if (!time || !duration) return "";
    const [h, m] = time.split(":").map(Number);
    const totalMin = h * 60 + m + parseInt(duration);
    const eh = Math.floor(totalMin / 60);
    const em = totalMin % 60;
    return `${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`;
  }, [time, duration]);

  const resetForm = () => {
    setKind("appointment");
    setTitle("");
    setPatientSearch("");
    setSelectedPatientId(null);
    setDate(new Date());
    setTime("08:00");
    setDuration("30");
    setProfessionalId("");
    setAppointmentType("Consulta");
    setReason("");
    setStatus("agendada");
    setInternalNotes("");
  };

  const handleSubmit = async () => {
    if (!clinicId || !date || !time) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }
    if (!hasIdentifier) {
      toast.error("Informe um título, selecione um paciente ou preencha o motivo");
      return;
    }

    const [h, m] = time.split(":").map(Number);
    const apptDate = new Date(date);
    apptDate.setHours(h, m, 0, 0);

    // Auto-titulo quando user nao digitou. Para agendamento: tipo + paciente/motivo.
    // Para bloqueio/lembrete/evento: rótulo do tipo + motivo.
    const resolvedTitle = title.trim()
      || (isAppointment
        ? (selectedPatient
            ? `${appointmentType} - ${selectedPatient.full_name}`
            : reason.trim()
              ? `${appointmentType} - ${reason.trim().slice(0, 60)}`
              : undefined)
        : (reason.trim()
            ? `${KIND_LABELS[kind]} - ${reason.trim().slice(0, 60)}`
            : KIND_LABELS[kind]));

    // Salva o tipo custom no localStorage pra sugerir da proxima vez (só agendamento)
    if (isAppointment) {
      try {
        const key = `venttture_apt_types_${clinicId}`;
        const saved = JSON.parse(localStorage.getItem(key) || "[]") as string[];
        const trimmedType = appointmentType.trim();
        if (trimmedType && !saved.includes(trimmedType)) {
          const next = [trimmedType, ...saved].slice(0, 20);
          localStorage.setItem(key, JSON.stringify(next));
        }
      } catch { /* ignore */ }
    }

    await createMut.mutateAsync({
      clinic_id: clinicId,
      kind,
      // Paciente, tipo de consulta e status só fazem sentido em agendamento.
      patient_id: isAppointment ? selectedPatientId || undefined : undefined,
      professional_id: professionalId || undefined,
      date: apptDate.toISOString(),
      duration_minutes: parseInt(duration),
      status: isAppointment ? status : "agendada",
      title: resolvedTitle,
      appointment_type: isAppointment ? appointmentType.trim() || undefined : undefined,
      reason: reason || undefined,
      internal_notes: internalNotes || undefined,
    });

    resetForm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isAppointment ? "Novo Agendamento" : `Novo ${KIND_LABELS[kind]}`}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Seletor de tipo de item */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KIND_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = kind === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setKind(opt.value)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary/5 text-primary ring-1 ring-primary/30"
                      : "border-border text-muted-foreground hover:border-border hover:bg-muted/40",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Título do evento <span className="text-muted-foreground normal-case font-normal">(aparece no calendário)</span>
            </Label>
            <Input
              placeholder="Ex: Avaliação Maria Silva, Bloqueio 14h-16h, Reunião equipe..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Patient section — só para agendamento de paciente */}
          {isAppointment && (
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Paciente
            </Label>
            {selectedPatient ? (
              <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{selectedPatient.full_name}</p>
                  <p className="text-xs text-muted-foreground">{selectedPatient.phone || "Sem telefone"}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    setSelectedPatientId(null);
                    setPatientSearch("");
                  }}
                >
                  Trocar
                </Button>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Buscar paciente por nome, CPF ou telefone..."
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    className="pl-8 h-9 text-sm"
                  />
                </div>
                {patientSearch.length >= 2 && (
                  <div className="border rounded-lg max-h-40 overflow-y-auto divide-y">
                    {patients.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-3">
                        Nenhum paciente encontrado
                      </p>
                    ) : (
                      patients.slice(0, 8).map((p) => (
                        <button
                          key={p.id}
                          className="w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors flex items-center gap-2"
                          onClick={() => {
                            setSelectedPatientId(p.id);
                            setPatientSearch("");
                          }}
                        >
                          <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <User className="h-3 w-3 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">{p.full_name}</p>
                            <p className="text-[10px] text-muted-foreground">{p.phone || p.cpf || ""}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          {/* Date & Time */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Data e Horário *
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Popover open={calOpen} onOpenChange={setCalOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("justify-start text-left text-sm h-9", !date && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {date ? format(date, "dd/MM/yyyy") : "Data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => { setDate(d); setCalOpen(false); }}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>

              <Select value={time} onValueChange={setTime}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Horário" />
                </SelectTrigger>
                <SelectContent className="max-h-48">
                  {timeSlots.map((t) => (
                    <SelectItem key={t} value={t} className="text-sm">{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Duração" />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d.value} value={d.value} className="text-sm">{d.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {endTime && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {time} — {endTime}
              </p>
            )}
          </div>

          {/* Conflict alert */}
          <ConflictAlert
            hasConflict={conflictResult.hasConflict}
            conflicts={conflictResult.conflicts}
            suggestions={conflictResult.suggestions}
            isOutsideWorkingHours={conflictResult.isOutsideWorkingHours}
            overlapCount={conflictResult.overlapCount}
            exceedsMaxOverlap={conflictResult.exceedsMaxOverlap}
            acknowledged={acknowledgedConflict}
            onAcknowledgeChange={setAcknowledgedConflict}
            onSelectSuggestion={setTime}
          />

          {/* Professional */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Profissional
            </Label>
            <Select value={professionalId} onValueChange={setProfessionalId}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Selecione o profissional" />
              </SelectTrigger>
              <SelectContent>
                {professionals.map((p) => (
                  <SelectItem key={p.id} value={p.id} className="text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.color_hex || "#3B82F6" }}
                      />
                      {p.name}
                      {p.specialty && (
                        <span className="text-muted-foreground">· {p.specialty}</span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Details — tipo de consulta + status só para agendamento */}
          {isAppointment && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Tipo de consulta</Label>
              <Input
                list="appointment-types"
                value={appointmentType}
                onChange={(e) => setAppointmentType(e.target.value)}
                placeholder="Ex: Botox, Consulta, Retorno, Preenchimento..."
                className="h-9 text-sm"
              />
              <datalist id="appointment-types">
                {suggestedTypes.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Status inicial</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="agendada" className="text-sm">Agendada</SelectItem>
                  <SelectItem value="confirmada" className="text-sm">Confirmada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">
              {isAppointment ? "Motivo da consulta" : "Descrição / motivo"}
            </Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={isAppointment ? "Descreva o motivo da consulta..." : "Descreva o motivo deste item..."}
              className="min-h-[60px] text-sm resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Observações internas</Label>
            <Textarea
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Observações visíveis apenas para a equipe..."
              className="min-h-[60px] text-sm resize-none"
            />
          </div>

          {/* Summary card */}
          {selectedPatient && date && (
            <div className="p-3 rounded-lg bg-muted/30 border space-y-1 text-xs">
              <p className="font-semibold text-sm">Resumo</p>
              <p>📅 {format(date, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
              <p>🕐 {time} — {endTime} ({DURATIONS.find((d) => d.value === duration)?.label})</p>
              <p>👤 {selectedPatient.full_name}</p>
              {professionalId && (
                <p>👨‍⚕️ {professionals.find((p) => p.id === professionalId)?.name}</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={cn(conflictResult.hasConflict && acknowledgedConflict && "bg-orange-600 hover:bg-orange-700")}
          >
            {createMut.isPending ? "Salvando..." : conflictResult.hasConflict && acknowledgedConflict ? "⚠ Salvar com Conflito" : `Salvar ${KIND_LABELS[kind]}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
