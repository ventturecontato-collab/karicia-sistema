import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save, Loader2, SlidersHorizontal } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useClinicPreferences,
  useUpdateClinicPreferences,
} from "@/hooks/useClinicPreferences";
import { SUPPORTED_CURRENCIES, setActiveCurrency, formatCurrency } from "@/utils/formatters";

/**
 * Aba Configurações → Preferências. Por ora: moeda padrão da clínica, que afeta
 * o formatCurrency em todo o app (KPIs, financeiro, vendas, etc.).
 */
const PreferenciasTab = () => {
  const { data: prefs, isLoading } = useClinicPreferences();
  const update = useUpdateClinicPreferences();
  const qc = useQueryClient();

  const [currency, setCurrency] = useState("BRL");

  useEffect(() => {
    if (prefs?.currency) setCurrency(prefs.currency);
  }, [prefs?.currency]);

  const dirty = !!prefs && prefs.currency !== currency;

  const handleSave = () => {
    update.mutate(
      { currency },
      {
        onSuccess: () => {
          // Aplica imediatamente + força re-render de tudo que mostra dinheiro.
          setActiveCurrency(currency);
          qc.invalidateQueries();
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <SlidersHorizontal className="h-5 w-5 text-primary" />
          Preferências do sistema
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Ajustes gerais que afetam toda a clínica.
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid max-w-xl gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="currency">Moeda</Label>
            <Select value={currency} onValueChange={setCurrency} disabled={isLoading}>
              <SelectTrigger id="currency" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Usada em todos os valores monetários do sistema. Ex.:{" "}
              <span className="font-medium text-foreground">{formatCurrency(1990, currency)}</span>
            </p>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={!dirty || update.isPending} className="gap-1.5">
              {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default PreferenciasTab;
