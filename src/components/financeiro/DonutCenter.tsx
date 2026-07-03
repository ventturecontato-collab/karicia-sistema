import { formatCurrency } from "@/utils/formatters";

interface DonutCenterProps {
  cx: number;
  cy: number;
  total: number;
  label: string;
}

export default function DonutCenter({ cx, cy, total, label }: DonutCenterProps) {
  return (
    <g>
      <text x={cx} y={cy - 8} textAnchor="middle" dominantBaseline="central" className="fill-foreground text-base font-bold">
        {formatCurrency(total)}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" dominantBaseline="central" className="fill-muted-foreground text-[11px]">
        {label}
      </text>
    </g>
  );
}
