import { useState } from "react";
import { toast } from "sonner";
import type { FinancialTransaction, FinancialGoal } from "@/types/clinic";

interface FinancialMutations {
  createTransaction: { mutateAsync: (tx: any) => Promise<any>; isPending: boolean };
  updateTransaction: { mutateAsync: (tx: any) => Promise<any>; isPending: boolean };
  deleteTransaction: { mutateAsync: (id: string) => Promise<any>; isPending: boolean };
  createGoal: { mutateAsync: (goal: any) => Promise<any>; isPending: boolean };
  updateGoal: { mutateAsync: (goal: any) => Promise<any>; isPending: boolean };
  deleteGoal: { mutateAsync: (id: string) => Promise<any>; isPending: boolean };
}

export function useFinanceiroDialogs(mutations: FinancialMutations) {
  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinancialTransaction | null>(null);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);
  const [markPaidTx, setMarkPaidTx] = useState<FinancialTransaction | null>(null);
  const [deleteTxId, setDeleteTxId] = useState<string | null>(null);
  const [deleteGoalId, setDeleteGoalId] = useState<string | null>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [alertSettingsOpen, setAlertSettingsOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  const handleCreateTx = async (tx: Omit<FinancialTransaction, "id" | "created_at">) => {
    try {
      await mutations.createTransaction.mutateAsync(tx);
      toast.success("Lançamento criado com sucesso!");
      setTxDialogOpen(false);
      setEditingTx(null);
    } catch { toast.error("Erro ao salvar lançamento"); }
  };

  const handleUpdateTx = async (tx: Omit<FinancialTransaction, "id" | "created_at">) => {
    if (!editingTx) return;
    try {
      await mutations.updateTransaction.mutateAsync({ id: editingTx.id, ...tx });
      toast.success("Lançamento atualizado!");
      setTxDialogOpen(false);
      setEditingTx(null);
    } catch { toast.error("Erro ao atualizar"); }
  };

  const handleDeleteTx = async () => {
    if (!deleteTxId) return;
    try {
      await mutations.deleteTransaction.mutateAsync(deleteTxId);
      toast.success("Lançamento excluído");
      setDeleteTxId(null);
    } catch { toast.error("Erro ao excluir"); }
  };

  const handleMarkPaid = async (id: string, updates: Partial<FinancialTransaction>) => {
    try {
      await mutations.updateTransaction.mutateAsync({ id, ...updates });
      toast.success("Pagamento confirmado!");
      setMarkPaidTx(null);
    } catch { toast.error("Erro ao confirmar pagamento"); }
  };

  const handleCreateGoal = async (goal: Omit<FinancialGoal, "id" | "created_at" | "updated_at">) => {
    try {
      if (editingGoal) {
        await mutations.updateGoal.mutateAsync({ id: editingGoal.id, ...goal });
        toast.success("Meta atualizada!");
      } else {
        await mutations.createGoal.mutateAsync(goal);
        toast.success("Meta definida com sucesso!");
      }
      setGoalDialogOpen(false);
      setEditingGoal(null);
    } catch { toast.error("Erro ao salvar meta"); }
  };

  const handleDeleteGoal = async () => {
    if (!deleteGoalId) return;
    try {
      await mutations.deleteGoal.mutateAsync(deleteGoalId);
      toast.success("Meta excluída");
      setDeleteGoalId(null);
    } catch { toast.error("Erro ao excluir meta"); }
  };

  return {
    // Dialog state
    txDialogOpen,
    setTxDialogOpen,
    editingTx,
    setEditingTx,
    goalDialogOpen,
    setGoalDialogOpen,
    editingGoal,
    setEditingGoal,
    markPaidTx,
    setMarkPaidTx,
    deleteTxId,
    setDeleteTxId,
    deleteGoalId,
    setDeleteGoalId,
    categoryManagerOpen,
    setCategoryManagerOpen,
    alertSettingsOpen,
    setAlertSettingsOpen,
    exportDialogOpen,
    setExportDialogOpen,

    // Loading state
    isTxSubmitting: mutations.createTransaction.isPending || mutations.updateTransaction.isPending,
    isGoalSubmitting: mutations.createGoal.isPending || mutations.updateGoal.isPending,

    // Handlers
    handleCreateTx,
    handleUpdateTx,
    handleDeleteTx,
    handleMarkPaid,
    handleCreateGoal,
    handleDeleteGoal,
    txSubmitHandler: editingTx ? handleUpdateTx : handleCreateTx,
  };
}
