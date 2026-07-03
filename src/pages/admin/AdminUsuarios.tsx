import { useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Users, Search, Building2 } from "lucide-react";

import { useAdminUsers } from "@/hooks/useAdminClinics";
import { PageHeader } from "@/components/shared/PageHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";

const PAGE_SIZE = 30;

const ROLE_LABEL: Record<string, string> = {
  platform_admin: "Plataforma",
  admin_corporativo: "Admin corporativo",
  diretor: "Diretor",
  gestor_unidade: "Gestor unidade",
  gestao: "Gestão",
  medico: "Médico",
  recepcao: "Recepção",
  financeiro: "Financeiro",
  estoque: "Estoque",
  usuario: "Usuário",
};

const AdminUsuarios = () => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const { data, isLoading } = useAdminUsers({
    search: search.trim() || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const users = data?.data ?? [];
  const total = data?.count ?? 0;
  const hasNext = (page + 1) * PAGE_SIZE < total;

  return (
    <div className="space-y-6 motion-safe:animate-fade-in">
      <PageHeader
        title="Usuários"
        subtitle={`${total} ${total === 1 ? "usuário registrado" : "usuários registrados"} na plataforma`}
        icon={<Users className="h-5 w-5" />}
      />

      {/* Filtros */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Buscar por nome ou email..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          className="pl-9"
        />
      </div>

      {/* Lista */}
      <div className="card-premium overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Users}
              title="Nenhum usuário encontrado"
              description="Ajuste a busca ou crie uma clínica nova para registrar o primeiro usuário."
            />
          </div>
        ) : (
          <>
            <div className="hidden border-b border-border/60 bg-muted/30 px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[2fr_1.5fr_1fr_1fr_auto]">
              <span>Usuário</span>
              <span>Email</span>
              <span>Clínica</span>
              <span>Role</span>
              <span className="text-right">Cadastro</span>
            </div>
            <ul className="divide-y divide-border/60">
              {users.map((u) => (
                <li
                  key={u.user_id}
                  className="grid grid-cols-1 gap-2 px-5 py-3 sm:grid-cols-[2fr_1.5fr_1fr_1fr_auto] sm:items-center sm:gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {u.full_name?.charAt(0)?.toUpperCase() ?? "?"}
                    </div>
                    <p className="heading-card truncate">{u.full_name}</p>
                  </div>
                  <span className="truncate text-sm text-muted-foreground">
                    {u.email}
                  </span>
                  {u.clinic_id ? (
                    <Link
                      to={`/admin/clinicas/${u.clinic_id}`}
                      className="inline-flex min-w-0 items-center gap-1 truncate text-sm text-primary hover:underline"
                    >
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{u.clinic_name ?? "Clínica"}</span>
                    </Link>
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                  <span className="text-xs">
                    {u.role ? (
                      <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                        {ROLE_LABEL[u.role] ?? u.role}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground sm:text-right">
                    {format(parseISO(u.created_at), "dd/MM/yyyy")}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Paginação */}
      {(page > 0 || hasNext) && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Página {page + 1}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!hasNext}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsuarios;
