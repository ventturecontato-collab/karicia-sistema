import {
  Tag, Heart, Star, ShoppingCart, Home, Briefcase, Wrench, Pill, Stethoscope, CreditCard,
  Banknote, Building, Car, Lightbulb, Phone, Wifi, Droplets, Flame, Scissors, Gift,
  Coffee, Book, Monitor, Truck, Utensils, Zap, Shield, Award, TrendingUp, FileText,
  type LucideIcon,
} from "lucide-react";

export const ICON_MAP: Record<string, LucideIcon> = {
  Tag, Heart, Star, ShoppingCart, Home, Briefcase, Wrench, Pill, Stethoscope, CreditCard,
  Banknote, Building, Car, Lightbulb, Phone, Wifi, Droplets, Flame, Scissors, Gift,
  Coffee, Book, Monitor, Truck, Utensils, Zap, Shield, Award, TrendingUp, FileText,
};

interface Props {
  name: string;
  colorHex?: string;
  iconName?: string;
  className?: string;
}

export default function CategoryBadge({ name, colorHex = "#64748B", iconName = "Tag", className = "" }: Props) {
  const Icon = ICON_MAP[iconName] || Tag;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}
      style={{ backgroundColor: `${colorHex}18`, color: colorHex, border: `1px solid ${colorHex}30` }}
    >
      <Icon className="h-3 w-3" />
      {name}
    </span>
  );
}
