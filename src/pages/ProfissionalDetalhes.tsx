import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Edit, CalendarDays, DollarSign, Settings, Plus, Trash2 } from "lucide-react";
import { useProfessional, useProfessionalRegistrations, useProfessionalSchedules, useScheduleBlocks, useDeleteScheduleBlock, useProfessionalStats } from "@/hooks/useProfessionals";
import ProfessionalFormDialog from "@/components/profissionais/ProfessionalFormDialog";
import ScheduleGrid from "@/components/profissionais/ScheduleGrid";
import ScheduleBlockDialog from "@/components/profissionais/ScheduleBlockDialog";
import ScheduleConfigDialog from "@/components/profissionais/ScheduleConfigDialog";
import RepasseCard from "@/components/profissionais/RepasseCard";
import ProfessionalStatsCards from "@/components/profissionais/ProfessionalStatsCards";
import DeactivateDialog from "@/components/profissionais/DeactivateDialog";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const BLOCK_TYPE_LABELS: Record<string, string> = {
  vacation: "Férias",
  conference: "Congresso",
  day_off: "Folga",
  sick_leave: "Doença",
  other: "Outro",
};

const fmt = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const ProfissionalDetalhes = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: professional, isLoading } = useProfessional(id);
  const { data: registrations = [] } = useProfessionalRegistrations(id);
  const { data: schedules = [] } = useProfessionalSchedules(id);
  const { data: blocks = [] } = useScheduleBlocks(id);
  const { data: stats } = useProfessionalStats(id);
  const deleteBlock = useDeleteScheduleBlock();

  const [editOpen, setEditOpen] = useState(false);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [scheduleConfigOpen, setScheduleConfigOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!professional) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Profissional não encontrado</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/profissionais")}>Voltar</Button>
      </div>
    );
  }

  const displayName = professional.full_name || professional.name;
  const initials = displayName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  const primaryReg = registrations.find(r => r.is_primary) || registrations[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/profissionais")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <Avatar className="h-16 w-16">
          <AvatarImage src={professional.photo_url || undefined} />
          <AvatarFallback className="text-lg font-semibold" style={{ backgroundColor: professional.color_hex || undefined }}>{initials}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-foreground">{displayName}</h1>
            <Badge variant={professional.is_active ? "default" : "secondary"}>{professional.is_active ? "Ativo" : "Inativo"}</Badge>
          </div>
          {primaryReg && <p className="text-sm text-muted-foreground">{primaryReg.council} {primaryReg.registration_number}-{primaryReg.state}</p>}
          {professional.specialty && <p className="text-sm text-muted-foreground">{professional.specialty}</p>}
        </div>
        <Button variant="outline" onClick={() => setEditOpen(true)}>
          <Edit className="mr-2 h-4 w-4" />Editar
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Visão Geral</TabsTrigger>
          <TabsTrigger value="schedule">Agenda e Horários</TabsTrigger>
          <TabsTrigger value="financial">Valores e Financeiro</TabsTrigger>
          <TabsTrigger value="settings">Configurações</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-6 mt-4">
          <ProfessionalStatsCards stats={stats} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Dados Pessoais</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {professional.cpf && <div className="flex justify-between"><span className="text-muted-foreground">CPF</span><span>{professional.cpf}</span></div>}
                {professional.birth_date && <div className="flex justify-between"><span className="text-muted-foreground">Nascimento</span><span>{format(new Date(professional.birth_date), "dd/MM/yyyy")}</span></div>}
                {professional.phone_primary && <div className="flex justify-between"><span className="text-muted-foreground">Telefone</span><span>{professional.phone_primary}</span></div>}
                {professional.email_professional && <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{professional.email_professional}</span></div>}
                {professional.started_at && <div className="flex justify-between"><span className="text-muted-foreground">Na clínica desde</span><span>{format(new Date(professional.started_at), "dd/MM/yyyy")}</span></div>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Dados Profissionais</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {registrations.map(r => (
                  <div key={r.id} className="flex justify-between">
                    <span className="text-muted-foreground">{r.council}</span>
                    <span>{r.registration_number}-{r.state}{r.rqe ? ` (RQE: ${r.rqe})` : ""}</span>
                  </div>
                ))}
                {professional.specialty && <div className="flex justify-between"><span className="text-muted-foreground">Especialidade</span><span>{professional.specialty}</span></div>}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Particular</span>
                  <span>{professional.accepts_private ? "Sim" : "Não"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Convênios</span>
                  <span>{professional.accepts_insurance ? "Sim" : "Não"}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {professional.biography && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Biografia</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground whitespace-pre-wrap">{professional.biography}</p></CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Schedule */}
        <TabsContent value="schedule" className="space-y-6 mt-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Horários de Atendimento</h3>
            <Button variant="outline" size="sm" onClick={() => setScheduleConfigOpen(true)}>
              <Settings className="mr-2 h-4 w-4" />Editar Horários
            </Button>
          </div>
          <ScheduleGrid schedules={schedules} />

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Configurações da Agenda</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Duração padrão</span><span>{professional.default_appointment_duration} min</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Intervalo entre consultas</span><span>{professional.appointments_interval} min</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Limite diário</span><span>{professional.daily_appointment_limit || "Ilimitado"}</span></div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Cor da agenda</span>
                <div className="flex items-center gap-2"><span className="h-4 w-4 rounded" style={{ backgroundColor: professional.color_hex || "#3B82F6" }} /><span>{professional.color_hex}</span></div>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Bloqueios de Agenda</h3>
            <Button variant="outline" size="sm" onClick={() => setBlockDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />Adicionar Bloqueio
            </Button>
          </div>

          {blocks.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nenhum bloqueio cadastrado</p>
          ) : (
            <div className="space-y-2">
              {blocks.map(b => (
                <div key={b.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="text-sm">
                    <span className="font-medium">{format(new Date(b.start_date), "dd/MM")} - {format(new Date(b.end_date), "dd/MM")}</span>
                    <span className="ml-2 text-muted-foreground">{BLOCK_TYPE_LABELS[b.block_type] || b.block_type}</span>
                    {b.reason && <span className="ml-2 text-muted-foreground">— {b.reason}</span>}
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => deleteBlock.mutate(b.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Financial */}
        <TabsContent value="financial" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Tabela de Valores</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Valor padrão</span>
                  <span className="font-semibold">{fmt(Number(professional.default_price) || 0)}</span>
                </div>
              </CardContent>
            </Card>

            <RepasseCard professional={professional} />
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Resumo do Mês</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Consultas realizadas</span><span className="font-medium">{stats?.consultations ?? 0}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Receita total</span><span className="font-medium">{fmt(stats?.revenue ?? 0)}</span></div>
              {professional.payment_model === "percentage" && professional.payment_percentage && (
                <>
                  <div className="flex justify-between"><span className="text-muted-foreground">Repasse ao profissional</span><span className="font-medium text-emerald-600">{fmt((stats?.revenue ?? 0) * Number(professional.payment_percentage) / 100)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Receita da clínica</span><span className="font-medium text-primary">{fmt((stats?.revenue ?? 0) * (1 - Number(professional.payment_percentage) / 100))}</span></div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings */}
        <TabsContent value="settings" className="space-y-6 mt-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Visibilidade</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Mostrar no site da clínica</Label>
                <Switch checked={professional.show_on_website} disabled />
              </div>
              <div className="flex items-center justify-between">
                <Label>Aceitar novos pacientes</Label>
                <Switch checked={professional.accepts_new_patients} disabled />
              </div>
              <div className="flex items-center justify-between">
                <Label>Permitir agendamento online</Label>
                <Switch checked={professional.allows_online_booking} disabled />
              </div>
            </CardContent>
          </Card>

          {professional.internal_notes && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Observações Internas</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground whitespace-pre-wrap">{professional.internal_notes}</p></CardContent>
            </Card>
          )}

          <Card className="border-destructive/30">
            <CardHeader className="pb-3"><CardTitle className="text-base text-destructive">Zona de Perigo</CardTitle></CardHeader>
            <CardContent>
              <Button variant="destructive" onClick={() => setDeactivateOpen(true)}>
                {professional.is_active ? "Desativar Profissional" : "Reativar Profissional"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <ProfessionalFormDialog open={editOpen} onOpenChange={setEditOpen} professional={professional} />
      {id && <ScheduleBlockDialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen} professionalId={id} />}
      {id && <ScheduleConfigDialog open={scheduleConfigOpen} onOpenChange={setScheduleConfigOpen} professionalId={id} existingSchedules={schedules} />}
      <DeactivateDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        professionalId={professional.id}
        professionalName={displayName}
        isActive={professional.is_active}
      />
    </div>
  );
};

export default ProfissionalDetalhes;
