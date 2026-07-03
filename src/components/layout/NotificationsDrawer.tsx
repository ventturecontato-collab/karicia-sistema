import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Bell,
  CreditCard,
  UserPlus,
  MessageCircle,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  useNotificationsFeed,
  type NotificationItem,
  type NotificationSource,
} from "@/hooks/useNotificationsFeed";

const SOURCE_ICON: Record<NotificationSource, LucideIcon> = {
  payment: CreditCard,
  lead_new: UserPlus,
  lead_message: MessageCircle,
  appointment: CalendarDays,
};

interface NotificationsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NotificationsDrawer({ open, onOpenChange }: NotificationsDrawerProps) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { items, hasUnreadPayments, markRead, dismissAll } = useNotificationsFeed();

  const visible = filter === "unread" ? items.filter((i) => i.unread) : items;

  const handleClick = (item: NotificationItem) => {
    if (item.source === "payment") {
      markRead.mutate(item.id.slice(item.id.indexOf(":") + 1));
    }
    onOpenChange(false);
    navigate(item.to);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle className="font-display text-lg">Notificações</SheetTitle>
        </SheetHeader>

        <div className="flex gap-2 border-b border-border px-5 py-3">
          {(["all", "unread"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-full px-3 py-1 text-sm font-medium transition-colors",
                filter === f
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {f === "all" ? "Tudo" : "Não lidas"}
            </button>
          ))}
        </div>

        <ScrollArea className="flex-1">
          {visible.length === 0 ? (
            <div className="px-5 py-10">
              <EmptyState
                variant="plain"
                icon={Bell}
                title="Não há nada por aqui!"
                description="Nenhuma notificação para ser exibida"
              />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {visible.map((item) => {
                const Icon = SOURCE_ICON[item.source];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleClick(item)}
                      className="flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/50"
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                          item.unread
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {item.description}
                        </span>
                        <span className="mt-1 block text-[11px] text-muted-foreground/70">
                          {formatDistanceToNow(new Date(item.createdAt), {
                            addSuffix: true,
                            locale: ptBR,
                          })}
                        </span>
                      </span>
                      {item.unread && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>

        {hasUnreadPayments && (
          <div className="border-t border-border p-3">
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-primary hover:text-primary"
              onClick={() => dismissAll.mutate()}
            >
              Marcar pagamentos como lidos
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default NotificationsDrawer;
