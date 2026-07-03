import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";
import { useCreateProfessional, useUpdateProfessional, useCreateRegistration } from "@/hooks/useProfessionals";
import type { ProfessionalRow } from "@/hooks/useProfessionals";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  professional?: ProfessionalRow | null;
}

const PROFESSIONAL_TYPES = [
  { value: "doctor", label: "Médico" },
  { value: "dentist", label: "Dentista" },
  { value: "physiotherapist", label: "Fisioterapeuta" },
  { value: "psychologist", label: "Psicólogo" },
  { value: "nutritionist", label: "Nutricionista" },
  { value: "nurse", label: "Enfermeiro" },
  { value: "other", label: "Outro" },
];

const COUNCILS = ["CRM", "CRO", "CREFITO", "CRP", "CRN", "COREN", "Outro"];

const DAYS = [
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
];

const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

const ProfessionalFormDialog = ({ open, onOpenChange, professional }: Props) => {
  const { profile } = useAuth();
  const createMutation = useCreateProfessional();
  const updateMutation = useUpdateProfessional();
  const createRegMutation = useCreateRegistration();
  const isEditing = !!professional;

  const [tab, setTab] = useState("personal");
  const [form, setForm] = useState({
    name: professional?.name || "",
    cpf: professional?.cpf || "",
    rg: professional?.rg || "",
    birth_date: professional?.birth_date || "",
    gender: professional?.gender || "",
    marital_status: professional?.marital_status || "",
    phone_primary: professional?.phone_primary || "",
    phone_secondary: professional?.phone_secondary || "",
    email_personal: professional?.email_personal || "",
    email_professional: professional?.email_professional || "",
    professional_type: professional?.professional_type || "doctor",
    specialty: professional?.specialty || "",
    primary_specialty: professional?.primary_specialty || "",
    biography: professional?.biography || "",
    color_hex: professional?.color_hex || "#3B82F6",
    default_appointment_duration: professional?.default_appointment_duration || 60,
    appointments_interval: professional?.appointments_interval || 0,
    daily_appointment_limit: professional?.daily_appointment_limit || "",
    default_price: professional?.default_price || 0,
    employment_type: professional?.employment_type || "",
    payment_model: professional?.payment_model || "",
    payment_percentage: professional?.payment_percentage || "",
    payment_fixed_amount: professional?.payment_fixed_amount || "",
    payment_monthly_salary: professional?.payment_monthly_salary || "",
    payment_room_rental: professional?.payment_room_rental || "",
    payment_notes: professional?.payment_notes || "",
    accepts_private: professional?.accepts_private ?? true,
    accepts_insurance: professional?.accepts_insurance ?? false,
    internal_notes: professional?.internal_notes || "",
    started_at: professional?.started_at || "",
  });

  const [reg, setReg] = useState({ council: "CRM", registration_number: "", state: "SP", rqe: "" });

  const [schedules, setSchedules] = useState<Record<number, { working: boolean; start: string; end: string; breakStart: string; breakEnd: string }>>(
    Object.fromEntries(DAYS.map(d => [d.value, { working: false, start: "08:00", end: "17:00", breakStart: "12:00", breakEnd: "13:00" }]))
  );

  const update = (field: string, value: unknown) => setForm(prev => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.name.trim()) return;
    const clinicId = profile?.clinic_id;
    if (!clinicId) return;

    const payload: Record<string, unknown> = {
      clinic_id: clinicId,
      name: form.name,
      full_name: form.name,
      cpf: form.cpf || null,
      rg: form.rg || null,
      birth_date: form.birth_date || null,
      gender: form.gender || null,
      marital_status: form.marital_status || null,
      phone_primary: form.phone_primary || null,
      phone_secondary: form.phone_secondary || null,
      email_personal: form.email_personal || null,
      email_professional: form.email_professional || null,
      professional_type: form.professional_type,
      specialty: form.specialty || form.primary_specialty || null,
      primary_specialty: form.primary_specialty || form.specialty || null,
      biography: form.biography || null,
      color_hex: form.color_hex,
      default_appointment_duration: form.default_appointment_duration,
      appointments_interval: form.appointments_interval,
      daily_appointment_limit: form.daily_appointment_limit ? Number(form.daily_appointment_limit) : null,
      default_price: Number(form.default_price) || 0,
      employment_type: form.employment_type || null,
      payment_model: form.payment_model || null,
      payment_percentage: form.payment_percentage ? Number(form.payment_percentage) : null,
      payment_fixed_amount: form.payment_fixed_amount ? Number(form.payment_fixed_amount) : null,
      payment_monthly_salary: form.payment_monthly_salary ? Number(form.payment_monthly_salary) : null,
      payment_room_rental: form.payment_room_rental ? Number(form.payment_room_rental) : null,
      payment_notes: form.payment_notes || null,
      accepts_private: form.accepts_private,
      accepts_insurance: form.accepts_insurance,
      internal_notes: form.internal_notes || null,
      started_at: form.started_at || null,
    };

    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: professional.id, ...payload });
      } else {
        const result = await createMutation.mutateAsync(payload);
        // Save registration if provided
        if (reg.registration_number && result?.id) {
          await createRegMutation.mutateAsync({
            professional_id: result.id,
            clinic_id: clinicId,
            council: reg.council,
            registration_number: reg.registration_number,
            state: reg.state,
            rqe: reg.rqe || null,
            is_primary: true,
          });
        }
      }
      onOpenChange(false);
    } catch {
      // handled by mutation
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Profissional" : "Cadastrar Novo Profissional"}</DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="personal">Pessoal</TabsTrigger>
            <TabsTrigger value="contact">Contato</TabsTrigger>
            <TabsTrigger value="professional">Profissional</TabsTrigger>
            <TabsTrigger value="schedule">Horários</TabsTrigger>
            <TabsTrigger value="financial">Valores</TabsTrigger>
            <TabsTrigger value="additional">Adicional</TabsTrigger>
          </TabsList>

          <TabsContent value="personal" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label>Nome Completo *</Label>
                <Input value={form.name} onChange={e => update("name", e.target.value)} placeholder="Nome completo do profissional" />
              </div>
              <div>
                <Label>CPF</Label>
                <Input value={form.cpf} onChange={e => update("cpf", e.target.value)} placeholder="000.000.000-00" />
              </div>
              <div>
                <Label>RG</Label>
                <Input value={form.rg} onChange={e => update("rg", e.target.value)} />
              </div>
              <div>
                <Label>Data de Nascimento</Label>
                <Input type="date" value={form.birth_date} onChange={e => update("birth_date", e.target.value)} />
              </div>
              <div>
                <Label>Gênero</Label>
                <Select value={form.gender} onValueChange={v => update("gender", v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="masculino">Masculino</SelectItem>
                    <SelectItem value="feminino">Feminino</SelectItem>
                    <SelectItem value="outro">Outro</SelectItem>
                    <SelectItem value="nao_informado">Não informado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Estado Civil</Label>
                <Select value={form.marital_status} onValueChange={v => update("marital_status", v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="solteiro">Solteiro(a)</SelectItem>
                    <SelectItem value="casado">Casado(a)</SelectItem>
                    <SelectItem value="divorciado">Divorciado(a)</SelectItem>
                    <SelectItem value="viuvo">Viúvo(a)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="contact" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Telefone Principal</Label>
                <Input value={form.phone_primary} onChange={e => update("phone_primary", e.target.value)} placeholder="(00) 00000-0000" />
              </div>
              <div>
                <Label>Telefone Secundário</Label>
                <Input value={form.phone_secondary} onChange={e => update("phone_secondary", e.target.value)} />
              </div>
              <div>
                <Label>Email Pessoal</Label>
                <Input type="email" value={form.email_personal} onChange={e => update("email_personal", e.target.value)} />
              </div>
              <div>
                <Label>Email Profissional</Label>
                <Input type="email" value={form.email_professional} onChange={e => update("email_professional", e.target.value)} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="professional" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Tipo de Profissional *</Label>
                <Select value={form.professional_type} onValueChange={v => update("professional_type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROFESSIONAL_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Especialidade Principal</Label>
                <Input value={form.specialty} onChange={e => update("specialty", e.target.value)} placeholder="Ex: Cardiologia" />
              </div>
            </div>

            {!isEditing && (
              <div className="rounded-lg border p-4 space-y-3">
                <h4 className="font-medium text-sm">Registro Profissional</h4>
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <Label>Conselho</Label>
                    <Select value={reg.council} onValueChange={v => setReg(p => ({ ...p, council: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {COUNCILS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Número</Label>
                    <Input value={reg.registration_number} onChange={e => setReg(p => ({ ...p, registration_number: e.target.value }))} placeholder="12345" />
                  </div>
                  <div>
                    <Label>UF</Label>
                    <Select value={reg.state} onValueChange={v => setReg(p => ({ ...p, state: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{UFS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>RQE</Label>
                    <Input value={reg.rqe} onChange={e => setReg(p => ({ ...p, rqe: e.target.value }))} placeholder="Opcional" />
                  </div>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="schedule" className="space-y-4 mt-4">
            <div>
              <Label>Cor da Agenda</Label>
              <div className="flex items-center gap-2 mt-1">
                <input type="color" value={form.color_hex} onChange={e => update("color_hex", e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
                <span className="text-sm text-muted-foreground">{form.color_hex}</span>
              </div>
            </div>

            <div className="space-y-2">
              {DAYS.map(day => {
                const s = schedules[day.value];
                return (
                  <div key={day.value} className="flex items-center gap-3 rounded-lg border p-3">
                    <Checkbox checked={s.working} onCheckedChange={v => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], working: !!v } }))} />
                    <span className="w-32 text-sm font-medium">{day.label}</span>
                    {s.working && (
                      <div className="flex items-center gap-2 text-sm">
                        <Input type="time" value={s.start} className="w-28 h-8" onChange={e => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], start: e.target.value } }))} />
                        <span>às</span>
                        <Input type="time" value={s.end} className="w-28 h-8" onChange={e => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], end: e.target.value } }))} />
                        <span className="text-muted-foreground ml-2">Intervalo:</span>
                        <Input type="time" value={s.breakStart} className="w-28 h-8" onChange={e => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], breakStart: e.target.value } }))} />
                        <span>-</span>
                        <Input type="time" value={s.breakEnd} className="w-28 h-8" onChange={e => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], breakEnd: e.target.value } }))} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Duração Padrão (min)</Label>
                <Select value={String(form.default_appointment_duration)} onValueChange={v => update("default_appointment_duration", Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[15, 30, 45, 60, 90].map(m => <SelectItem key={m} value={String(m)}>{m} min</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Intervalo Entre Consultas (min)</Label>
                <Select value={String(form.appointments_interval)} onValueChange={v => update("appointments_interval", Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[0, 5, 10, 15, 30].map(m => <SelectItem key={m} value={String(m)}>{m} min</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Limite Diário</Label>
                <Input type="number" value={form.daily_appointment_limit} onChange={e => update("daily_appointment_limit", e.target.value)} placeholder="Ilimitado" />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="financial" className="space-y-4 mt-4">
            <div>
              <Label>Valor da Consulta (R$) *</Label>
              <Input type="number" step="0.01" value={form.default_price} onChange={e => update("default_price", e.target.value)} />
            </div>

            <div className="space-y-3 rounded-lg border p-4">
              <h4 className="font-medium text-sm">Repasse ao Profissional</h4>
              <div>
                <Label>Tipo de Vínculo</Label>
                <Select value={form.employment_type} onValueChange={v => update("employment_type", v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="employee">Funcionário (CLT)</SelectItem>
                    <SelectItem value="autonomous">Autônomo (RPA)</SelectItem>
                    <SelectItem value="legal_entity">Pessoa Jurídica (PJ)</SelectItem>
                    <SelectItem value="partner">Sócio</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Modelo de Repasse</Label>
                <Select value={form.payment_model} onValueChange={v => update("payment_model", v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentual sobre consultas</SelectItem>
                    <SelectItem value="fixed_per_appointment">Valor fixo por consulta</SelectItem>
                    <SelectItem value="monthly_salary">Salário fixo mensal</SelectItem>
                    <SelectItem value="room_rental">Aluguel de sala</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {form.payment_model === "percentage" && (
                <div>
                  <Label>Percentual (%)</Label>
                  <Input type="number" step="0.01" value={form.payment_percentage} onChange={e => update("payment_percentage", e.target.value)} placeholder="60" />
                </div>
              )}
              {form.payment_model === "fixed_per_appointment" && (
                <div>
                  <Label>Valor por Consulta (R$)</Label>
                  <Input type="number" step="0.01" value={form.payment_fixed_amount} onChange={e => update("payment_fixed_amount", e.target.value)} />
                </div>
              )}
              {form.payment_model === "monthly_salary" && (
                <div>
                  <Label>Salário Mensal (R$)</Label>
                  <Input type="number" step="0.01" value={form.payment_monthly_salary} onChange={e => update("payment_monthly_salary", e.target.value)} />
                </div>
              )}
              {form.payment_model === "room_rental" && (
                <div>
                  <Label>Aluguel Mensal (R$)</Label>
                  <Input type="number" step="0.01" value={form.payment_room_rental} onChange={e => update("payment_room_rental", e.target.value)} />
                </div>
              )}

              <div>
                <Label>Observações sobre pagamento</Label>
                <Textarea value={form.payment_notes} onChange={e => update("payment_notes", e.target.value)} rows={2} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="additional" className="space-y-4 mt-4">
            <div>
              <Label>Biografia Profissional</Label>
              <Textarea value={form.biography} onChange={e => update("biography", e.target.value)} rows={4} placeholder="Descrição do profissional..." />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox checked={form.accepts_private} onCheckedChange={v => update("accepts_private", !!v)} />
                <Label>Atende particular</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox checked={form.accepts_insurance} onCheckedChange={v => update("accepts_insurance", !!v)} />
                <Label>Atende convênios</Label>
              </div>
            </div>
            <div>
              <Label>Observações Internas</Label>
              <Textarea value={form.internal_notes} onChange={e => update("internal_notes", e.target.value)} rows={2} placeholder="Notas visíveis apenas para gestão" />
            </div>
            <div>
              <Label>Data de Início na Clínica</Label>
              <Input type="date" value={form.started_at} onChange={e => update("started_at", e.target.value)} />
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={isPending || !form.name.trim()}>
            {isPending ? "Salvando..." : isEditing ? "Salvar Alterações" : "Cadastrar Profissional"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProfessionalFormDialog;
