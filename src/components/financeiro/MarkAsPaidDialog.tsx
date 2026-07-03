import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrencyInput, parseCurrencyInput } from "@/utils/formatters";
import type { FinancialTransaction } from "@/types/clinic";

const PAYMENT_METHODS = [
  { value: "dinheiro", label: "💵 Dinheiro" },
  { value: "cartao_debito", label: "💳 Cartão de Débito" },
  { value: "cartao_credito", label: "💳 Cartão de Crédito" },
  { value: "pix", label: "📱 PIX" },
  { value: "transferencia", label: "🏦 Transferência" },
  { value: "boleto", label: "📄 Boleto" },
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  transaction: FinancialTransaction | null;
  onConfirm: (id: string, updates: Partial<FinancialTransaction>) => void;
  loading?: boolean;
}

export default function MarkAsPaidDialog({ open, onOpenChange, transaction, onConfirm, loading }: Props) {
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState("");
  const [valueInput, setValueInput] = useState("");

  const handleOpen = () => {
    if (transaction) {
      setValueInput(formatCurrencyInput(String(Math.round(Number(transaction.amount) * 100))));
      setPaymentDate(new Date().toISOString().slice(0, 10));
      setPaymentMethod("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (v) handleOpen(); onOpenChange(v); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Confirmar Pagamento</DialogTitle>
        </DialogHeader>
        {transaction && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{transaction.description}</p>
            <div className="space-y-2">
              <Label>Valor</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                <Input className="pl-10" value={valueInput}
                  onChange={(e) => setValueInput(formatCurrencyInput(e.target.value))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Data de Pagamento</Label>
              <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Forma de Pagamento</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button disabled={loading} onClick={() => {
                onConfirm(transaction.id, {
                  status: "pago",
                  payment_date: paymentDate,
                  payment_method: paymentMethod || null,
                  amount: parseCurrencyInput(valueInput),
                });
              }}>
                {loading ? "Salvando..." : "Confirmar Pagamento"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
