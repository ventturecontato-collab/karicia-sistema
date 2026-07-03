import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { useDebounce } from "@/hooks/useDebounce";
import { useCategories } from "@/hooks/useCategories";
import CategoryBadge from "./CategoryBadge";
import { Search, MoreHorizontal, Pencil, CheckCircle, Trash2, Plus, FileText, Download, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import type { FinancialTransaction } from "@/types/clinic";
import type { FinancialFilters } from "@/hooks/useFinancial";

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pago: { label: "Pago", variant: "default" },
  pendente: { label: "Pendente", variant: "secondary" },
  vencido: { label: "Vencido", variant: "destructive" },
  cancelado: { label: "Cancelado", variant: "outline" },
};

const PAYMENT_LABELS: Record<string, string> = {
  dinheiro: "💵 Dinheiro",
  cartao_debito: "💳 Débito",
  cartao_credito: "💳 Crédito",
  pix: "📱 PIX",
  plano_saude: "🏥 Plano",
  transferencia: "🏦 Transf.",
  boleto: "📄 Boleto",
  outros: "🔄 Outros",
};

interface Props {
  transactions: FinancialTransaction[];
  totalCount: number;
  filters: FinancialFilters;
  onFiltersChange: (f: Partial<FinancialFilters>) => void;
  onEdit: (tx: FinancialTransaction) => void;
  onDelete: (id: string) => void;
  onMarkPaid: (tx: FinancialTransaction) => void;
  onNewTransaction: () => void;
  onExport?: () => void;
  loading?: boolean;
}

export default function FinanceiroLancamentos({
  transactions, totalCount, filters, onFiltersChange, onEdit, onDelete, onMarkPaid, onNewTransaction, onExport,
}: Props) {
  const [searchInput, setSearchInput] = useState(filters.search || "");
  const debouncedSearch = useDebounce(searchInput, 300);
  const { categories } = useCategories();

  // Sync debounced search via effect to avoid running during render
  useEffect(() => {
    if (debouncedSearch !== (filters.search || "")) {
      onFiltersChange({ search: debouncedSearch || undefined, page: 0 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const page = filters.page || 0;
  const pageSize = filters.pageSize || 20;
  const totalPages = Math.ceil(totalCount / pageSize);

  const sortBy = filters.sortBy || "date";
  const sortOrder = filters.sortOrder || "desc";

  const handleSort = (col: string) => {
    if (sortBy === col) {
      onFiltersChange({ sortOrder: sortOrder === "desc" ? "asc" : "desc" });
    } else {
      onFiltersChange({ sortBy: col, sortOrder: "desc" });
    }
  };

  const SortIcon = ({ col }: { col: string }) => {
    if (sortBy !== col) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-40" />;
    return sortOrder === "asc" ? <ArrowUp className="h-3 w-3 ml-1" /> : <ArrowDown className="h-3 w-3 ml-1" />;
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Buscar por descrição..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            </div>
            <Select value={filters.type || "todos"} onValueChange={(v) => onFiltersChange({ type: v, page: 0 })}>
              <SelectTrigger className="w-full sm:w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="receita">Entradas</SelectItem>
                <SelectItem value="despesa">Saídas</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.status || "todos"} onValueChange={(v) => onFiltersChange({ status: v, page: 0 })}>
              <SelectTrigger className="w-full sm:w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos Status</SelectItem>
                <SelectItem value="pago">Pagos</SelectItem>
                <SelectItem value="pendente">Pendentes</SelectItem>
                <SelectItem value="vencido">Vencidos</SelectItem>
                <SelectItem value="cancelado">Cancelados</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.sortBy || "date"} onValueChange={(v) => onFiltersChange({ sortBy: v })}>
              <SelectTrigger className="w-full sm:w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="date">Mais recentes</SelectItem>
                <SelectItem value="amount">Maior valor</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.category || "todos"} onValueChange={(v) => onFiltersChange({ category: v === "todos" ? undefined : v, page: 0 })}>
              <SelectTrigger className="w-full sm:w-[160px]"><SelectValue placeholder="Categoria" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas Categorias</SelectItem>
                {categories.filter(c => c.is_active).map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {onExport && (
              <Button variant="outline" size="sm" onClick={onExport}><Download className="h-4 w-4 mr-1" /> Exportar</Button>
            )}
            <Button onClick={onNewTransaction} size="sm"><Plus className="h-4 w-4 mr-1" /> Novo</Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <FileText className="h-12 w-12 text-muted-foreground/50" />
              <p className="mt-4 text-sm font-medium text-muted-foreground">Nenhum lançamento encontrado</p>
              <Button variant="outline" className="mt-4" onClick={onNewTransaction}>Criar Primeiro Lançamento</Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
              <Table className="min-w-[700px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => handleSort("date")}>
                      <span className="inline-flex items-center">Data<SortIcon col="date" /></span>
                    </TableHead>
                    <TableHead className="cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => handleSort("description")}>
                      <span className="inline-flex items-center">Descrição<SortIcon col="description" /></span>
                    </TableHead>
                    <TableHead className="hidden md:table-cell">Categoria</TableHead>
                    <TableHead className="hidden sm:table-cell">Tipo</TableHead>
                    <TableHead className="hidden md:table-cell">Pagamento</TableHead>
                    <TableHead className="text-right cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => handleSort("amount")}>
                      <span className="inline-flex items-center justify-end">Valor<SortIcon col="amount" /></span>
                    </TableHead>
                    <TableHead className="cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => handleSort("status")}>
                      <span className="inline-flex items-center">Status<SortIcon col="status" /></span>
                    </TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((tx) => {
                    const st = STATUS_MAP[tx.status] || STATUS_MAP.pago;
                    return (
                      <TableRow key={tx.id}>
                        <TableCell className="text-sm whitespace-nowrap">{formatDate(tx.date)}</TableCell>
                        <TableCell className="max-w-[200px] truncate text-sm" title={tx.description || ""}>{tx.description || "—"}</TableCell>
                        <TableCell className="hidden md:table-cell">
                          {(() => {
                            const cat = categories.find(c => c.name === tx.category && c.type === tx.type);
                            return cat
                              ? <CategoryBadge name={cat.name} colorHex={cat.color_hex} iconName={cat.icon_name} />
                              : <Badge variant="outline" className="text-xs">{tx.category || "—"}</Badge>;
                          })()}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge variant={tx.type === "receita" ? "default" : "destructive"} className="text-xs">
                            {tx.type === "receita" ? "Entrada" : "Saída"}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs">{tx.payment_method ? PAYMENT_LABELS[tx.payment_method] || tx.payment_method : "—"}</TableCell>
                        <TableCell className={`text-right font-semibold text-sm ${tx.type === "receita" ? "text-emerald-600" : "text-destructive"}`}>
                          {tx.type === "receita" ? "+" : "-"}{formatCurrency(Number(tx.amount))}
                        </TableCell>
                        <TableCell><Badge variant={st.variant} className="text-xs">{st.label}</Badge></TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => onEdit(tx)}><Pencil className="h-4 w-4 mr-2" />Editar</DropdownMenuItem>
                              {tx.status === "pendente" && (
                                <DropdownMenuItem onClick={() => onMarkPaid(tx)}><CheckCircle className="h-4 w-4 mr-2" />Marcar como Pago</DropdownMenuItem>
                              )}
                              <DropdownMenuItem className="text-destructive" onClick={() => onDelete(tx.id)}><Trash2 className="h-4 w-4 mr-2" />Deletar</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t px-4 py-3">
                  <span className="text-xs text-muted-foreground">{totalCount} registros · Página {page + 1} de {totalPages}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onFiltersChange({ page: page - 1 })}>Anterior</Button>
                    <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onFiltersChange({ page: page + 1 })}>Próxima</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
