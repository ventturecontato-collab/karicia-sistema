import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useClinicAssignments } from "@/hooks/useClinicAssignments";
import { useAccessibleClinics } from "@/hooks/useAccessibleClinics";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { UserClinicAssignment, AppRole } from "@/types/clinic";

interface UserAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingAssignment?: UserClinicAssignment | null;
}

type Mode = "link" | "create";

const roleOptions: { value: AppRole; label: string }[] = [
  { value: "admin_corporativo", label: "Admin Corporativo" },
  { value: "diretor", label: "Diretor" },
  { value: "gestor_unidade", label: "Gestor de Unidade" },
  { value: "gestao", label: "Gestão" },
  { value: "medico", label: "Médico" },
  { value: "recepcao", label: "Recepção" },
  { value: "financeiro", label: "Financeiro" },
  { value: "estoque", label: "Estoque" },
  { value: "usuario", label: "Usuário" },
];

const assignmentSchema = z.object({
  email: z.string().email("E-mail inválido"),
  clinic_id: z.string().min(1, "Selecione uma unidade"),
  role: z.string().min(1, "Selecione uma role"),
  is_primary: z.boolean().default(false),
  full_name: z.string().optional(),
  password: z.string().optional(),
  send_invite: z.boolean().default(false),
});

type AssignmentFormValues = z.infer<typeof assignmentSchema>;

const UserAssignmentDialog = ({
  open,
  onOpenChange,
  existingAssignment,
}: UserAssignmentDialogProps) => {
  const { createAssignment, updateAssignment } = useClinicAssignments();
  const { clinics } = useAccessibleClinics();
  const qc = useQueryClient();
  const [mode, setMode] = useState<Mode>("link");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null);
  const [resolvedUserName, setResolvedUserName] = useState<string | null>(null);

  const isEditing = !!existingAssignment;

  const form = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      email: "",
      clinic_id: "",
      role: "",
      is_primary: false,
      full_name: "",
      password: "",
      send_invite: false,
    },
  });

  const sendInvite = form.watch("send_invite");

  useEffect(() => {
    if (open) {
      setMode("link");
      if (existingAssignment) {
        form.reset({
          email: "",
          clinic_id: existingAssignment.clinic_id || "",
          role: existingAssignment.role,
          is_primary: existingAssignment.is_primary,
          full_name: "",
          password: "",
          send_invite: false,
        });
        setResolvedUserId(existingAssignment.user_id);
        setResolvedUserName(null);
      } else {
        form.reset({
          email: "",
          clinic_id: "",
          role: "",
          is_primary: false,
          full_name: "",
          password: "",
          send_invite: false,
        });
        setResolvedUserId(null);
        setResolvedUserName(null);
      }
    }
  }, [open, existingAssignment, form]);

  const handleEmailLookup = async () => {
    const email = form.getValues("email");
    if (!email) {
      toast.error("Digite um e-mail para buscar");
      return;
    }
    setLookupLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .eq("email", email)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        setResolvedUserId(data.id);
        setResolvedUserName(data.full_name);
        toast.success(`Usuário encontrado: ${data.full_name}`);
      } else {
        setResolvedUserId(null);
        setResolvedUserName(null);
        toast.error("Nenhum usuário encontrado. Use 'Criar novo' para cadastrá-lo.");
      }
    } catch (err) {
      toast.error(`Erro ao buscar usuário: ${(err as Error).message}`);
      setResolvedUserId(null);
      setResolvedUserName(null);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCreateOrInvite = async (values: AssignmentFormValues) => {
    if (!values.full_name?.trim()) {
      form.setError("full_name", { message: "Informe o nome" });
      return;
    }
    if (!values.send_invite && (values.password ?? "").length < 8) {
      form.setError("password", { message: "Mínimo 8 caracteres" });
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("manage-clinic-user", {
      body: {
        action: values.send_invite ? "invite" : "create",
        email: values.email,
        password: values.send_invite ? undefined : values.password,
        fullName: values.full_name,
        clinicId: values.clinic_id,
        role: values.role,
      },
    });
    setSubmitting(false);

    let errMsg: string | null = error?.message ?? null;
    if (error && "context" in error) {
      try {
        const ctx = await (error as { context?: Response }).context?.json?.();
        if (ctx?.error) errMsg = ctx.error;
      } catch {
        /* ignore */
      }
    }
    if (data?.error) errMsg = data.error;
    if (errMsg) {
      toast.error(errMsg);
      return;
    }
    toast.success(values.send_invite ? "Convite enviado!" : "Usuário criado e vinculado!");
    qc.invalidateQueries({ queryKey: ["clinic-assignments"] });
    onOpenChange(false);
  };

  const onSubmit = (values: AssignmentFormValues) => {
    if (mode === "create" && !isEditing) {
      handleCreateOrInvite(values);
      return;
    }

    if (!resolvedUserId) {
      toast.error("Busque e selecione um usuário antes de salvar");
      return;
    }

    if (isEditing && existingAssignment) {
      updateAssignment.mutate(
        {
          id: existingAssignment.id,
          clinic_id: values.clinic_id,
          role: values.role as AppRole,
          is_primary: values.is_primary,
        },
        { onSuccess: () => onOpenChange(false) },
      );
    } else {
      createAssignment.mutate(
        {
          user_id: resolvedUserId,
          clinic_id: values.clinic_id,
          corporate_group_id: null,
          role: values.role as AppRole,
          is_primary: values.is_primary,
        },
        { onSuccess: () => onOpenChange(false) },
      );
    }
  };

  const isPending =
    createAssignment.isPending || updateAssignment.isPending || submitting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar Atribuição" : "Adicionar Usuário"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize a unidade, role ou prioridade desta atribuição."
              : mode === "link"
                ? "Vincule um usuário existente a uma unidade com uma role."
                : "Crie um novo usuário (ou envie convite) e já vincule à unidade."}
          </DialogDescription>
        </DialogHeader>

        {!isEditing && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(["link", "create"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  mode === m
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "link" ? "Vincular existente" : "Criar novo"}
              </button>
            ))}
          </div>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Nome (modo criar) */}
            {!isEditing && mode === "create" && (
              <FormField
                control={form.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome completo</FormLabel>
                    <FormControl>
                      <Input placeholder="Nome do usuário" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* E-mail (com busca no modo vincular) */}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail do Usuário</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="usuario@email.com"
                        disabled={isEditing}
                        {...field}
                      />
                    </FormControl>
                    {!isEditing && mode === "link" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={handleEmailLookup}
                        disabled={lookupLoading}
                        title="Buscar usuário"
                      >
                        <Search className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {mode === "link" && resolvedUserName && (
                    <p className="text-xs font-medium text-emerald-600">
                      Usuário: {resolvedUserName}
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Senha / convite (modo criar) */}
            {!isEditing && mode === "create" && (
              <>
                <FormField
                  control={form.control}
                  name="send_invite"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-md border p-3">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <div>
                        <FormLabel className="cursor-pointer">Enviar convite por e-mail</FormLabel>
                        <p className="text-xs text-muted-foreground">
                          A pessoa define a própria senha pelo link (requer SMTP configurado).
                        </p>
                      </div>
                    </FormItem>
                  )}
                />
                {!sendInvite && (
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Senha provisória</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="Mínimo 8 caracteres" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </>
            )}

            {/* Unidade */}
            <FormField
              control={form.control}
              name="clinic_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unidade</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a unidade" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {clinics.map((clinic) => (
                        <SelectItem key={clinic.id} value={clinic.id}>
                          {clinic.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Role */}
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a role" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {roleOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Is Primary (só em vincular/editar) */}
            {mode === "link" && (
              <FormField
                control={form.control}
                name="is_primary"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-md border p-3">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <div>
                      <FormLabel className="cursor-pointer">Atribuição primária</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Define esta como a unidade principal do usuário
                      </p>
                    </div>
                  </FormItem>
                )}
              />
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? "Salvando..."
                  : mode === "create" && !isEditing
                    ? sendInvite
                      ? "Enviar convite"
                      : "Criar usuário"
                    : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default UserAssignmentDialog;
