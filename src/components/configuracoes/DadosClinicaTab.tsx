import { useEffect, useState } from "react";
import { Save, Loader2, Building2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useClinicProfile, useUpdateClinicProfile } from "@/hooks/useClinicProfile";
import { formatCNPJ, formatPhone, unformat } from "@/utils/formatters";

const UFS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR",
  "PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

type FormState = {
  name: string;
  cnpj: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
};

const empty: FormState = { name: "", cnpj: "", phone: "", email: "", address: "", city: "", state: "" };

const DadosClinicaTab = () => {
  const { data: clinic, isLoading } = useClinicProfile();
  const update = useUpdateClinicProfile();
  const [form, setForm] = useState<FormState>(empty);

  useEffect(() => {
    if (clinic) {
      setForm({
        name: clinic.name ?? "",
        cnpj: clinic.cnpj ? formatCNPJ(clinic.cnpj) : "",
        phone: clinic.phone ? formatPhone(clinic.phone) : "",
        email: clinic.email ?? "",
        address: clinic.address ?? "",
        city: clinic.city ?? "",
        state: clinic.state ?? "",
      });
    }
  }, [clinic]);

  const set = (k: keyof FormState, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSave = () => {
    update.mutate({
      name: form.name.trim(),
      cnpj: form.cnpj ? unformat(form.cnpj) : null,
      phone: form.phone ? unformat(form.phone) : null,
      email: form.email.trim() || null,
      address: form.address.trim() || null,
      city: form.city.trim() || null,
      state: form.state || null,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Building2 className="h-5 w-5 text-primary" />
          Dados da clínica
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Informações usadas em documentos, notificações e no cabeçalho de PDFs.
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="c-name">Nome da clínica *</Label>
            <Input
              id="c-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              disabled={isLoading}
              placeholder="Nome fantasia"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-cnpj">CNPJ</Label>
            <Input
              id="c-cnpj"
              value={form.cnpj}
              onChange={(e) => set("cnpj", formatCNPJ(e.target.value))}
              disabled={isLoading}
              placeholder="00.000.000/0000-00"
              inputMode="numeric"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-phone">Telefone</Label>
            <Input
              id="c-phone"
              value={form.phone}
              onChange={(e) => set("phone", formatPhone(e.target.value))}
              disabled={isLoading}
              placeholder="(00) 00000-0000"
              inputMode="numeric"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="c-email">E-mail</Label>
            <Input
              id="c-email"
              type="email"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              disabled={isLoading}
              placeholder="contato@clinica.com"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="c-address">Endereço</Label>
            <Input
              id="c-address"
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              disabled={isLoading}
              placeholder="Rua, número, bairro"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-city">Cidade</Label>
            <Input
              id="c-city"
              value={form.city}
              onChange={(e) => set("city", e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-state">Estado (UF)</Label>
            <select
              id="c-state"
              value={form.state}
              onChange={(e) => set("state", e.target.value)}
              disabled={isLoading}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">—</option>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </div>

          <p className="text-xs text-muted-foreground sm:col-span-2">
            Logotipo e razão social estarão disponíveis em breve.
          </p>

          <div className="flex justify-end sm:col-span-2">
            <Button onClick={handleSave} disabled={isLoading || update.isPending || !form.name.trim()} className="gap-1.5">
              {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default DadosClinicaTab;
