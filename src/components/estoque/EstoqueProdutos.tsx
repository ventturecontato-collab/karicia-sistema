import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Package, Plus, ArrowDownToLine, ArrowUpFromLine, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { InventoryItem, Supplier } from "@/types/clinic";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { getStockStatus, STOCK_STATUS_META, stockRowAccent } from "@/lib/stockStatus";
import { exportInventoryCsv } from "@/utils/exportInventoryCsv";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const CATEGORIES = [
  "Medicamentos", "Insumos", "Materiais Médicos", "Equipamentos",
  "Dermocosméticos", "Produtos para Venda", "Outros",
];

const PAGE_SIZE = 20;

type Level = "todos" | "baixo" | "alto";

const LEVELS: { key: Level; label: string; dot: string }[] = [
  { key: "todos", label: "Todos", dot: "bg-primary" },
  { key: "baixo", label: "Estoque baixo", dot: "bg-red-500" },
  { key: "alto", label: "Estoque alto", dot: "bg-amber-500" },
];

interface Props {
  items: InventoryItem[];
  suppliers: Supplier[];
  isLoading: boolean;
  onNewProduct: () => void;
  onEntry: (item?: InventoryItem) => void;
  onExit: (item?: InventoryItem) => void;
  onEdit: (item: InventoryItem) => void;
  onDelete: (item: InventoryItem) => void;
}

const isLow = (i: InventoryItem) => i.quantity <= i.min_quantity;
const isHigh = (i: InventoryItem) => (i.ideal_quantity ?? 0) > 0 && i.quantity >= i.ideal_quantity;

const EstoqueProdutos = ({ items, isLoading, onNewProduct, onEntry, onExit, onEdit, onDelete }: Props) => {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [level, setLevel] = useState<Level>("todos");
  const [page, setPage] = useState(0);

  const counts = useMemo(
    () => ({
      todos: items.length,
      baixo: items.filter(isLow).length,
      alto: items.filter(isHigh).length,
    }),
    [items],
  );

  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (search) {
          const s = search.toLowerCase();
          if (
            !item.name.toLowerCase().includes(s) &&
            !(item.sku || "").toLowerCase().includes(s) &&
            !(item.barcode || "").toLowerCase().includes(s)
          )
            return false;
        }
        if (category !== "all" && item.category !== category) return false;
        if (level === "baixo" && !isLow(item)) return false;
        if (level === "alto" && !isHigh(item)) return false;
        return true;
      }),
    [items, search, category, level],
  );

  useEffect(() => {
    setPage(0);
  }, [search, category, level]);

  const totalFiltered = filtered.length;
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const categoryCounts = useMemo(
    () =>
      CATEGORIES.reduce<Record<string, number>>((acc, cat) => {
        acc[cat] = items.filter((i) => i.category === cat).length;
        return acc;
      }, {}),
    [items],
  );

  const columns: DataTableColumn<InventoryItem>[] = [
    {
      key: "nome",
      header: "Nome",
      render: (i) => (
        <div className="min-w-0">
          <span className="block truncate font-medium text-foreground">{i.name}</span>
          {i.sku && <span className="block truncate text-xs text-muted-foreground">{i.sku}</span>}
        </div>
      ),
    },
    {
      key: "categoria",
      header: "Categoria",
      render: (i) =>
        i.category ? (
          <span className="text-sm">{i.category}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "local",
      header: "Local",
      render: (i) =>
        i.location ? (
          <span className="text-sm text-muted-foreground">{i.location}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "qtd",
      header: "Qtd",
      align: "right",
      render: (i) => (
        <div className="text-right">
          <span className="font-medium tabular-nums">
            {i.quantity}
            {i.unit ? ` ${i.unit}` : ""}
          </span>
          <span className="block text-xs text-muted-foreground">mín {i.min_quantity}</span>
        </div>
      ),
    },
    {
      key: "custo",
      header: "Custo unit.",
      align: "right",
      render: (i) => (
        <span className="text-sm tabular-nums">
          {i.cost_per_unit != null ? formatCurrency(i.cost_per_unit) : "—"}
        </span>
      ),
    },
    {
      key: "total",
      header: "Valor total",
      align: "right",
      render: (i) => (
        <span className="text-sm font-medium tabular-nums">
          {formatCurrency((i.cost_per_unit || 0) * i.quantity)}
        </span>
      ),
    },
    {
      key: "validade",
      header: "Validade",
      render: (i) =>
        i.expiry_date ? (
          <span className="text-sm tabular-nums">{formatDate(i.expiry_date)}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (i) => {
        const meta = STOCK_STATUS_META[getStockStatus(i)];
        return <StatusBadge tone={meta.tone} label={meta.label} />;
      },
    },
  ];

  const rowActions: RowAction<InventoryItem>[] = [
    { label: "Registrar entrada", icon: ArrowDownToLine, onClick: (i) => onEntry(i) },
    { label: "Registrar saída", icon: ArrowUpFromLine, onClick: (i) => onExit(i) },
    { label: "Editar", icon: Pencil, onClick: (i) => onEdit(i) },
    { label: "Excluir", icon: Trash2, onClick: (i) => onDelete(i), destructive: true },
  ];

  return (
    <div className="space-y-4">
      {/* Filtro de nível (segmented, ref print 41) + categoria */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
          {LEVELS.map((l) => {
            const active = level === l.key;
            return (
              <button
                key={l.key}
                type="button"
                onClick={() => setLevel(l.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", l.dot)} />
                {l.label}
                <span className="tabular-nums text-muted-foreground">{counts[l.key]}</span>
              </button>
            );
          })}
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat} ({categoryCounts[cat] || 0})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        data={pageItems}
        columns={columns}
        getRowId={(i) => i.id}
        title="Controle de estoque"
        count={totalFiltered}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por nome, código ou código de barras..."
        onExport={() => exportInventoryCsv(filtered)}
        rowActions={rowActions}
        rowAccent={(i) => stockRowAccent(getStockStatus(i))}
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={totalFiltered}
        onPageChange={setPage}
        emptyIcon={Package}
        emptyTitle={items.length === 0 ? "Nenhum produto cadastrado" : "Nenhum produto encontrado"}
        emptyDescription={
          items.length === 0
            ? "Cadastre o primeiro produto para começar."
            : "Ajuste a busca ou os filtros."
        }
        emptyAction={
          items.length === 0 ? (
            <Button onClick={onNewProduct} className="gap-2">
              <Plus className="h-4 w-4" /> Cadastrar produto
            </Button>
          ) : undefined
        }
      />
    </div>
  );
};

export default EstoqueProdutos;
