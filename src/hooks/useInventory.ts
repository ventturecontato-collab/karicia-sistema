import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { format, addDays, startOfMonth as dateFnsStartOfMonth } from "date-fns";
import type {
  InventoryItem,
  Supplier,
  InventoryMovement,
  PurchaseOrder,
  PurchaseOrderItem,
} from "@/types/clinic";

// ---------------------------------------------------------------------------
// Filter interfaces
// ---------------------------------------------------------------------------

export interface InventoryFilters {
  search?: string;
  category?: string;
  status?: "all" | "in_stock" | "low" | "zero" | "expiring" | "expired";
  supplierId?: string;
  page?: number;
  pageSize?: number;
}

export interface MovementFilters {
  itemId?: string;
  type?: "entrada" | "saida";
  dateFrom?: string;
  dateTo?: string;
  reason?: string;
}

export interface OrderFilters {
  status?: PurchaseOrder["status"];
}

// ---------------------------------------------------------------------------
// Helper – date boundaries
// ---------------------------------------------------------------------------

const today = () => format(new Date(), "yyyy-MM-dd");

const in30Days = () => format(addDays(new Date(), 30), "yyyy-MM-dd");

const monthStart = () => format(dateFnsStartOfMonth(new Date()), "yyyy-MM-dd");

// ---------------------------------------------------------------------------
// 1. useInventoryItems
// ---------------------------------------------------------------------------

export function useInventoryItems(filters?: InventoryFilters, enabled = true) {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["inventory-items", clinicId, filters],
    queryFn: async () => {
      if (!clinicId) return { data: [] as InventoryItem[], count: 0 };

      let query = supabase
        .from("inventory_items")
        .select("*")
        .eq("clinic_id", clinicId);

      if (filters?.search) {
        const term = `%${filters.search}%`;
        query = query.or(`name.ilike.${term},sku.ilike.${term},barcode.ilike.${term}`);
      }

      if (filters?.category) {
        query = query.eq("category", filters.category);
      }

      if (filters?.supplierId) {
        query = query.eq("supplier_id", filters.supplierId);
      }

      query = query.order("name");

      const { data, error } = await query;
      if (error) throw error;

      let items = (data || []) as InventoryItem[];

      // Client-side status filtering (computed fields)
      if (filters?.status && filters.status !== "all") {
        const now = today();
        const soon = in30Days();

        items = items.filter((item) => {
          switch (filters.status) {
            case "in_stock":
              return item.quantity >= item.min_quantity;
            case "low":
              return item.quantity > 0 && item.quantity < item.min_quantity;
            case "zero":
              return item.quantity === 0;
            case "expiring":
              return (
                item.expiry_date != null &&
                item.expiry_date >= now &&
                item.expiry_date <= soon
              );
            case "expired":
              return item.expiry_date != null && item.expiry_date < now;
            default:
              return true;
          }
        });
      }

      const totalFiltered = items.length;
      const pg = filters?.page || 0;
      const sz = filters?.pageSize || 20;
      const paginated = items.slice(pg * sz, (pg + 1) * sz);
      return { data: paginated, count: totalFiltered };
    },
    enabled: !!clinicId && enabled,
    staleTime: 30_000,
  });
}

// ---------------------------------------------------------------------------
// 2. useInventoryStats
// ---------------------------------------------------------------------------

export function useInventoryStats(enabled = true) {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["inventory-stats", clinicId],
    queryFn: async () => {
      if (!clinicId) {
        return {
          totalValue: 0,
          totalItems: 0,
          lowStockCount: 0,
          zeroStockCount: 0,
          expiringCount: 0,
          expiredCount: 0,
          monthEntries: 0,
          monthExits: 0,
          pendingOrders: 0,
          pendingOrdersValue: 0,
          topConsumed: [] as { name: string; quantity: number }[],
        };
      }

      // Fetch items, movements for this month, and pending orders in parallel
      const [itemsRes, movementsRes, ordersRes] = await Promise.all([
        supabase
          .from("inventory_items")
          .select("*")
          .eq("clinic_id", clinicId),
        supabase
          .from("inventory_movements")
          .select("*, item:inventory_items!item_id(name)")
          .eq("clinic_id", clinicId)
          .gte("movement_date", monthStart()),
        supabase
          .from("purchase_orders")
          .select("*")
          .eq("clinic_id", clinicId)
          .in("status", ["rascunho", "enviado", "aguardando"]),
      ]);

      if (itemsRes.error) throw itemsRes.error;
      if (movementsRes.error) throw movementsRes.error;
      if (ordersRes.error) throw ordersRes.error;

      const items = (itemsRes.data || []) as InventoryItem[];
      const movements = (movementsRes.data || []) as (InventoryMovement & {
        item?: { name: string };
      })[];
      const orders = (ordersRes.data || []) as PurchaseOrder[];

      const now = today();
      const soon = in30Days();

      // Items stats
      let totalValue = 0;
      let lowStockCount = 0;
      let zeroStockCount = 0;
      let expiringCount = 0;
      let expiredCount = 0;

      for (const item of items) {
        totalValue += (item.cost_per_unit || 0) * item.quantity;

        if (item.quantity === 0) {
          zeroStockCount++;
        } else if (item.quantity < item.min_quantity) {
          lowStockCount++;
        }

        if (item.expiry_date) {
          if (item.expiry_date < now) {
            expiredCount++;
          } else if (item.expiry_date <= soon) {
            expiringCount++;
          }
        }
      }

      // Movement stats
      let monthEntries = 0;
      let monthExits = 0;
      const exitMap = new Map<string, { name: string; quantity: number }>();

      for (const mov of movements) {
        const value = mov.total_cost || (mov.unit_cost || 0) * mov.quantity;
        if (mov.movement_type === "entrada") {
          monthEntries += value;
        } else {
          monthExits += value;

          // Track top consumed
          const itemName = mov.item?.name || mov.item_id;
          const existing = exitMap.get(mov.item_id);
          if (existing) {
            existing.quantity += mov.quantity;
          } else {
            exitMap.set(mov.item_id, { name: itemName, quantity: mov.quantity });
          }
        }
      }

      const topConsumed = Array.from(exitMap.values())
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);

      // Orders stats
      let pendingOrdersValue = 0;
      for (const order of orders) {
        pendingOrdersValue += order.total_amount || 0;
      }

      return {
        totalValue,
        totalItems: items.length,
        lowStockCount,
        zeroStockCount,
        expiringCount,
        expiredCount,
        monthEntries,
        monthExits,
        pendingOrders: orders.length,
        pendingOrdersValue,
        topConsumed,
      };
    },
    enabled: !!clinicId && enabled,
    staleTime: 30_000,
  });
}

// ---------------------------------------------------------------------------
// 3. useSuppliers
// ---------------------------------------------------------------------------

export function useSuppliers(enabled = true) {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["suppliers", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("suppliers")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("name");
      if (error) throw error;
      return (data || []) as Supplier[];
    },
    enabled: !!clinicId && enabled,
    staleTime: 60_000,
  });
}

// ---------------------------------------------------------------------------
// 4. useInventoryMovements
// ---------------------------------------------------------------------------

export function useInventoryMovements(filters?: MovementFilters, enabled = true) {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["inventory-movements", clinicId, filters],
    queryFn: async () => {
      if (!clinicId) return [];

      let query = supabase
        .from("inventory_movements")
        .select("*, item:inventory_items!item_id(id, name, sku, unit)")
        .eq("clinic_id", clinicId);

      if (filters?.itemId) {
        query = query.eq("item_id", filters.itemId);
      }

      if (filters?.type) {
        query = query.eq("movement_type", filters.type);
      }

      if (filters?.dateFrom) {
        query = query.gte("movement_date", filters.dateFrom);
      }

      if (filters?.dateTo) {
        query = query.lte("movement_date", filters.dateTo);
      }

      if (filters?.reason) {
        query = query.eq("reason", filters.reason);
      }

      query = query
        .order("movement_date", { ascending: false })
        .order("created_at", { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as InventoryMovement[];
    },
    enabled: !!clinicId && enabled,
    staleTime: 30_000,
  });
}

// ---------------------------------------------------------------------------
// 5. usePurchaseOrders
// ---------------------------------------------------------------------------

export function usePurchaseOrders(filters?: OrderFilters, enabled = true) {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["purchase-orders", clinicId, filters],
    queryFn: async () => {
      if (!clinicId) return [];

      let query = supabase
        .from("purchase_orders")
        .select("*, supplier:suppliers!supplier_id(id, name, phone, email)")
        .eq("clinic_id", clinicId);

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }

      query = query.order("created_at", { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as PurchaseOrder[];
    },
    enabled: !!clinicId && enabled,
    staleTime: 30_000,
  });
}

// ---------------------------------------------------------------------------
// 6. Mutations – Inventory Items
// ---------------------------------------------------------------------------

export function useCreateItem() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      item: Omit<InventoryItem, "id" | "clinic_id" | "created_at" | "updated_at">
    ) => {
      if (!profile?.clinic_id) throw new Error("Clínica não encontrada");

      const payload = { ...item, clinic_id: profile.clinic_id };

      const { data, error } = await supabase
        .from("inventory_items")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;

      const created = data as InventoryItem;

      // Create initial movement if quantity > 0
      if (created.quantity > 0) {
        const { error: movError } = await supabase
          .from("inventory_movements")
          .insert({
            clinic_id: profile.clinic_id,
            item_id: created.id,
            movement_type: "entrada",
            quantity: created.quantity,
            unit_cost: created.cost_per_unit,
            total_cost: (created.cost_per_unit || 0) * created.quantity,
            reason: "estoque_inicial",
            movement_date: new Date().toISOString(),
            performed_by: profile.id,
          });
        if (movError) {
          console.error("Failed to create initial movement:", movError);
        }
      }

      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-stats"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-movements"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao criar item", { description: error.message });
    },
  });
}

export function useUpdateItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<InventoryItem> & { id: string }) => {
      const { data, error } = await supabase
        .from("inventory_items")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as InventoryItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-stats"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao atualizar item", { description: error.message });
    },
  });
}

export function useDeleteItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("inventory_items")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-stats"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-movements"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao excluir item", { description: error.message });
    },
  });
}

// ---------------------------------------------------------------------------
// 7. Mutations – Inventory Movements
// ---------------------------------------------------------------------------

export function useCreateMovement() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      movement: Omit<InventoryMovement, "id" | "clinic_id" | "created_at" | "item">
    ) => {
      if (!profile?.clinic_id) throw new Error("Clínica não encontrada");

      // Fetch current item to validate saida
      const { data: itemData, error: itemError } = await supabase
        .from("inventory_items")
        .select("quantity")
        .eq("id", movement.item_id)
        .single();
      if (itemError) throw itemError;

      const currentItem = itemData as { quantity: number };

      if (
        movement.movement_type === "saida" &&
        movement.quantity > currentItem.quantity
      ) {
        throw new Error(
          `Quantidade insuficiente em estoque. Disponível: ${currentItem.quantity}`
        );
      }

      // Insert movement
      const payload = {
        ...movement,
        clinic_id: profile.clinic_id,
        performed_by: movement.performed_by || profile.id,
      };

      const { data, error } = await supabase
        .from("inventory_movements")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;

      // Update item quantity
      const delta =
        movement.movement_type === "entrada"
          ? movement.quantity
          : -movement.quantity;
      const newQuantity = currentItem.quantity + delta;

      const { error: updateError } = await supabase
        .from("inventory_items")
        .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
        .eq("id", movement.item_id);
      if (updateError) throw updateError;

      return data as InventoryMovement;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-movements"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-stats"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao registrar movimentação", {
        description: error.message,
      });
    },
  });
}

// ---------------------------------------------------------------------------
// 8. Mutations – Suppliers
// ---------------------------------------------------------------------------

export function useCreateSupplier() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      supplier: Omit<Supplier, "id" | "clinic_id" | "created_at" | "updated_at">
    ) => {
      if (!profile?.clinic_id) throw new Error("Clínica não encontrada");

      const payload = { ...supplier, clinic_id: profile.clinic_id };

      const { data, error } = await supabase
        .from("suppliers")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data as Supplier;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao criar fornecedor", { description: error.message });
    },
  });
}

export function useUpdateSupplier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<Supplier> & { id: string }) => {
      const { data, error } = await supabase
        .from("suppliers")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Supplier;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao atualizar fornecedor", {
        description: error.message,
      });
    },
  });
}

export function useDeleteSupplier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("suppliers")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao excluir fornecedor", {
        description: error.message,
      });
    },
  });
}

// ---------------------------------------------------------------------------
// 9. Mutations – Purchase Orders
// ---------------------------------------------------------------------------

export function useCreateOrder() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      order: Omit<PurchaseOrder, "id" | "clinic_id" | "created_at" | "updated_at" | "supplier" | "items"> & {
        items?: Omit<PurchaseOrderItem, "id" | "order_id" | "item">[];
      }
    ) => {
      if (!profile?.clinic_id) throw new Error("Clínica não encontrada");

      const { items, ...orderData } = order;
      const payload = {
        ...orderData,
        clinic_id: profile.clinic_id,
        created_by: profile.id,
      };

      const { data, error } = await supabase
        .from("purchase_orders")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;

      const created = data as PurchaseOrder;

      // Insert order items if provided
      if (items && items.length > 0) {
        const orderItems = items.map((item) => ({
          ...item,
          order_id: created.id,
        }));

        const { error: itemsError } = await supabase
          .from("purchase_order_items")
          .insert(orderItems);
        if (itemsError) throw itemsError;
      }

      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-stats"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao criar pedido de compra", {
        description: error.message,
      });
    },
  });
}

export function useUpdateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      items,
      ...updates
    }: Partial<PurchaseOrder> & {
      id: string;
      items?: Omit<PurchaseOrderItem, "id" | "order_id" | "item">[];
    }) => {
      // Remove relation fields that aren't actual columns
      const { supplier: _supplier, items: _existingItems, ...cleanUpdates } = updates;

      const { data, error } = await supabase
        .from("purchase_orders")
        .update(cleanUpdates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;

      // Replace order items if provided
      if (items !== undefined) {
        // Delete existing items
        const { error: deleteError } = await supabase
          .from("purchase_order_items")
          .delete()
          .eq("order_id", id);
        if (deleteError) throw deleteError;

        // Insert new items
        if (items.length > 0) {
          const orderItems = items.map((item) => ({
            ...item,
            order_id: id,
          }));

          const { error: insertError } = await supabase
            .from("purchase_order_items")
            .insert(orderItems);
          if (insertError) throw insertError;
        }
      }

      return data as PurchaseOrder;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-stats"] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao atualizar pedido de compra", {
        description: error.message,
      });
    },
  });
}
