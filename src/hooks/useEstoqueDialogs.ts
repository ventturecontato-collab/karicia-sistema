import { useState } from "react";
import { toast } from "sonner";
import {
  useCreateItem,
  useUpdateItem,
  useDeleteItem,
  useCreateMovement,
  useCreateSupplier,
  useUpdateSupplier,
  useDeleteSupplier,
  useCreateOrder,
  useUpdateOrder,
} from "@/hooks/useInventory";
import type { InventoryItem, PurchaseOrder } from "@/types/clinic";

export function useEstoqueDialogs() {
  // Dialog open/close state
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<InventoryItem | null>(null);
  const [entradaDialogOpen, setEntradaDialogOpen] = useState(false);
  const [saidaDialogOpen, setSaidaDialogOpen] = useState(false);
  const [pedidoDialogOpen, setPedidoDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [deleteSupId, setDeleteSupId] = useState<string | null>(null);

  // Mutations
  const createItem = useCreateItem();
  const updateItem = useUpdateItem();
  const deleteItem = useDeleteItem();
  const createMovement = useCreateMovement();
  const createSupplier = useCreateSupplier();
  const updateSupplier = useUpdateSupplier();
  const deleteSupplier = useDeleteSupplier();
  const createOrder = useCreateOrder();
  const updateOrder = useUpdateOrder();

  // Product handlers
  const handleOpenNewProduct = () => {
    setEditingProduct(null);
    setProductDialogOpen(true);
  };

  const handleEditProduct = (item: InventoryItem) => {
    setEditingProduct(item);
    setProductDialogOpen(true);
  };

  const handleProductSubmit = (data: any) => {
    if (editingProduct) {
      updateItem.mutate({ id: editingProduct.id, ...data }, {
        onSuccess: () => {
          toast.success("Produto atualizado com sucesso");
          setProductDialogOpen(false);
        },
      });
    } else {
      createItem.mutate(data, {
        onSuccess: () => {
          toast.success("Produto cadastrado com sucesso");
          setProductDialogOpen(false);
        },
      });
    }
  };

  const handleConfirmDeleteItem = () => {
    if (!deleteItemId) return;
    deleteItem.mutate(deleteItemId, {
      onSuccess: () => {
        toast.success("Produto excluído");
        setDeleteItemId(null);
      },
    });
  };

  // Movement handlers
  const handleEntradaSubmit = (data: any) => {
    createMovement.mutate(
      { ...data, movement_type: "entrada" },
      {
        onSuccess: () => {
          toast.success("Entrada registrada com sucesso");
          setEntradaDialogOpen(false);
        },
      }
    );
  };

  const handleSaidaSubmit = (data: any) => {
    createMovement.mutate(
      { ...data, movement_type: "saida" },
      {
        onSuccess: () => {
          toast.success("Saída registrada com sucesso");
          setSaidaDialogOpen(false);
        },
      }
    );
  };

  // Order handlers
  const handleOpenNewOrder = () => {
    setEditingOrder(null);
    setPedidoDialogOpen(true);
  };

  const handleEditOrder = (order: PurchaseOrder) => {
    setEditingOrder(order);
    setPedidoDialogOpen(true);
  };

  const handleOrderSubmit = (data: any) => {
    if (editingOrder) {
      updateOrder.mutate({ id: editingOrder.id, ...data }, {
        onSuccess: () => {
          toast.success("Pedido atualizado com sucesso");
          setPedidoDialogOpen(false);
        },
      });
    } else {
      createOrder.mutate(data, {
        onSuccess: () => {
          toast.success("Pedido criado com sucesso");
          setPedidoDialogOpen(false);
        },
      });
    }
  };

  const handleUpdateOrderStatus = (id: string, status: string) => {
    updateOrder.mutate({ id, status }, {
      onSuccess: () => toast.success("Status atualizado"),
    });
  };

  // Supplier handlers
  const handleCreateSupplier = (data: any) => {
    createSupplier.mutate(data, {
      onSuccess: () => toast.success("Fornecedor cadastrado"),
    });
  };

  const handleUpdateSupplier = (data: any) => {
    updateSupplier.mutate(data, {
      onSuccess: () => toast.success("Fornecedor atualizado"),
    });
  };

  const handleConfirmDeleteSupplier = () => {
    if (!deleteSupId) return;
    deleteSupplier.mutate(deleteSupId, {
      onSuccess: () => {
        toast.success("Fornecedor excluído");
        setDeleteSupId(null);
      },
    });
  };

  return {
    // Dialog state
    productDialogOpen,
    setProductDialogOpen,
    editingProduct,
    entradaDialogOpen,
    setEntradaDialogOpen,
    saidaDialogOpen,
    setSaidaDialogOpen,
    pedidoDialogOpen,
    setPedidoDialogOpen,
    editingOrder,
    deleteItemId,
    setDeleteItemId,
    deleteSupId,
    setDeleteSupId,

    // Mutation loading states
    isProductSubmitting: createItem.isPending || updateItem.isPending,
    isMovementSubmitting: createMovement.isPending,
    isOrderSubmitting: createOrder.isPending || updateOrder.isPending,
    isSupplierSubmitting: createSupplier.isPending || updateSupplier.isPending,

    // Handlers
    handleOpenNewProduct,
    handleEditProduct,
    handleProductSubmit,
    handleConfirmDeleteItem,
    handleEntradaSubmit,
    handleSaidaSubmit,
    handleOpenNewOrder,
    handleEditOrder,
    handleOrderSubmit,
    handleUpdateOrderStatus,
    handleCreateSupplier,
    handleUpdateSupplier,
    handleConfirmDeleteSupplier,
  };
}
