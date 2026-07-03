import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrencyInput, parseCurrencyInput } from "@/utils/formatters";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { startOfMonth, endOfMonth, startOfQuarter, endOfQuarter, startOfYear, endOfYear, format } from "date-fns";
import type { FinancialGoal } from "@/types/clinic";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (goal: Omit<FinancialGoal, "id" | "created_at" | "updated_at">) => void;
  loading?: boolean;
  editData?: FinancialGoal | null;
}

export default function GoalFormDialog({ open, onOpenChange, onSubmit, loading, editData }: Props) {
  const { profile } = useAuth();
  const [periodType, setPeriodType] = useState("mensal");
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [selectedYear, setSelectedYear] = useState(format(new Date(), "yyyy"));
  const [selectedQuarter, setSelectedQuarter] = useState("Q1");
  const [valueInput, setValueInput] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (editData) {
      setPeriodType(editData.period_type);
      setValueInput(formatCurrencyInput(String(Math.round(Number(editData.target_amount) * 100))));
      setDescription(editData.description || "");
    } else {
      setValueInput("");
      setDescription("");
    }
  }, [editData, open]);

  const computeDates = () => {
    
    if (periodType === "mensal") {
      const d = new Date(selectedMonth + "-01");
      return { start: format(startOfMonth(d), "yyyy-MM-dd"), end: format(endOfMonth(d), "yyyy-MM-dd") };
    }
    if (periodType === "trimestral") {
      const qMap: Record<string, number> = { Q1: 0, Q2: 3, Q3: 6, Q4: 9 };
      const d = new Date(Number(selectedYear), qMap[selectedQuarter], 1);
      return { start: format(startOfQuarter(d), "yyyy-MM-dd"), end: format(endOfQuarter(d), "yyyy-MM-dd") };
    }
    const d = new Date(Number(selectedYear), 0, 1);
    return { start: format(startOfYear(d), "yyyy-MM-dd"), end: format(endOfYear(d), "yyyy-MM-dd") };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.clinic_id) { toast.error("Clínica não encontrada"); return; }
    const amount = parseCurrencyInput(valueInput);
    if (amount <= 0) { toast.error("Informe um valor válido"); return; }
    const { start, end } = computeDates();
    onSubmit({
      clinic_id: profile.clinic_id,
      period_type: periodType,
      period_start: start,
      period_end: end,
      target_amount: amount,
      description: description.trim() || null,
    });
  };

  const currentYear = new Date().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editData ? "Editar Meta" : "Definir Nova Meta"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Período *</Label>
            <Select value={periodType} onValueChange={setPeriodType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mensal">Mensal</SelectItem>
                <SelectItem value="trimestral">Trimestral</SelectItem>
                <SelectItem value="anual">Anual</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {periodType === "mensal" && (
            <div className="space-y-2">
              <Label>Mês</Label>
              <Input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
            </div>
          )}

          {periodType === "trimestral" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Trimestre</Label>
                <Select value={selectedQuarter} onValueChange={setSelectedQuarter}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Q1">Q1 (Jan-Mar)</SelectItem>
                    <SelectItem value="Q2">Q2 (Abr-Jun)</SelectItem>
                    <SelectItem value="Q3">Q3 (Jul-Set)</SelectItem>
                    <SelectItem value="Q4">Q4 (Out-Dez)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Ano</Label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {periodType === "anual" && (
            <div className="space-y-2">
              <Label>Ano</Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Valor da Meta *</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
              <Input className="pl-10" value={valueInput}
                onChange={(e) => setValueInput(formatCurrencyInput(e.target.value))}
                placeholder="0,00" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Descrição</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Objetivo desta meta..." rows={2} maxLength={500} />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading}>{loading ? "Salvando..." : "Definir Meta"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
