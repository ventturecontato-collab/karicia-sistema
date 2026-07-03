import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Pencil, ShoppingCart, ChevronDown } from "lucide-react";
import type { PurchaseOrder } from "@/types/clinic";

const STATUS_LABELS: Record<string, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aguardando: "Aguardando",
  recebido: "Recebido",
  cancelado: "Cancelado",
};

const STATUS_OPTIONS = [
  { value: "all", label: "Todos os Status" },
  { value: "rascunho", label: "Rascunho" },
  { value: "enviado", label: "Enviado" },
  { value: "aguardando", label: "Aguardando" },
  { value: "recebido", label: "Recebido" },
  { value: "cancelado", label: "Cancelado" },
] as const;

function getStatusBadge(status: string) {
  switch (status) {
    case "rascunho":
      return <Badge variant="secondary">{STATUS_LABELS[status]}</Badge>;
    case "enviado":
      return (
        <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-blue-200">
          {STATUS_LABELS[status]}
        </Badge>
      );
    case "aguardando":
      return (
        <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 border-yellow-200">
          {STATUS_LABELS[status]}
        </Badge>
      );
    case "recebido":
      return (
        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-emerald-200">
          {STATUS_LABELS[status]}
        </Badge>
      );
    case "cancelado":
      return <Badge variant="destructive">{STATUS_LABELS[status]}</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

interface Props {
  orders: PurchaseOrder[];
  isLoading: boolean;
  onCreateOrder: () => void;
  onEditOrder: (order: PurchaseOrder) => void;
  onUpdateStatus: (id: string, status: string) => void;
}

const EstoquePedidos = ({ orders, isLoading, onCreateOrder, onEditOrder, onUpdateStatus }: Props) => {
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = orders.filter((order) => {
    if (statusFilter !== "all" && order.status !== statusFilter) return false;
    return true;
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-[200px]" />
          <Skeleton className="h-10 w-[160px]" />
        </div>
        <Skeleton className="h-96 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with filter and create button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Filtrar por status" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={onCreateOrder}>
          <ShoppingCart className="h-4 w-4 mr-2" />
          Novo Pedido
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">{filtered.length} pedido(s)</p>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          Nenhum pedido de compra encontrado
        </div>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Fornecedor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Qtd Itens</TableHead>
                <TableHead className="text-right">Valor Total</TableHead>
                <TableHead>Entrega Prevista</TableHead>
                <TableHead className="text-right">Acoes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="whitespace-nowrap">
                    {new Date(order.created_at).toLocaleDateString("pt-BR")}
                  </TableCell>
                  <TableCell className="font-medium">
                    {order.supplier?.name || "-"}
                  </TableCell>
                  <TableCell>{getStatusBadge(order.status)}</TableCell>
                  <TableCell className="text-right">
                    {order.items?.length ?? 0}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    R$ {order.total_amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {order.expected_delivery_date
                      ? new Date(order.expected_delivery_date).toLocaleDateString("pt-BR")
                      : "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEditOrder(order)}
                        title="Editar pedido"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            Status
                            <ChevronDown className="ml-1 h-3 w-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {Object.entries(STATUS_LABELS).map(([value, label]) => (
                            <DropdownMenuItem
                              key={value}
                              disabled={order.status === value}
                              onClick={() => onUpdateStatus(order.id, value)}
                            >
                              {label}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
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

export default EstoquePedidos;
