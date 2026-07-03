import { Sector } from "recharts";

export default function ActivePieShape(props: any) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent } = props;
  const RADIAN = Math.PI / 180;
  const midAngle = (startAngle + endAngle) / 2;
  const sin = Math.sin(-RADIAN * midAngle);
  const cos = Math.cos(-RADIAN * midAngle);
  const mx = cx + (outerRadius + 16) * cos;
  const my = cy + (outerRadius + 16) * sin;

  return (
    <g>
      <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={outerRadius + 8} startAngle={startAngle} endAngle={endAngle} fill={fill} opacity={0.95} />
      <Sector cx={cx} cy={cy} innerRadius={innerRadius - 2} outerRadius={innerRadius} startAngle={startAngle} endAngle={endAngle} fill={fill} opacity={0.4} />
      <text x={mx} y={my} textAnchor={cos >= 0 ? "start" : "end"} className="fill-foreground text-xs font-medium">
        {payload.name}
      </text>
      <text x={mx} y={my + 14} textAnchor={cos >= 0 ? "start" : "end"} className="fill-muted-foreground text-[10px]">
        {(percent * 100).toFixed(1)}%
      </text>
    </g>
  );
}
