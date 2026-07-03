import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, Lock } from "lucide-react";
import { useCategories, type FinancialCategory } from "@/hooks/useCategories";
import { ICON_MAP } from "./CategoryBadge";
import CategoryFormDialog from "./CategoryFormDialog";
import { Tag } from "lucide-react";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export default function CategoryManager({ open, onOpenChange }: Props) {
  const { categories, createCategory, updateCategory, deleteCategory, countUsage, reassignAndDelete, clinicId } = useCategories();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinancialCategory | null>(null);
  const [usageCount, setUsageCount] = useState(0);
  const [reassignTo, setReassignTo] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const receitas = categories.filter((c) => c.type === "receita");
  const despesas = categories.filter((c) => c.type === "despesa");

  const handleSave = async (data: any) => {
    try {
      if (editing) {
        await updateCategory.mutateAsync({ id: editing.id, ...data });
        toast.success("Categoria atualizada!");
      } else {
        if (!clinicId) { toast.error("Clínica não encontrada"); return; }
        await createCategory.mutateAsync({ ...data, clinic_id: clinicId });
        toast.success("Categoria criada!");
      }
      setFormOpen(false);
      setEditing(null);
    } catch (e: any) {
      if (e?.message?.includes("duplicate")) {
        toast.error("Já existe uma categoria com este nome");
      } else {
        toast.error("Erro ao salvar categoria");
      }
    }
  };

  const handleToggleActive = async (cat: FinancialCategory) => {
    try {
      await updateCategory.mutateAsync({ id: cat.id, is_active: !cat.is_active });
    } catch {
      toast.error("Erro ao atualizar categoria");
    }
  };

  const handleDeleteClick = async (cat: FinancialCategory) => {
    const count = await countUsage(cat.name);
    setUsageCount(count);
    setReassignTo("");
    setDeleteTarget(cat);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      if (usageCount > 0 && reassignTo) {
        await reassignAndDelete(deleteTarget.name, reassignTo, deleteTarget.id);
      } else {
        await deleteCategory.mutateAsync(deleteTarget.id);
      }
      toast.success("Categoria excluída");
      setDeleteTarget(null);
    } catch {
      toast.error("Erro ao excluir");
    } finally {
      setDeleteLoading(false);
    }
  };

  const renderList = (list: FinancialCategory[]) => (
    <div className="space-y-1">
      {list.map((cat) => {
        const Icon = ICON_MAP[cat.icon_name] || Tag;
        return (
          <div key={cat.id} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
            <div className="flex items-center gap-3">
              <div className="h-7 w-7 rounded-full flex items-center justify-center" style={{ backgroundColor: `${cat.color_hex}20` }}>
                <Icon className="h-4 w-4" style={{ color: cat.color_hex }} />
              </div>
              <span className="text-sm font-medium">{cat.name}</span>
              {cat.is_default && (
                <Badge variant="outline" className="text-[10px] gap-1">
                  <Lock className="h-2.5 w-2.5" /> Padrão
                </Badge>
              )}
              {!cat.is_active && <Badge variant="secondary" className="text-[10px]">Inativa</Badge>}
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={cat.is_active} onCheckedChange={() => handleToggleActive(cat)} />
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(cat); setFormOpen(true); }}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              {!cat.is_default && (
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteClick(cat)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const otherCats = deleteTarget
    ? categories.filter((c) => c.type === deleteTarget.type && c.id !== deleteTarget.id && c.is_active)
    : [];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Gerenciar Categorias</DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="receita">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="receita">Receitas ({receitas.length})</TabsTrigger>
              <TabsTrigger value="despesa">Despesas ({despesas.length})</TabsTrigger>
            </TabsList>
            <div className="mt-3 mb-3">
              <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Plus className="h-4 w-4 mr-1" /> Nova Categoria
              </Button>
            </div>
            <TabsContent value="receita">{renderList(receitas)}</TabsContent>
            <TabsContent value="despesa">{renderList(despesas)}</TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <CategoryFormDialog
        open={formOpen}
        onOpenChange={(v) => { setFormOpen(v); if (!v) setEditing(null); }}
        onSubmit={handleSave}
        editData={editing}
        loading={createCategory.isPending || updateCategory.isPending}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Categoria</AlertDialogTitle>
            <AlertDialogDescription>
              {usageCount > 0
                ? `Esta categoria possui ${usageCount} lançamento${usageCount > 1 ? "s" : ""}. Selecione para qual categoria mover antes de excluir.`
                : "Tem certeza que deseja excluir esta categoria?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {usageCount > 0 && (
            <Select value={reassignTo} onValueChange={setReassignTo}>
              <SelectTrigger><SelectValue placeholder="Mover lançamentos para..." /></SelectTrigger>
              <SelectContent>
                {otherCats.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteLoading || (usageCount > 0 && !reassignTo)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteLoading ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
