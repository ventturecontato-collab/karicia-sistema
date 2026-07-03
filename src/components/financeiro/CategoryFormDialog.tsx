import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check } from "lucide-react";
import { ICON_MAP } from "./CategoryBadge";
import type { FinancialCategory } from "@/hooks/useCategories";

const PRESET_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444",
  "#8B5CF6", "#EC4899", "#06B6D4", "#F97316",
  "#14B8A6", "#6366F1", "#84CC16", "#A855F7",
  "#0EA5E9", "#D946EF", "#64748B", "#78716C",
];

const ICON_NAMES = Object.keys(ICON_MAP);

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (data: {
    name: string;
    type: "receita" | "despesa";
    color_hex: string;
    icon_name: string;
    is_active: boolean;
    keywords: string[];
  }) => void;
  editData?: FinancialCategory | null;
  loading?: boolean;
}

export default function CategoryFormDialog({ open, onOpenChange, onSubmit, editData, loading }: Props) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"receita" | "despesa">("receita");
  const [colorHex, setColorHex] = useState("#3B82F6");
  const [iconName, setIconName] = useState("Tag");
  const [isActive, setIsActive] = useState(true);
  const [keywordsInput, setKeywordsInput] = useState("");
  const [iconSearch, setIconSearch] = useState("");

  useEffect(() => {
    if (editData) {
      setName(editData.name);
      setType(editData.type);
      setColorHex(editData.color_hex);
      setIconName(editData.icon_name);
      setIsActive(editData.is_active);
      setKeywordsInput(editData.keywords.join(", "));
    } else {
      setName("");
      setType("receita");
      setColorHex("#3B82F6");
      setIconName("Tag");
      setIsActive(true);
      setKeywordsInput("");
    }
    setIconSearch("");
  }, [editData, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const keywords = keywordsInput.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
    onSubmit({ name: name.trim(), type, color_hex: colorHex, icon_name: iconName, is_active: isActive, keywords });
  };

  const filteredIcons = iconSearch
    ? ICON_NAMES.filter((n) => n.toLowerCase().includes(iconSearch.toLowerCase()))
    : ICON_NAMES;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editData ? "Editar Categoria" : "Nova Categoria"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Consultas" maxLength={50} />
            </div>
            <div className="space-y-2">
              <Label>Tipo *</Label>
              <Select value={type} onValueChange={(v) => setType(v as any)} disabled={!!editData}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="receita">Receita</SelectItem>
                  <SelectItem value="despesa">Despesa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Color Picker */}
          <div className="space-y-2">
            <Label>Cor</Label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColorHex(c)}
                  className="relative h-8 w-8 rounded-full border-2 transition-transform hover:scale-110"
                  style={{ backgroundColor: c, borderColor: colorHex === c ? "hsl(var(--foreground))" : "transparent" }}
                >
                  {colorHex === c && <Check className="absolute inset-0 m-auto h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
            <Input
              value={colorHex}
              onChange={(e) => setColorHex(e.target.value)}
              placeholder="#3B82F6"
              className="mt-1 w-32 font-mono text-xs"
              maxLength={7}
            />
          </div>

          {/* Icon Selector */}
          <div className="space-y-2">
            <Label>Ícone</Label>
            <Input
              value={iconSearch}
              onChange={(e) => setIconSearch(e.target.value)}
              placeholder="Buscar ícone..."
              className="text-xs"
            />
            <div className="grid grid-cols-6 gap-1 max-h-[180px] overflow-y-auto rounded-md border p-2">
              {filteredIcons.map((iName) => {
                const Icon = ICON_MAP[iName];
                return (
                  <button
                    key={iName}
                    type="button"
                    onClick={() => setIconName(iName)}
                    className={`flex flex-col items-center gap-0.5 rounded-md p-2 text-[9px] transition-colors hover:bg-accent ${
                      iconName === iName ? "bg-primary/10 ring-1 ring-primary" : ""
                    }`}
                    title={iName}
                  >
                    <Icon className="h-5 w-5" style={{ color: colorHex }} />
                    <span className="truncate w-full text-center text-muted-foreground">{iName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Keywords */}
          <div className="space-y-2">
            <Label>Palavras-chave (auto-sugestão)</Label>
            <Input
              value={keywordsInput}
              onChange={(e) => setKeywordsInput(e.target.value)}
              placeholder="consulta, atendimento, sessão"
              className="text-sm"
            />
            <p className="text-[10px] text-muted-foreground">Separadas por vírgula. Usadas para sugerir esta categoria automaticamente.</p>
          </div>

          {/* Active */}
          <div className="flex items-center gap-3">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <Label>Categoria ativa</Label>
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
