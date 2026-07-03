import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrencyInput, parseCurrencyInput } from "@/utils/formatters";
import { useAuth } from "@/hooks/useAuth";
import { useCategories } from "@/hooks/useCategories";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import CategorySuggestion from "./CategorySuggestion";
import CategoryFormDialog from "./CategoryFormDialog";
import { ICON_MAP } from "./CategoryBadge";
import { Tag, Plus, Link } from "lucide-react";
import { toast } from "sonner";
import type { FinancialTransaction } from "@/types/clinic";

import { usePaymentMethodOptions } from "@/hooks/usePaymentMethods";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (tx: Omit<FinancialTransaction, "id" | "created_at">) => void;
  loading?: boolean;
  editData?: FinancialTransaction | null;
}

export default function TransactionFormDialog({ open, onOpenChange, onSubmit, loading, editData }: Props) {
  const { profile } = useAuth();
  const { activeCategories, suggestCategory, createCategory, clinicId } = useCategories();
  const PAYMENT_METHODS = usePaymentMethodOptions();
  const [type, setType] = useState<"receita" | "despesa">("receita");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [valueInput, setValueInput] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [status, setStatus] = useState("pago");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [notes, setNotes] = useState("");
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const [appointmentSearch, setAppointmentSearch] = useState("");
  const [newCatOpen, setNewCatOpen] = useState(false);

  // Fetch recent appointments for linking
  const { data: appointments } = useQuery({
    queryKey: ["appointments-for-linking", clinicId, appointmentSearch],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from("appointments")
        .select("id, date, status, patient:patients!appointments_patient_id_fkey(full_name)")
        .eq("clinic_id", clinicId)
        .in("status", ["realizada", "confirmada", "agendada"])
        .order("date", { ascending: false })
        .limit(20);
      if (appointmentSearch) {
        query = query.or(`full_name.ilike.%${appointmentSearch}%`, { referencedTable: "patients" });
      }
      const { data } = await query;
      return (data || []).map((a: any) => ({
        id: a.id,
        date: a.date,
        patientName: a.patient?.full_name || "Paciente",
      }));
    },
    enabled: !!clinicId && open,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (editData) {
      setType(editData.type as "receita" | "despesa");
      setDescription(editData.description || "");
      setCategory(editData.category || "");
      setValueInput(formatCurrencyInput(String(Math.round(Number(editData.amount) * 100))));
      setDate(editData.date);
      setDueDate(editData.due_date || "");
      setPaymentDate(editData.payment_date || "");
      setStatus(editData.status);
      setPaymentMethod(editData.payment_method || "");
      setNotes(editData.notes || "");
      setAppointmentId(editData.appointment_id || null);
    } else {
      resetForm();
    }
  }, [editData, open]);

  const resetForm = () => {
    setType("receita");
    setDescription("");
    setCategory("");
    setValueInput("");
    setDate(new Date().toISOString().slice(0, 10));
    setDueDate("");
    setPaymentDate("");
    setStatus("pago");
    setPaymentMethod("");
    setNotes("");
    setAppointmentId(null);
    setAppointmentSearch("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseCurrencyInput(valueInput);
    if (amount <= 0) { toast.error("Informe um valor válido"); return; }
    if (!profile?.clinic_id) { toast.error("Clínica não encontrada"); return; }
    if (!description.trim()) { toast.error("Informe a descrição"); return; }
    if (!category) { toast.error("Selecione uma categoria"); return; }

    onSubmit({
      clinic_id: profile.clinic_id,
      type,
      description: description.trim(),
      category,
      amount,
      date,
      due_date: dueDate || null,
      payment_date: paymentDate || null,
      status,
      payment_method: paymentMethod || null,
      notes: notes.trim() || null,
      appointment_id: appointmentId,
    });
  };

  const cats = activeCategories(type);
  const suggestions = suggestCategory(description, type);

  const handleNewCatSave = async (data: any) => {
    try {
      await createCategory.mutateAsync({ ...data, clinic_id: clinicId! });
      setCategory(data.name);
      setNewCatOpen(false);
      toast.success("Categoria criada!");
    } catch {
      toast.error("Erro ao criar categoria");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editData ? "Editar Lançamento" : "Novo Lançamento Financeiro"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Type selector */}
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setType("receita")}
                className={`flex flex-col items-center gap-1 rounded-lg border-2 p-4 transition-all ${type === "receita" ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" : "border-border"}`}>
                <span className="text-2xl">💰</span>
                <span className="font-semibold text-sm">ENTRADA</span>
                <span className="text-xs text-muted-foreground">Receita</span>
              </button>
              <button type="button" onClick={() => setType("despesa")}
                className={`flex flex-col items-center gap-1 rounded-lg border-2 p-4 transition-all ${type === "despesa" ? "border-red-500 bg-red-50 dark:bg-red-950" : "border-border"}`}>
                <span className="text-2xl">💸</span>
                <span className="font-semibold text-sm">SAÍDA</span>
                <span className="text-xs text-muted-foreground">Despesa</span>
              </button>
            </div>

            {/* Description & Category */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Descrição *</Label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex: Consulta - Maria Silva" maxLength={255} />
                {suggestions.length > 0 && !category && (
                  <CategorySuggestion suggestions={suggestions} onSelect={setCategory} />
                )}
              </div>
              <div className="space-y-2">
                <Label>Categoria *</Label>
                <Select value={category} onValueChange={(v) => { if (v === "__new__") { setNewCatOpen(true); } else { setCategory(v); } }}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {cats.map((c) => {
                      const Icon = ICON_MAP[c.icon_name] || Tag;
                      return (
                        <SelectItem key={c.id} value={c.name}>
                          <span className="flex items-center gap-2">
                            <Icon className="h-3.5 w-3.5" style={{ color: c.color_hex }} />
                            {c.name}
                          </span>
                        </SelectItem>
                      );
                    })}
                    <SelectItem value="__new__">
                      <span className="flex items-center gap-2 text-primary">
                        <Plus className="h-3.5 w-3.5" /> Nova Categoria
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Value */}
            <div className="space-y-2">
              <Label>Valor *</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                <Input className="pl-10" value={valueInput}
                  onChange={(e) => setValueInput(formatCurrencyInput(e.target.value))}
                  placeholder="0,00" />
              </div>
            </div>

            {/* Dates & Status */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Data *</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Vencimento</Label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Status *</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pago">Pago</SelectItem>
                    <SelectItem value="pendente">Pendente</SelectItem>
                    <SelectItem value="cancelado">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {status === "pago" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Data de Pagamento</Label>
                  <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Forma de Pagamento</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.filter((m) => type === "despesa" ? m.value !== "plano_saude" : true)
                        .map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Appointment Link */}
            {type === "receita" && (
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5"><Link className="h-3.5 w-3.5" /> Vincular a Consulta</Label>
                <Select value={appointmentId || "__none__"} onValueChange={(v) => setAppointmentId(v === "__none__" ? null : v)}>
                  <SelectTrigger><SelectValue placeholder="Nenhuma" /></SelectTrigger>
                  <SelectContent>
                    <div className="px-2 pb-2">
                      <Input placeholder="Buscar paciente..." value={appointmentSearch} onChange={(e) => setAppointmentSearch(e.target.value)} className="h-8 text-xs" />
                    </div>
                    <SelectItem value="__none__">Nenhuma</SelectItem>
                    {(appointments || []).map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        <span className="text-xs">{a.patientName} — {new Date(a.date).toLocaleDateString("pt-BR")}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notas ou detalhes adicionais..." maxLength={500} rows={3} />
            </div>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={loading}>{loading ? "Salvando..." : "Salvar"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <CategoryFormDialog
        open={newCatOpen}
        onOpenChange={setNewCatOpen}
        onSubmit={handleNewCatSave}
        loading={createCategory.isPending}
      />
    </>
  );
}
