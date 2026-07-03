import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Users, Search } from "lucide-react";

import { useClinicAssignments } from "@/hooks/useClinicAssignments";
import { useAccessibleClinics } from "@/hooks/useAccessibleClinics";
import { useCorporate } from "@/hooks/useCorporateAuth";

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
import type { UserClinicAssignment } from "@/types/clinic";

const roleLabels: Record<string, string> = {
  admin_corporativo: "Admin Corporativo",
  diretor: "Diretor",
  gestor_unidade: "Gestor de Unidade",
  gestao: "Gestão",
  medico: "Médico",
  recepcao: "Recepção",
  financeiro: "Financeiro",
  estoque: "Estoque",
  usuario: "Usuário",
};

const roleBadgeVariant = (role: string): "default" | "secondary" | "outline" => {
  if (role === "admin_corporativo" || role === "diretor") return "default";
  if (role === "gestor_unidade" || role === "gestao") return "secondary";
  return "outline";
};

interface AssignmentWithProfile extends UserClinicAssignment {
  profiles: {
    full_name: string;
    email: string;
    avatar_url: string | null;
  } | null;
}

interface GroupedUser {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  assignments: AssignmentWithProfile[];
}

const Usuarios = () => {
  const { assignments, isLoading, deleteAssignment } = useClinicAssignments();
  const { clinics } = useAccessibleClinics();
  const { isCorporateUser } = useCorporate();

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] =
    useState<UserClinicAssignment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Build a clinic ID -> name map for fast lookups
  const clinicMap = useMemo(() => {
    const map = new Map<string, string>();
    clinics.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [clinics]);

  // Group assignments by user_id
  const groupedUsers = useMemo<GroupedUser[]>(() => {
    const map = new Map<string, GroupedUser>();

    (assignments as AssignmentWithProfile[]).forEach((a) => {
      const existing = map.get(a.user_id);
      if (existing) {
        existing.assignments.push(a);
      } else {
        map.set(a.user_id, {
          userId: a.user_id,
          name: a.profiles?.full_name || "Sem nome",
          email: a.profiles?.email || "",
          avatarUrl: a.profiles?.avatar_url || null,
          assignments: [a],
        });
      }
    });

    return Array.from(map.values());
  }, [assignments]);

  // Filter by search
  const filteredUsers = useMemo(() => {
    if (!search.trim()) return groupedUsers;
    const q = search.toLowerCase();
    return groupedUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [groupedUsers, search]);

  const handleEdit = (assignment: UserClinicAssignment) => {
    setEditingAssignment(assignment);
    setDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingAssignment(null);
    setDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (deleteTarget) {
      deleteAssignment.mutate(deleteTarget);
      setDeleteTarget(null);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Users className="h-6 w-6" />
            Gestão de Usuários
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerenciar acessos e permissões
          </p>
        </div>
        <Button onClick={handleAdd}>
          <Plus className="mr-2 h-4 w-4" />
          Adicionar Usuário
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Usuários ({filteredUsers.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              Carregando usuários...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="h-10 w-10 text-muted-foreground/50 mb-3" />
              <p className="text-sm text-muted-foreground">
                {search
                  ? "Nenhum usuário encontrado para esta busca"
                  : "Nenhum usuário atribuído ainda"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
            <Table className="min-w-[600px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="hidden sm:table-cell">E-mail</TableHead>
                  <TableHead className="hidden md:table-cell">Unidade(s)</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.userId}>
                    {/* Nome + Avatar */}
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user.avatarUrl || undefined} />
                          <AvatarFallback className="text-xs">
                            {getInitials(user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{user.name}</span>
                      </div>
                    </TableCell>

                    {/* Email */}
                    <TableCell className="hidden sm:table-cell text-muted-foreground">
                      {user.email}
                    </TableCell>

                    {/* Clinics */}
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {user.assignments.map((a) => (
                          <Badge
                            key={a.id}
                            variant="outline"
                            className="text-xs"
                          >
                            {a.clinic_id
                              ? clinicMap.get(a.clinic_id) || "Unidade"
                              : "Corporativo"}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>

                    {/* Roles */}
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {[
                          ...new Set(user.assignments.map((a) => a.role)),
                        ].map((role) => (
                          <Badge
                            key={role}
                            variant={roleBadgeVariant(role)}
                            className="text-xs"
                          >
                            {roleLabels[role] || role}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {user.assignments.map((a) => (
                          <div key={a.id} className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleEdit(a)}
                              title="Editar atribuição"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => setDeleteTarget(a.id)}
                              title="Remover atribuição"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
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

      {/* Assignment Dialog */}
      <UserAssignmentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        existingAssignment={editingAssignment}
      />

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover Atribuição</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover esta atribuição? O usuário perderá
              acesso à unidade associada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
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

export default Usuarios;
