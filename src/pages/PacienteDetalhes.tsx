import { useState, lazy, Suspense } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  Edit,
  Plus,
  Mail,
  Shield,
  MessageCircle,
  MoreVertical,
  Loader2,
  MapPin,
  Phone as PhoneIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";
import { usePatient } from "@/hooks/usePatients";
import { formatCPF, formatPhone, calculateAge } from "@/utils/formatters";
import { waMeUrl } from "@/lib/whatsapp";
import PatientAvatar from "@/components/patients/PatientAvatar";
import { GENDER_OPTIONS } from "@/utils/validators";
import PatientFormDialog from "@/components/patients/PatientFormDialog";
import ConsultaFormDialog from "@/components/patients/ConsultaFormDialog";
import DadosCadastraisTab from "@/components/patients/tabs/DadosCadastraisTab";
import PlanoSaudeTab from "@/components/patients/tabs/PlanoSaudeTab";
import AnamneseTab from "@/components/patients/tabs/AnamneseTab";
import ConsultasTab from "@/components/patients/tabs/ConsultasTab";
import ExamesTab from "@/components/patients/tabs/ExamesTab";
import PrescricoesTab from "@/components/patients/tabs/PrescricoesTab";
import AgendamentosTab from "@/components/patients/tabs/AgendamentosTab";
import LinhaDoTempoTab from "@/components/patients/tabs/LinhaDoTempoTab";

// Lazy load aesthetic features into separate chunks
const ProtocoloFacialTab = lazy(() => import("@/components/patients/tabs/ProtocoloFacialTab"));
const GaleriaTab = lazy(() => import("@/components/patients/tabs/GaleriaTab"));
const ConsentimentosTab = lazy(() => import("@/components/patients/tabs/ConsentimentosTab"));

const LazyTabFallback = () => (
  <div className="flex justify-center py-12">
    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
  </div>
);

// Abas da ficha — value (deep-link ?tab=) + rótulo.
const TABS = [
  { value: "cadastrais", label: "Informações" },
  { value: "timeline", label: "Linha do tempo" },
  { value: "plano", label: "Plano de Saúde" },
  { value: "anamnese", label: "Anamnese" },
  { value: "protocolo_facial", label: "Protocolo Facial" },
  { value: "consultas", label: "Consultas" },
  { value: "galeria", label: "Galeria" },
  { value: "exames", label: "Exames" },
  { value: "consentimentos", label: "Consentimentos" },
  { value: "prescricoes", label: "Prescrições" },
  { value: "agendamentos", label: "Agendamentos" },
] as const;

const VALID_TABS = TABS.map((t) => t.value) as string[];

const PacienteDetalhes = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: patient, isLoading } = usePatient(id);
  const [editOpen, setEditOpen] = useState(false);
  const [consultaOpen, setConsultaOpen] = useState(false);

  const urlTab = searchParams.get("tab");
  const tab = urlTab && VALID_TABS.includes(urlTab) ? urlTab : "cadastrais";
  const setTab = (value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", value);
    setSearchParams(next, { replace: true });
  };

  if (isLoading)
    return (
      <div className="flex justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );

  if (!patient)
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Paciente não encontrado.</p>
        <Button variant="link" onClick={() => navigate("/pacientes")}>
          Voltar para lista
        </Button>
      </div>
    );

  const age = calculateAge(patient.date_of_birth);
  const genderLabel = GENDER_OPTIONS.find((g) => g.value === patient.gender)?.label;
  const whatsappLink = waMeUrl(patient.phone);
  const cityLine = [patient.city, patient.state].filter(Boolean).join("/");

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink onClick={() => navigate("/pacientes")} className="cursor-pointer">
              Pacientes
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{patient.full_name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <Tabs
        value={tab}
        onValueChange={setTab}
        orientation="vertical"
        className="flex flex-col gap-4 lg:flex-row lg:items-start"
      >
        {/* ── Sidebar esquerda (ref Clínica Experts) ── */}
        <aside className="card-premium w-full shrink-0 p-5 lg:w-[300px] lg:sticky lg:top-4">
          <div className="flex flex-col items-center text-center">
            <PatientAvatar
              patientId={patient.id}
              clinicId={patient.clinic_id}
              photoUrl={patient.photo_url ?? null}
              fullName={patient.full_name}
              size="xl"
              editable
            />
            <h1 className="mt-3 font-display text-lg font-bold leading-tight">
              {patient.full_name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {genderLabel}
              {age !== null && genderLabel && " • "}
              {age !== null && `${age} anos`}
            </p>
            {patient.phone && (
              <p className="text-sm tabular-nums text-muted-foreground">
                {formatPhone(patient.phone)}
              </p>
            )}
            <Badge
              variant={patient.status === "ativo" ? "default" : "secondary"}
              className="mt-2"
            >
              {patient.status === "ativo" ? "Ativo" : "Inativo"}
            </Badge>
          </div>

          {/* Ações: Enviar mensagem (WhatsApp) + ⋮ */}
          <div className="mt-4 flex items-center gap-2">
            {whatsappLink ? (
              <Button
                asChild
                className="flex-1 gap-2 bg-emerald-500 text-white hover:bg-emerald-600"
              >
                <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  Enviar mensagem
                </a>
              </Button>
            ) : (
              <Button className="flex-1 gap-2" disabled variant="secondary">
                <MessageCircle className="h-4 w-4" />
                Sem telefone
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Mais ações">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <Edit className="mr-2 h-4 w-4" /> Editar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setConsultaOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" /> Nova consulta
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Resumo rápido */}
          <div className="mt-4 space-y-2 border-t border-border/60 pt-4 text-sm">
            {patient.email && (
              <a
                href={`mailto:${patient.email}`}
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{patient.email}</span>
              </a>
            )}
            {patient.cpf && (
              <p className="flex items-center gap-2 text-muted-foreground">
                <PhoneIcon className="h-3.5 w-3.5 shrink-0 opacity-0" />
                <span className="font-mono text-xs tabular-nums">CPF {formatCPF(patient.cpf)}</span>
              </p>
            )}
            {cityLine && (
              <p className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {cityLine}
              </p>
            )}
            {patient.insurance_name && (
              <p className="flex items-center gap-2 text-primary">
                <Shield className="h-3.5 w-3.5 shrink-0" />
                {patient.insurance_name}
              </p>
            )}
          </div>

          {/* Abas verticais */}
          <TabsList className="mt-4 flex h-auto w-full flex-col gap-1 border-t border-border/60 bg-transparent p-0 pt-4">
            {TABS.map((t) => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className={cn(
                  "w-full justify-start rounded-lg px-3 py-2 text-sm text-muted-foreground",
                  "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm",
                  "hover:bg-muted/60 data-[state=active]:hover:bg-primary",
                )}
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </aside>

        {/* ── Conteúdo à direita ── */}
        <div className="min-w-0 flex-1">
          <div className="card-premium p-5">
            <TabsContent value="cadastrais" className="mt-0">
              <DadosCadastraisTab patient={patient} />
            </TabsContent>
            <TabsContent value="timeline" className="mt-0">
              <LinhaDoTempoTab patient={patient} />
            </TabsContent>
            <TabsContent value="plano" className="mt-0">
              <PlanoSaudeTab patient={patient} />
            </TabsContent>
            <TabsContent value="anamnese" className="mt-0">
              <AnamneseTab patient={patient} />
            </TabsContent>
            <TabsContent value="protocolo_facial" className="mt-0">
              <Suspense fallback={<LazyTabFallback />}>
                <ProtocoloFacialTab patient={patient} />
              </Suspense>
            </TabsContent>
            <TabsContent value="consultas" className="mt-0">
              <ConsultasTab patient={patient} onNewConsulta={() => setConsultaOpen(true)} />
            </TabsContent>
            <TabsContent value="galeria" className="mt-0">
              <Suspense fallback={<LazyTabFallback />}>
                <GaleriaTab patient={patient} />
              </Suspense>
            </TabsContent>
            <TabsContent value="exames" className="mt-0">
              <ExamesTab patient={patient} />
            </TabsContent>
            <TabsContent value="consentimentos" className="mt-0">
              <Suspense fallback={<LazyTabFallback />}>
                <ConsentimentosTab patient={patient} />
              </Suspense>
            </TabsContent>
            <TabsContent value="prescricoes" className="mt-0">
              <PrescricoesTab patient={patient} />
            </TabsContent>
            <TabsContent value="agendamentos" className="mt-0">
              <AgendamentosTab patient={patient} />
            </TabsContent>
          </div>
        </div>
      </Tabs>

      <PatientFormDialog open={editOpen} onOpenChange={setEditOpen} patient={patient} />
      <ConsultaFormDialog open={consultaOpen} onOpenChange={setConsultaOpen} patient={patient} />
    </div>
  );
};

export default PacienteDetalhes;
