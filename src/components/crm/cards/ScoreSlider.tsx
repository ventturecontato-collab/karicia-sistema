import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { getScoreTier, getScoreLabel, getScoreBadgeClass } from "@/lib/leadScore";

interface Props {
  value: number | null;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  label?: string;
  required?: boolean;
}

const PRESETS = [20, 40, 60, 80, 100];

const ScoreSlider = ({ value, onChange, onCommit, label = "Lead Score", required }: Props) => {
  const tier = getScoreTier(value);
  const tierLabel = getScoreLabel(tier);
  const display = value ?? 50;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm">
          {label}
          {required && <span className="ml-0.5 text-destructive">*</span>}
        </Label>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
              getScoreBadgeClass(tier),
            )}
          >
            {tierLabel}
          </span>
          <span className="w-8 text-right text-sm font-bold tabular-nums">
            {value ?? "—"}
          </span>
        </div>
      </div>

      <Slider
        value={[display]}
        min={0}
        max={100}
        step={1}
        onValueChange={(v) => onChange(v[0])}
        onValueCommit={(v) => onCommit?.(v[0])}
      />

      <div className="flex gap-1.5">
        {PRESETS.map((p) => (
          <Button
            key={p}
            type="button"
            size="sm"
            variant={value === p ? "default" : "outline"}
            onClick={() => {
              onChange(p);
              onCommit?.(p);
            }}
            className="h-7 flex-1 px-0 text-xs"
          >
            {p}
          </Button>
        ))}
      </div>
    </div>
  );
};

export default ScoreSlider;
