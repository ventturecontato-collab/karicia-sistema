import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useCreatePatient, useUpdatePatient, type PatientRow } from "@/hooks/usePatients";
import { useConvenios } from "@/hooks/useConvenios";
import { formatCPF, formatPhone, formatCEP, unformat, calculateAge } from "@/utils/formatters";
import { validateCPF, BRAZILIAN_STATES, GENDER_OPTIONS, MARITAL_STATUS_OPTIONS, RELATIONSHIP_OPTIONS, PLAN_TYPES } from "@/utils/validators";
import { supabase } from "@/integrations/supabase/client";


const schema = z.object({
  full_name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres").max(100),
  cpf: z.string().refine((v) => !v || validateCPF(v), "CPF inválido").optional().or(z.literal("")),
  rg: z.string().optional().or(z.literal("")),
  date_of_birth: z.date().optional().nullable(),
  gender: z.string().optional().or(z.literal("")),
  marital_status: z.string().optional().or(z.literal("")),
  phone: z.string().min(10, "Telefone inválido").optional().or(z.literal("")),
  secondary_phone: z.string().optional().or(z.literal("")),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  cep: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  address_number: z.string().optional().or(z.literal("")),
  address_complement: z.string().optional().or(z.literal("")),
  neighborhood: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  state: z.string().optional().or(z.literal("")),
  emergency_name: z.string().optional().or(z.literal("")),
  emergency_relationship: z.string().optional().or(z.literal("")),
  emergency_phone: z.string().optional().or(z.literal("")),
  has_insurance: z.boolean().default(false),
  insurance_provider: z.string().optional().or(z.literal("")),
  insurance_card_number: z.string().optional().or(z.literal("")),
  insurance_expiry: z.date().optional().nullable(),
  insurance_plan_type: z.string().optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient?: PatientRow | null;
}

const PatientFormDialog = ({ open, onOpenChange, patient }: Props) => {
  const { profile } = useAuth();
  const createPatient = useCreatePatient();
  const updatePatient = useUpdatePatient();
  const isEditing = !!patient;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: "",
      cpf: "",
      rg: "",
      date_of_birth: null,
      gender: "",
      marital_status: "",
      phone: "",
      secondary_phone: "",
      email: "",
      cep: "",
      address: "",
      address_number: "",
      address_complement: "",
      neighborhood: "",
      city: "",
      state: "",
      emergency_name: "",
      emergency_relationship: "",
      emergency_phone: "",
      has_insurance: false,
      insurance_provider: "",
      insurance_card_number: "",
      insurance_expiry: null,
      insurance_plan_type: "",
    },
  });

  useEffect(() => {
    if (patient && open) {
      form.reset({
        full_name: patient.full_name,
        cpf: patient.cpf || "",
        rg: patient.rg || "",
        date_of_birth: patient.date_of_birth ? new Date(patient.date_of_birth) : null,
        gender: patient.gender || "",
        marital_status: patient.marital_status || "",
        phone: patient.phone || "",
        secondary_phone: patient.secondary_phone || "",
        email: patient.email || "",
        cep: patient.cep || "",
        address: patient.address || "",
        address_number: patient.address_number || "",
        address_complement: patient.address_complement || "",
        neighborhood: patient.neighborhood || "",
        city: patient.city || "",
        state: patient.state || "",
        has_insurance: !!patient.insurance_name,
        insurance_provider: patient.insurance_name || "",
        insurance_card_number: patient.insurance_number || "",
      });
    } else if (!patient && open) {
      form.reset();
    }
  }, [patient, open, form]);

  const watchCep = form.watch("cep");
  useEffect(() => {
    const cepDigits = unformat(watchCep || "");
    if (cepDigits.length === 8) {
      fetch(`https://viacep.com.br/ws/${cepDigits}/json/`)
        .then((r) => r.json())
        .then((data) => {
          if (!data.erro) {
            form.setValue("address", data.logradouro || "");
            form.setValue("neighborhood", data.bairro || "");
            form.setValue("city", data.localidade || "");
            form.setValue("state", data.uf || "");
          }
        })
        .catch(() => {});
    }
  }, [watchCep, form]);

  const dobValue = form.watch("date_of_birth");
  const age = dobValue ? calculateAge(dobValue.toISOString()) : null;

  const onSubmit = async (values: FormValues) => {
    if (!profile?.clinic_id) return;

    const patientData = {
      clinic_id: profile.clinic_id,
      full_name: values.full_name.trim(),
      cpf: unformat(values.cpf || "") || null,
      rg: values.rg || null,
      date_of_birth: values.date_of_birth ? format(values.date_of_birth, "yyyy-MM-dd") : null,
      gender: values.gender || null,
      marital_status: values.marital_status || null,
      phone: unformat(values.phone || "") || null,
      secondary_phone: unformat(values.secondary_phone || "") || null,
      email: values.email || null,
      cep: unformat(values.cep || "") || null,
      address: values.address || null,
      address_number: values.address_number || null,
      address_complement: values.address_complement || null,
      neighborhood: values.neighborhood || null,
      city: values.city || null,
      state: values.state || null,
      insurance_name: values.has_insurance ? values.insurance_provider || null : null,
      insurance_number: values.has_insurance ? values.insurance_card_number || null : null,
      notes: null,
      status: "ativo",
      photo_url: null,
    };

    try {
      if (isEditing) {
        await updatePatient.mutateAsync({ id: patient.id, ...patientData });
      } else {
        const result = await createPatient.mutateAsync(patientData);
        // Save emergency contact
        if (values.emergency_name && values.emergency_phone) {
          await supabase.from("emergency_contacts").insert({
            patient_id: result.id,
            clinic_id: profile.clinic_id,
            name: values.emergency_name,
            relationship: values.emergency_relationship || null,
            phone: unformat(values.emergency_phone),
          });
        }
        // Save insurance details
        if (values.has_insurance && values.insurance_provider) {
          await supabase.from("patient_insurance").insert({
            patient_id: result.id,
            clinic_id: profile.clinic_id,
            provider: values.insurance_provider,
            card_number: values.insurance_card_number || null,
            expiry_date: values.insurance_expiry ? format(values.insurance_expiry, "yyyy-MM-dd") : null,
            plan_type: values.insurance_plan_type || null,
          });
        }
      }
      onOpenChange(false);
    } catch {
      // errors handled by mutation
    }
  };

  const isSubmitting = createPatient.isPending || updatePatient.isPending;
  const hasInsurance = form.watch("has_insurance");
  const { data: convenios = [] } = useConvenios();
  const [providerOutro, setProviderOutro] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">{isEditing ? "Editar Paciente" : "Novo Paciente"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Tabs defaultValue="pessoais">
              <TabsList className="w-full grid grid-cols-4">
                <TabsTrigger value="pessoais">Dados Pessoais</TabsTrigger>
                <TabsTrigger value="contato">Contato</TabsTrigger>
                <TabsTrigger value="emergencia">Emergência</TabsTrigger>
                <TabsTrigger value="plano">Plano de Saúde</TabsTrigger>
              </TabsList>

              <TabsContent value="pessoais" className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="full_name" render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Nome completo *</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="cpf" render={({ field }) => (
                    <FormItem>
                      <FormLabel>CPF</FormLabel>
                      <FormControl><Input {...field} value={formatCPF(field.value || "")} onChange={(e) => field.onChange(e.target.value)} maxLength={14} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="rg" render={({ field }) => (
                    <FormItem>
                      <FormLabel>RG</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="date_of_birth" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de nascimento {age !== null && `(${age} anos)`}</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !field.value && "text-muted-foreground")}>
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {field.value ? format(field.value, "dd/MM/yyyy") : "Selecionar data"}
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={field.value || undefined} onSelect={field.onChange} locale={ptBR}
                            captionLayout="dropdown-buttons" fromYear={1920} toYear={new Date().getFullYear()} />
                        </PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="gender" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sexo</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                        <SelectContent>{GENDER_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="marital_status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado civil</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                        <SelectContent>{MARITAL_STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
              </TabsContent>

              <TabsContent value="contato" className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefone principal</FormLabel>
                      <FormControl><Input {...field} value={formatPhone(field.value || "")} onChange={(e) => field.onChange(e.target.value)} maxLength={15} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="secondary_phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefone secundário</FormLabel>
                      <FormControl><Input {...field} value={formatPhone(field.value || "")} onChange={(e) => field.onChange(e.target.value)} maxLength={15} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Email</FormLabel>
                      <FormControl><Input type="email" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="cep" render={({ field }) => (
                    <FormItem>
                      <FormLabel>CEP</FormLabel>
                      <FormControl><Input {...field} value={formatCEP(field.value || "")} onChange={(e) => field.onChange(e.target.value)} maxLength={9} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="address" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Endereço</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="address_number" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="address_complement" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Complemento</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="neighborhood" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bairro</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="city" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cidade</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="state" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger></FormControl>
                        <SelectContent>{BRAZILIAN_STATES.map((uf) => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
              </TabsContent>

              <TabsContent value="emergencia" className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="emergency_name" render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Nome do contato</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="emergency_relationship" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Parentesco</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                        <SelectContent>{RELATIONSHIP_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="emergency_phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefone</FormLabel>
                      <FormControl><Input {...field} value={formatPhone(field.value || "")} onChange={(e) => field.onChange(e.target.value)} maxLength={15} /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </TabsContent>

              <TabsContent value="plano" className="space-y-4 pt-4">
                <FormField control={form.control} name="has_insurance" render={({ field }) => (
                  <FormItem className="flex items-center gap-3">
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                    <FormLabel className="!mt-0">Possui plano de saúde?</FormLabel>
                  </FormItem>
                )} />
                {hasInsurance && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField control={form.control} name="insurance_provider" render={({ field }) => {
                      const inCatalog = convenios.some((c) => c.name === field.value);
                      const showOutro = providerOutro || (!!field.value && !inCatalog);
                      return (
                      <FormItem>
                        <FormLabel>Convênio *</FormLabel>
                        <Select
                          value={showOutro ? "__outro__" : (field.value || "")}
                          onValueChange={(v) => {
                            if (v === "__outro__") { setProviderOutro(true); field.onChange(""); }
                            else { setProviderOutro(false); field.onChange(v); }
                          }}
                        >
                          <FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {convenios.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                            {convenios.length === 0 && (
                              <div className="px-2 py-1.5 text-xs text-muted-foreground">
                                Cadastre em Configurações → Convênios
                              </div>
                            )}
                            <SelectItem value="__outro__">Outro (digitar)</SelectItem>
                          </SelectContent>
                        </Select>
                        {showOutro && (
                          <FormControl>
                            <Input
                              className="mt-2"
                              placeholder="Nome do convênio"
                              value={field.value}
                              onChange={(e) => field.onChange(e.target.value)}
                            />
                          </FormControl>
                        )}
                      </FormItem>
                      );
                    }} />
                    <FormField control={form.control} name="insurance_card_number" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Número da carteirinha</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="insurance_expiry" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Validade</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !field.value && "text-muted-foreground")}>
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {field.value ? format(field.value, "dd/MM/yyyy") : "Selecionar"}
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar mode="single" selected={field.value || undefined} onSelect={field.onChange} locale={ptBR} />
                          </PopoverContent>
                        </Popover>
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="insurance_plan_type" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tipo de plano</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                          <SelectContent>{PLAN_TYPES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                  </div>
                )}
              </TabsContent>
            </Tabs>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? "Salvar Alterações" : "Salvar Paciente"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default PatientFormDialog;
