import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Settings, Building2, Info, Save } from "lucide-react";

import { useCorporateGroup } from "@/hooks/useCorporateGroup";
import { useAccessibleClinics } from "@/hooks/useAccessibleClinics";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const groupSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  cnpj: z.string().optional().or(z.literal("")),
});

type GroupFormValues = z.infer<typeof groupSchema>;

const Configuracoes = () => {
  const { group, isLoading, updateGroup } = useCorporateGroup();
  const { clinics } = useAccessibleClinics();

  const form = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: "",
      cnpj: "",
    },
  });

  // Populate form when group data loads
  useEffect(() => {
    if (group) {
      form.reset({
        name: group.name || "",
        cnpj: group.cnpj || "",
      });
    }
  }, [group, form]);

  const onSubmit = (values: GroupFormValues) => {
    if (!group) return;

    updateGroup.mutate({
      id: group.id,
      name: values.name,
      cnpj: values.cnpj || null,
    });
  };

  const formatDate = (dateStr: string | undefined) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        Carregando configurações...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Settings className="h-6 w-6" />
          Configurações Corporativas
        </h1>
        <p className="text-sm text-muted-foreground">
          Gerencie as informações do grupo corporativo
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card: Dados do Grupo */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5" />
              Dados do Grupo
            </CardTitle>
            <CardDescription>
              Informações principais do grupo corporativo
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome do Grupo *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Nome do grupo corporativo"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="cnpj"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CNPJ</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="00.000.000/0000-00"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={updateGroup.isPending}
                    className="w-full sm:w-auto"
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {updateGroup.isPending ? "Salvando..." : "Salvar Alterações"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Card: Informações */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Info className="h-5 w-5" />
              Informações
            </CardTitle>
            <CardDescription>Resumo do grupo corporativo</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-4">
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Data de Criação
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {formatDate(group?.created_at)}
                </dd>
              </div>

              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Número de Unidades
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {clinics.length}{" "}
                  {clinics.length === 1 ? "unidade" : "unidades"}
                </dd>
              </div>

              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Unidades Ativas
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {clinics.filter((c) => c.status === "ativa").length} de{" "}
                  {clinics.length}
                </dd>
              </div>

              {group?.id && (
                <div>
                  <dt className="text-sm font-medium text-muted-foreground">
                    ID do Grupo
                  </dt>
                  <dd className="mt-1 text-xs text-muted-foreground font-mono">
                    {group.id}
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Configuracoes;
