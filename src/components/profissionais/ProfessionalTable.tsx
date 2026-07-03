import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ProfessionalRow } from "@/hooks/useProfessionals";

interface Props {
  professionals: ProfessionalRow[];
}

const ProfessionalTable = ({ professionals }: Props) => {
  const navigate = useNavigate();

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12"></TableHead>
            <TableHead>Nome</TableHead>
            <TableHead>Especialidade</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-20">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {professionals.map(p => {
            const name = p.full_name || p.name;
            const initials = name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
            return (
              <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate(`/profissionais/${p.id}`)}>
                <TableCell>
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={p.photo_url || undefined} />
                    <AvatarFallback className="text-xs" style={{ backgroundColor: p.color_hex || undefined }}>{initials}</AvatarFallback>
                  </Avatar>
                </TableCell>
                <TableCell className="font-medium">{name}</TableCell>
                <TableCell className="text-muted-foreground">{p.specialty || "—"}</TableCell>
                <TableCell className="text-muted-foreground capitalize">{p.professional_type || "—"}</TableCell>
                <TableCell>
                  <Badge variant={p.is_active ? "default" : "secondary"}>{p.is_active ? "Ativo" : "Inativo"}</Badge>
                </TableCell>
                <TableCell>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={e => { e.stopPropagation(); navigate(`/profissionais/${p.id}`); }}>
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
          {professionals.length === 0 && (
            <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Nenhum profissional encontrado</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
};

export default ProfessionalTable;
