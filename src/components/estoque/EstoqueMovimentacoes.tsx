import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import type { InventoryMovement } from "@/types/clinic";

const REASONS: Record<string, string> = {
  compra: "Compra",
  doacao: "Doação",
  devolucao: "Devolução",
  transferencia: "Transferência",
  ajuste: "Ajuste de Inventário",
  uso_procedimento: "Uso em Procedimento",
  venda: "Venda",
  amostra: "Amostra",
  quebra_perda: "Quebra/Perda",
  vencimento: "Vencimento",
  outro: "Outro",
};

interface Props {
  movements: InventoryMovement[];
  isLoading: boolean;
}

const EstoqueMovimentacoes = ({ movements, isLoading }: Props) => {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [reasonFilter, setReasonFilter] = useState("all");

  const filtered = movements.filter((m) => {
    if (search) {
      const s = search.toLowerCase();
      if (!(m.item?.name || "").toLowerCase().includes(s) && !(m.invoice_number || "").toLowerCase().includes(s)) return false;
    }
    if (typeFilter !== "all" && m.movement_type !== typeFilter) return false;
    if (reasonFilter !== "all" && m.reason !== reasonFilter) return false;
    return true;
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por produto ou NF..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="entrada">Entradas</SelectItem>
            <SelectItem value="saida">Saídas</SelectItem>
          </SelectContent>
        </Select>
        <Select value={reasonFilter} onValueChange={setReasonFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Motivo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos Motivos</SelectItem>
            {Object.entries(REASONS).map(([key, label]) => (
              <SelectItem key={key} value={key}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p className="text-sm text-muted-foreground">{filtered.length} movimentação(ões)</p>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          Nenhuma movimentação encontrada
        </div>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Produto</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead className="text-right">Qtd</TableHead>
                <TableHead className="text-right">Custo Unit.</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Lote</TableHead>
                <TableHead>NF</TableHead>
                <TableHead>Obs.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="whitespace-nowrap">
                    {new Date(m.movement_date).toLocaleDateString("pt-BR")}
                  </TableCell>
                  <TableCell>
                    {m.movement_type === "entrada" ? (
                      <Badge variant="default" className="bg-emerald-500">
                        <ArrowDownToLine className="h-3 w-3 mr-1" /> Entrada
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <ArrowUpFromLine className="h-3 w-3 mr-1" /> Saída
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{m.item?.name || "-"}</TableCell>
                  <TableCell>{REASONS[m.reason] || m.reason}</TableCell>
                  <TableCell className="text-right font-medium">{m.quantity}</TableCell>
                  <TableCell className="text-right">
                    {m.unit_cost ? `R$ ${m.unit_cost.toFixed(2)}` : "-"}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {m.total_cost ? `R$ ${m.total_cost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{m.lot_number || "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{m.invoice_number || "-"}</TableCell>
                  <TableCell className="max-w-[150px] truncate text-muted-foreground" title={m.notes || ""}>
                    {m.notes || "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

export default EstoqueMovimentacoes;
