import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Trash2, MapPin } from "lucide-react";
import { INJECTION_DEPTHS, INJECTION_TECHNIQUES, FACIAL_ZONES, PRODUCT_TYPES } from "@/types/aesthetic";
import type { FacialProtocolPoint, InjectionDepth, InjectionTechnique, AestheticProduct } from "@/types/aesthetic";

interface Props {
  point: FacialProtocolPoint | null;
  products: AestheticProduct[];
  onUpdate: (updates: Partial<FacialProtocolPoint>) => void;
  onRemove: () => void;
}

export default function PointDetailPanel({ point, products, onUpdate, onRemove }: Props) {
  if (!point) {
    return (
      <Card className="bg-muted/20">
        <CardContent className="p-4 text-center text-sm text-muted-foreground">
          <MapPin className="h-5 w-5 mx-auto mb-2 opacity-50" />
          Clique em um ponto no mapa para ver os detalhes, ou clique no mapa para adicionar um novo ponto.
        </CardContent>
      </Card>
    );
  }

  const productType = products.find((p) => p.id === point.product_id)?.type;
  const color = productType ? PRODUCT_TYPES[productType]?.color : "#6B7280";

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            <h4 className="text-sm font-semibold">{point.product_name}</h4>
          </div>
          <Button variant="ghost" size="sm" className="h-7 text-destructive hover:text-destructive gap-1" onClick={onRemove}>
            <Trash2 className="h-3.5 w-3.5" />
            Remover
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Dosage */}
          <div className="space-y-1">
            <Label className="text-xs">Dosagem</Label>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                value={point.dosage}
                onChange={(e) => onUpdate({ dosage: parseFloat(e.target.value) || 0 })}
                className="h-7 text-xs"
                min={0}
                step={point.unit === "U" ? 1 : 0.05}
              />
              <span className="text-xs text-muted-foreground w-6">{point.unit}</span>
            </div>
          </div>

          {/* Zone */}
          <div className="space-y-1">
            <Label className="text-xs">Zona</Label>
            <Select value={point.zone || ""} onValueChange={(v) => onUpdate({ zone: v || null })}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {FACIAL_ZONES.map((z) => (
                  <SelectItem key={z.value} value={z.value} className="text-xs">
                    {z.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Depth */}
          <div className="space-y-1">
            <Label className="text-xs">Profundidade</Label>
            <Select value={point.depth || ""} onValueChange={(v) => onUpdate({ depth: (v || null) as InjectionDepth | null })}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(INJECTION_DEPTHS).map(([key, label]) => (
                  <SelectItem key={key} value={key} className="text-xs">
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Technique */}
          <div className="space-y-1">
            <Label className="text-xs">Tecnica</Label>
            <Select value={point.technique || ""} onValueChange={(v) => onUpdate({ technique: (v || null) as InjectionTechnique | null })}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(INJECTION_TECHNIQUES).map(([key, label]) => (
                  <SelectItem key={key} value={key} className="text-xs">
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-1">
          <Label className="text-xs">Observacoes</Label>
          <Textarea
            value={point.notes || ""}
            onChange={(e) => onUpdate({ notes: e.target.value || null })}
            className="h-16 text-xs resize-none"
            placeholder="Obs. sobre este ponto..."
          />
        </div>

        {/* Position info */}
        <p className="text-[10px] text-muted-foreground">
          Posicao: ({Math.round(point.x_position)}, {Math.round(point.y_position)})
          {point.zone && ` • ${FACIAL_ZONES.find((z) => z.value === point.zone)?.label || point.zone}`}
        </p>
      </CardContent>
    </Card>
  );
}
