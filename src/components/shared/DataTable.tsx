import type { ReactNode } from "react";
import { MoreVertical, ChevronLeft, ChevronRight, Download, Inbox } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { SearchInput } from "./SearchInput";
import { FilterBar } from "./FilterBar";
import { EmptyState } from "./EmptyState";
import type { DataTableColumn, FilterChipData, RowAction } from "./types";

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;

  /** Cabeçalho do card. */
  title?: string;
  /** Contagem exibida ao lado do título ("N registros"). */
  count?: number;

  isLoading?: boolean;

  // ── Toolbar ──
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filterChips?: FilterChipData[];
  onAddFilter?: () => void;
  onExport?: () => void;

  // ── Linhas ──
  rowActions?: RowAction<T>[];
  onRowClick?: (row: T) => void;
  /** Cor (hex) da borda esquerda da linha — destaque por status/categoria. */
  rowAccent?: (row: T) => string | undefined;

  // ── Empty ──
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: React.ComponentType<{ className?: string }>;
  emptyAction?: ReactNode;

  // ── Paginação (server-side; opcional) ──
  page?: number; // 0-based
  pageSize?: number;
  totalCount?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;

  className?: string;
  /** Mostra o card branco em volta (default true). */
  bare?: boolean;
}

const alignClass = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
} as const;

/**
 * Tabela padrão (estilo Clínica Experts, tokens nossos): header com título +
 * contagem + Exportar, busca, chips de filtro, linhas com menu ⋮, empty state e
 * paginação "N por página". Reutilizável em todos os módulos de listagem.
 */
export function DataTable<T>({
  data,
  columns,
  getRowId,
  title,
  count,
  isLoading,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filterChips,
  onAddFilter,
  onExport,
  rowActions,
  onRowClick,
  rowAccent,
  emptyTitle = "Nada por aqui",
  emptyDescription = "Nenhum registro encontrado.",
  emptyIcon = Inbox,
  emptyAction,
  page,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
  className,
  bare,
}: DataTableProps<T>) {
  const hasActions = !!rowActions && rowActions.length > 0;
  const colCount = columns.length + (hasActions ? 1 : 0);
  const showToolbar = !!onSearchChange || !!filterChips?.length || !!onAddFilter;
  const paginated = page !== undefined && pageSize !== undefined && totalCount !== undefined;
  const totalPages = paginated ? Math.max(1, Math.ceil(totalCount! / pageSize!)) : 1;

  return (
    <div className={cn(!bare && "card-premium p-4 sm:p-5", className)}>
      {/* Header */}
      {(title || onExport) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title ? (
            <h2 className="heading-section">
              {title}
              {count !== undefined ? (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {count} {count === 1 ? "registro" : "registros"}
                </span>
              ) : null}
            </h2>
          ) : (
            <span />
          )}
          {onExport ? (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={onExport}>
              <Download className="h-4 w-4" />
              Exportar
            </Button>
          ) : null}
        </div>
      )}

      {/* Toolbar */}
      {showToolbar && (
        <div className="mb-3 space-y-3">
          {onSearchChange ? (
            <SearchInput
              value={searchValue ?? ""}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
            />
          ) : null}
          <FilterBar chips={filterChips} onAddFilter={onAddFilter} />
        </div>
      )}

      {/* Body */}
      {isLoading ? (
        <div className="space-y-2 py-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          variant="plain"
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((col) => (
                  <TableHead
                    key={col.key}
                    className={cn(col.align && alignClass[col.align], col.className)}
                  >
                    {col.header}
                  </TableHead>
                ))}
                {hasActions ? <TableHead className="w-12" /> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => {
                const id = getRowId(row);
                const visibleActions = rowActions?.filter((a) => !a.hidden?.(row)) ?? [];
                const accent = rowAccent?.(row);
                return (
                  <TableRow
                    key={id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(onRowClick && "cursor-pointer")}
                    style={accent ? { boxShadow: `inset 3px 0 0 0 ${accent}` } : undefined}
                  >
                    {columns.map((col) => (
                      <TableCell
                        key={col.key}
                        className={cn(col.align && alignClass[col.align], col.className)}
                      >
                        {col.render(row)}
                      </TableCell>
                    ))}
                    {hasActions ? (
                      <TableCell className="w-12 text-right">
                        {visibleActions.length > 0 ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label="Ações"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {visibleActions.map((action) => (
                                <DropdownMenuItem
                                  key={action.label}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    action.onClick(row);
                                  }}
                                  className={cn(
                                    action.destructive &&
                                      "text-destructive focus:text-destructive",
                                  )}
                                >
                                  {action.icon ? (
                                    <action.icon className="mr-2 h-4 w-4" />
                                  ) : null}
                                  {action.label}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Footer / paginação */}
      {paginated && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Select
              value={String(pageSize)}
              onValueChange={(v) => onPageSizeChange?.(Number(v))}
            >
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size} por página
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-sm text-muted-foreground">
              {totalCount} {totalCount === 1 ? "registro" : "registros"}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              disabled={page! <= 0}
              onClick={() => onPageChange?.(page! - 1)}
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-2 text-sm tabular-nums text-muted-foreground">
              {page! + 1} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              disabled={page! >= totalPages - 1}
              onClick={() => onPageChange?.(page! + 1)}
              aria-label="Próxima página"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
