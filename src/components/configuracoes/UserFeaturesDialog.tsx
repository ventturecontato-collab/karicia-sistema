import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FEATURE_MODULES,
  subFeaturesForSlug,
  moduleKey,
  subKey,
  roleAllows,
} from "@/config/features";
import { useManageUserFeatures } from "@/hooks/useFeatureAccess";
import type { AppRole } from "@/types/clinic";

interface TargetAssignment {
  user_id: string;
  clinic_id: string;
  role: AppRole;
  profiles?: { full_name: string | null } | null;
}

interface UserFeaturesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignment: TargetAssignment | null;
}

const UserFeaturesDialog = ({ open, onOpenChange, assignment }: UserFeaturesDialogProps) => {
  const { overrides, setOverride, resetAll } = useManageUserFeatures(
    assignment?.user_id,
    assignment?.clinic_id,
  );

  if (!assignment) return null;

  const role = assignment.role;
  const userName = assignment.profiles?.full_name ?? "usuário";

  const toggle = (key: string, value: boolean, preset: boolean) => {
    // Se voltar ao padrão do papel, apaga o override (herda o preset).
    setOverride.mutate({ key, enabled: value === preset ? null : value });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Acessos de {userName}</DialogTitle>
          <DialogDescription>
            Ligue/desligue módulos e subsessões para este usuário. O padrão segue o papel
            (<strong>{role}</strong>); o que você mudar aqui sobrescreve só para esta pessoa.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[55vh] pr-3">
          <div className="space-y-1">
            {FEATURE_MODULES.map((mod) => {
              const Icon = mod.icon;
              const modK = moduleKey(mod.slug);
              const preset = roleAllows(mod.defaultRoles, [role]);
              const moduleOn = modK in overrides ? overrides[modK] : preset;
              const subs = subFeaturesForSlug(mod.slug);

              return (
                <div key={mod.slug} className="rounded-lg border border-border">
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{mod.label}</p>
                      <p className="text-xs text-muted-foreground">
                        Padrão do papel: {preset ? "visível" : "oculto"}
                      </p>
                    </div>
                    <Switch
                      checked={moduleOn}
                      onCheckedChange={(v) => toggle(modK, v, preset)}
                      aria-label={`Acesso a ${mod.label}`}
                    />
                  </div>

                  {moduleOn && subs.length > 0 && (
                    <div className="space-y-0.5 border-t border-border px-3 py-2">
                      {subs.map((sub) => {
                        const sK = subKey(mod.slug, sub.key);
                        const subOn = sK in overrides ? overrides[sK] : true;
                        return (
                          <div key={sub.key} className="flex items-center gap-3 py-1 pl-11">
                            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                              {sub.label}
                            </span>
                            <Switch
                              checked={subOn}
                              onCheckedChange={(v) => toggle(sK, v, true)}
                              aria-label={`Acesso a ${mod.label} / ${sub.label}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button
            variant="ghost"
            onClick={() => resetAll.mutate()}
            disabled={resetAll.isPending}
            className="text-muted-foreground"
          >
            Restaurar padrão
          </Button>
          <Button onClick={() => onOpenChange(false)}>Concluir</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default UserFeaturesDialog;
