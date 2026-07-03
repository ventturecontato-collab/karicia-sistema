import { Mail, MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import WhatsAppConnection from "@/components/whatsapp/WhatsAppConnection";

/** Canal ainda não integrado — card "em breve" honesto (sem fingir conexão). */
const SoonChannel = ({
  icon: Icon,
  name,
  description,
}: {
  icon: typeof Mail;
  name: string;
  description: string;
}) => (
  <div className="card-premium flex flex-col p-5">
    <div className="flex items-start justify-between">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="h-5 w-5" />
      </div>
      <Badge variant="outline" className="text-[10px]">
        Não configurado
      </Badge>
    </div>
    <h3 className="mt-3 font-display font-semibold">{name}</h3>
    <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    <p className="mt-3 text-xs text-muted-foreground">Disponível em breve.</p>
  </div>
);

const CanaisAtendimento = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="heading-section">Canais de atendimento</h2>
        <p className="text-sm text-muted-foreground">
          Gerencie os canais usados para se comunicar com seus pacientes.
        </p>
      </div>

      {/* WhatsApp — conexão real (reusa o componente existente) */}
      <WhatsAppConnection />

      {/* E-mail / SMS — ainda não integrados */}
      <div className="grid gap-4 sm:grid-cols-2">
        <SoonChannel
          icon={Mail}
          name="E-mail"
          description="Envie confirmações e lembretes por e-mail aos pacientes."
        />
        <SoonChannel
          icon={MessageSquareText}
          name="SMS"
          description="Notificações por mensagem de texto para quem não usa WhatsApp."
        />
      </div>
    </div>
  );
};

export default CanaisAtendimento;
