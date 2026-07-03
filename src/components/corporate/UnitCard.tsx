import { MapPin, Phone } from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Clinic } from "@/types/clinic";
import { cn } from "@/lib/utils";

interface UnitCardProps {
  clinic: Clinic;
  onClick?: () => void;
}

const statusConfig: Record<string, { color: string; label: string }> = {
  ativa: { color: "bg-emerald-500", label: "Ativa" },
  inativa: { color: "bg-gray-400", label: "Inativa" },
  implantacao: { color: "bg-amber-500", label: "Implantação" },
  fechando: { color: "bg-red-500", label: "Fechando" },
};

const UnitCard = ({ clinic, onClick }: UnitCardProps) => {
  const status = statusConfig[clinic.status] ?? {
    color: "bg-gray-400",
    label: clinic.status,
  };

  const location = clinic.city
    ? `${clinic.city}${clinic.state ? `, ${clinic.state}` : ""}`
    : clinic.address ?? null;

  return (
    <Card
      className="flex flex-col transition-shadow hover:shadow-md cursor-pointer"
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2 mb-2">
          <span
            className={cn("h-2 w-2 rounded-full shrink-0", status.color)}
          />
          <span className="text-xs text-muted-foreground font-medium">
            {status.label}
          </span>
        </div>
        <h3 className="font-semibold text-base leading-tight truncate">
          {clinic.name}
        </h3>
      </CardHeader>

      <CardContent className="flex-1 space-y-2 pb-3">
        {location && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{location}</span>
          </div>
        )}
        {clinic.phone && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{clinic.phone}</span>
          </div>
        )}
      </CardContent>

      <CardFooter className="pt-0">
        <Button
          variant="link"
          className="h-auto p-0 text-xs text-primary"
          onClick={(e) => {
            e.stopPropagation();
            onClick?.();
          }}
        >
          Ver detalhes
        </Button>
      </CardFooter>
    </Card>
  );
};

export default UnitCard;
