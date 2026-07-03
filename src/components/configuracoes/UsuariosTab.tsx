import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Users, Search, SlidersHorizontal } from "lucide-react";

import { useClinicAssignments } from "@/hooks/useClinicAssignments";
import { useAuth } from "@/hooks/useAuth";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import UserAssignmentDialog from "@/components/corporate/UserAssignmentDialog";
import UserFeaturesDialog from "@/components/configuracoes/UserFeaturesDialog";
import type { UserClinicAssignment } from "@/types/clinic";

interface AssignmentWithProfile extends UserClinicAssignment {
  profiles: {
    full_name: string;
    email: string;
    avatar_url: string | null;
  } | null;
}

const roleLabels: Record<string, string> = {
  admin_corporativo: "Admin Corporativo",
  diretor: "Diretor",
  gestor_unidade: "Gestor de Unidade",
  gestao: "Gestao",
  medico: "Medico",
  recepcao: "Recepcao",
  financeiro: "Financeiro",
  estoque: "Estoque",
  usuario: "Usuario",
};

const roleBadgeVariant = (role: string): "default" | "secondary" | "outline" => {
  if (role === "admin_corporativo" || role === "diretor") return "default";
  if (role === "gestor_unidade" || role === "gestao") return "secondary";
  return "outline";
};

const UsuariosTab = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const { assignments, isLoading, deleteAssignment } = useClinicAssignments(clinicId);

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] =
    useState<UserClinicAssignment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [featuresTarget, setFeaturesTarget] = useState<AssignmentWithProfile | null>(null);

  const rows = useMemo(() => {
    const typed = assignments as AssignmentWithProfile[];
    if (!search.trim()) return typed;
    const q = search.toLowerCase();
    return typed.filter(
      (a) =>
        (a.profiles?.full_name ?? "").toLowerCase().includes(q) ||
        (a.profiles?.email ?? "").toLowerCase().includes(q)
    );
  }, [assignments, search]);

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-4 w-4" />
            Usuarios da Unidade
          </h2>
          <p className="text-sm text-muted-foreground">
            Gerencie quem tem acesso a esta unidade e suas permissoes.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingAssignment(null);
            setDialogOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus className="h-4 w-4" />
          Adicionar Usuario
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Usuarios ({rows.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              Carregando...
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="h-10 w-10 text-muted-foreground/50 mb-3" />
              <p className="text-sm text-muted-foreground">
                {search
                  ? "Nenhum usuario encontrado"
                  : "Nenhum usuario atribuido a esta unidade"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[600px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead className="hidden sm:table-cell">E-mail</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Primaria</TableHead>
                    <TableHead className="text-right">Acoes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={a.profiles?.avatar_url || undefined} />
                            <AvatarFallback className="text-xs">
                              {getInitials(a.profiles?.full_name ?? "U")}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium">
                            {a.profiles?.full_name ?? "Sem nome"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground">
                        {a.profiles?.email ?? "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={roleBadgeVariant(a.role)} className="text-xs">
                          {roleLabels[a.role] ?? a.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {a.is_primary && (
                          <Badge variant="outline" className="text-[10px]">Primaria</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setFeaturesTarget(a)}
                            title="Acessos"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setEditingAssignment(a);
                              setDialogOpen(true);
                            }}
                            title="Editar"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(a.id)}
                            title="Remover"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <UserAssignmentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        existingAssignment={editingAssignment}
      />

      <UserFeaturesDialog
        open={!!featuresTarget}
        onOpenChange={(o) => !o && setFeaturesTarget(null)}
        assignment={featuresTarget}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover Atribuicao</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover esta atribuicao? O usuario perdera acesso a esta unidade.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) {
                  deleteAssignment.mutate(deleteTarget);
                  setDeleteTarget(null);
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default UsuariosTab;
