import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Plus, Pencil, Trash2, Search, MessageSquare } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useAuth } from "@/hooks/useAuth";
import { usePlaybookObjections, useDeleteObjection } from "@/hooks/usePlaybook";

const PlaybookTab = () => {
  const navigate = useNavigate();
  const { data: objections = [], isLoading } = usePlaybookObjections({ onlyActive: false });
  const deleteObjection = useDeleteObjection();
  const { roles } = useAuth();

  const canEdit = useMemo(
    () =>
      (roles ?? []).some((r) =>
        ["gestao", "admin_corporativo", "diretor", "platform_admin"].includes(r),
      ),
    [roles],
  );

  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return objections;
    return objections.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        (o.category ?? "").toLowerCase().includes(q) ||
        (o.description ?? "").toLowerCase().includes(q),
    );
  }, [objections, query]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight inline-flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Playbook de objeções
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Configure os fluxos de resposta para cada objeção. O SDR vê esse painel
            no lado direito do chat do lead e clica pra inserir cada mensagem.
          </p>
        </div>
        {canEdit && (
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => navigate("/crm/playbook/new")}
          >
            <Plus className="h-4 w-4" />
            Nova objeção
          </Button>
        )}
      </header>

      <div className="relative max-w-md">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar objeção..."
          className="pl-8"
        />
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : objections.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-muted-foreground/40" />
          <p className="mt-3 text-sm font-medium">Nenhuma objeção cadastrada</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {canEdit
              ? 'Clique em "Nova objeção" pra começar a construir o playbook.'
              : "A gestão ainda não configurou objeções."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((obj) => {
            const totalResponses = obj.steps.reduce(
              (sum, s) => sum + s.responses.length,
              0,
            );
            const borderStyle = obj.color
              ? { borderLeftWidth: 4, borderLeftColor: obj.color }
              : undefined;
            return (
              <Card
                key={obj.id}
                className={obj.is_active ? "" : "opacity-60"}
                style={borderStyle}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-sm leading-tight">
                        {obj.title}
                      </CardTitle>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {obj.category && (
                          <Badge
                            variant="outline"
                            className="h-4 text-[10px]"
                            style={obj.color ? { borderColor: obj.color, color: obj.color } : undefined}
                          >
                            {obj.category}
                          </Badge>
                        )}
                        {!obj.is_active && (
                          <Badge variant="outline" className="h-4 text-[10px]">
                            Inativa
                          </Badge>
                        )}
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex shrink-0 gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => navigate(`/crm/playbook/${obj.id}/edit`)}
                          aria-label="Editar"
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeletingId(obj.id)}
                          aria-label="Remover"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {obj.description && (
                    <p className="mb-2 line-clamp-2 text-xs text-muted-foreground">
                      {obj.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {obj.steps.length}{" "}
                      {obj.steps.length === 1 ? "passo" : "passos"}
                    </span>
                    <span aria-hidden>·</span>
                    <span>
                      {totalResponses}{" "}
                      {totalResponses === 1 ? "resposta" : "respostas"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {filtered.length === 0 && (
            <p className="col-span-full py-6 text-center text-xs text-muted-foreground">
              Nenhuma objeção bate com "{query}".
            </p>
          )}
        </div>
      )}

      <AlertDialog
        open={!!deletingId}
        onOpenChange={(o) => !o && setDeletingId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover essa objeção?</AlertDialogTitle>
            <AlertDialogDescription>
              Todos os passos e variações vinculados serão deletados. Essa ação
              não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deletingId) {
                  deleteObjection.mutate(deletingId, {
                    onSuccess: () => setDeletingId(null),
                  });
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Sim, remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PlaybookTab;
