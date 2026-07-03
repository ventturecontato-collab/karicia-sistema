import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Package, Plus, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";

import {
  useInventoryItems,
  useInventoryStats,
  useInventoryMovements,
  useSuppliers,
  usePurchaseOrders,
} from "@/hooks/useInventory";

import { useEstoqueDialogs } from "@/hooks/useEstoqueDialogs";

import EstoqueDashboard from "@/components/estoque/EstoqueDashboard";
import EstoqueProdutos from "@/components/estoque/EstoqueProdutos";
import EstoqueItensAbertos from "@/components/estoque/EstoqueItensAbertos";
import EstoqueContagem from "@/components/estoque/EstoqueContagem";
import EstoqueMovimentacoes from "@/components/estoque/EstoqueMovimentacoes";
import EstoqueFornecedores from "@/components/estoque/EstoqueFornecedores";
import EstoquePedidos from "@/components/estoque/EstoquePedidos";
import EstoqueRelatorios from "@/components/estoque/EstoqueRelatorios";
import ProductFormDialog from "@/components/estoque/ProductFormDialog";
import EntradaEstoqueDialog from "@/components/estoque/EntradaEstoqueDialog";
import SaidaEstoqueDialog from "@/components/estoque/SaidaEstoqueDialog";
import PedidoFormDialog from "@/components/estoque/PedidoFormDialog";

export default function Estoque() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") ?? "dashboard";
  const setActiveTab = (v: string) =>
    setSearchParams((prev) => {
      prev.set("tab", v);
      return prev;
    }, { replace: true });

  // Queries – only fetch data needed by the active tab
  const needsItems = ["dashboard", "produtos", "relatorios", "abertos", "contagem"].includes(activeTab);
  const needsStats = activeTab === "dashboard";
  const needsMovements = ["dashboard", "movimentacoes", "relatorios"].includes(activeTab);
  const needsSuppliers = ["fornecedores", "produtos"].includes(activeTab);
  const needsOrders = ["pedidos", "dashboard"].includes(activeTab);

  const { data: itemsResult, isLoading: loadingItems } = useInventoryItems(undefined, needsItems);
  const items = itemsResult?.data ?? [];
  const { data: stats, isLoading: loadingStats } = useInventoryStats(needsStats);
  const { data: movements = [], isLoading: loadingMovements } = useInventoryMovements(undefined, needsMovements);
  const { data: suppliers = [], isLoading: loadingSuppliers } = useSuppliers(needsSuppliers);
  const { data: orders = [], isLoading: loadingOrders } = usePurchaseOrders(undefined, needsOrders);

  // Dialog state & handlers (extracted)
  const d = useEstoqueDialogs();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            Gestão de Estoque
          </h1>
          <p className="text-sm text-muted-foreground">Controle completo de materiais, insumos e medicamentos</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => d.setEntradaDialogOpen(true)}>
            <ArrowDownToLine className="h-4 w-4 mr-1" />
            Entrada
          </Button>
          <Button variant="outline" size="sm" onClick={() => d.setSaidaDialogOpen(true)}>
            <ArrowUpFromLine className="h-4 w-4 mr-1" />
            Saída
          </Button>
          <Button size="sm" onClick={d.handleOpenNewProduct}>
            <Plus className="h-4 w-4 mr-1" />
            Novo Produto
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsContent value="dashboard">
          <EstoqueDashboard
            items={items}
            stats={stats}
            movements={movements}
            isLoading={loadingItems || loadingStats}
            onEntry={() => d.setEntradaDialogOpen(true)}
            onExit={() => d.setSaidaDialogOpen(true)}
            onViewLowStock={() => setActiveTab("produtos")}
            onViewExpiring={() => setActiveTab("produtos")}
            onViewOrders={() => setActiveTab("pedidos")}
          />
        </TabsContent>

        <TabsContent value="produtos">
          <EstoqueProdutos
            items={items}
            suppliers={suppliers}
            isLoading={loadingItems}
            onNewProduct={d.handleOpenNewProduct}
            onEntry={() => d.setEntradaDialogOpen(true)}
            onExit={() => d.setSaidaDialogOpen(true)}
            onEdit={d.handleEditProduct}
            onDelete={(item) => d.setDeleteItemId(item.id)}
          />
        </TabsContent>

        <TabsContent value="abertos">
          <EstoqueItensAbertos items={items} isLoading={loadingItems} />
        </TabsContent>

        <TabsContent value="contagem">
          <EstoqueContagem items={items} isLoading={loadingItems} />
        </TabsContent>

        <TabsContent value="movimentacoes">
          <EstoqueMovimentacoes
            movements={movements}
            isLoading={loadingMovements}
          />
        </TabsContent>

        <TabsContent value="pedidos">
          <EstoquePedidos
            orders={orders}
            isLoading={loadingOrders}
            onCreateOrder={d.handleOpenNewOrder}
            onEditOrder={d.handleEditOrder}
            onUpdateStatus={d.handleUpdateOrderStatus}
          />
        </TabsContent>

        <TabsContent value="fornecedores">
          <EstoqueFornecedores
            suppliers={suppliers}
            isLoading={loadingSuppliers}
            onCreateSupplier={d.handleCreateSupplier}
            onUpdateSupplier={d.handleUpdateSupplier}
            onDeleteSupplier={(id) => d.setDeleteSupId(id)}
            isSubmitting={d.isSupplierSubmitting}
          />
        </TabsContent>

        <TabsContent value="relatorios">
          <EstoqueRelatorios
            items={items}
            movements={movements}
            isLoading={loadingItems || loadingMovements}
          />
        </TabsContent>
      </Tabs>

      {/* Product Form Dialog */}
      <ProductFormDialog
        open={d.productDialogOpen}
        onOpenChange={d.setProductDialogOpen}
        product={d.editingProduct}
        onSubmit={d.handleProductSubmit}
        loading={d.isProductSubmitting}
      />

      {/* Entrada Dialog */}
      <EntradaEstoqueDialog
        open={d.entradaDialogOpen}
        onOpenChange={d.setEntradaDialogOpen}
        items={items}
        suppliers={suppliers}
        onSubmit={d.handleEntradaSubmit}
        loading={d.isMovementSubmitting}
      />

      {/* Saída Dialog */}
      <SaidaEstoqueDialog
        open={d.saidaDialogOpen}
        onOpenChange={d.setSaidaDialogOpen}
        items={items}
        onSubmit={d.handleSaidaSubmit}
        loading={d.isMovementSubmitting}
      />

      {/* Pedido Form Dialog */}
      <PedidoFormDialog
        open={d.pedidoDialogOpen}
        onOpenChange={d.setPedidoDialogOpen}
        order={d.editingOrder}
        items={items}
        suppliers={suppliers}
        onSubmit={d.handleOrderSubmit}
        loading={d.isOrderSubmitting}
      />

      {/* Confirm Delete Item */}
      <AlertDialog open={!!d.deleteItemId} onOpenChange={() => d.setDeleteItemId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Todas as movimentações relacionadas a este produto também serão excluídas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={d.handleConfirmDeleteItem} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm Delete Supplier */}
      <AlertDialog open={!!d.deleteSupId} onOpenChange={() => d.setDeleteSupId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir fornecedor?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Produtos vinculados a este fornecedor perderão a referência.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={d.handleConfirmDeleteSupplier} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
