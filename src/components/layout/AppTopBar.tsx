import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X, Bell, User, SlidersHorizontal, Shield, LogOut } from "lucide-react";
import venttureLogo from "@/assets/ventture-logo.jpg";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import NotificationsDrawer from "./NotificationsDrawer";
import { useNotificationsFeed } from "@/hooks/useNotificationsFeed";

const initialsOf = (name?: string | null) =>
  name
    ?.split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "U";

interface AppTopBarProps {
  navOpen: boolean;
  onToggleNav: () => void;
}

const AppTopBar = ({ navOpen, onToggleNav }: AppTopBarProps) => {
  const { profile, signOut } = useAuth();
  const { unreadCount } = useNotificationsFeed();
  const [notifOpen, setNotifOpen] = useState(false);

  const initials = initialsOf(profile?.full_name);

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b border-border bg-card pr-4 sm:pr-6">
      {/* Hambúrguer (alinhado à coluna de ícones do rail) + Marca */}
      <div className="flex items-center">
        <div className="flex w-16 shrink-0 items-center justify-center">
          <Button
            variant="ghost"
            size="icon"
            aria-label={navOpen ? "Recolher menu" : "Expandir menu"}
            aria-expanded={navOpen}
            className="h-10 w-10 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onToggleNav}
          >
            {navOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
        <Link to="/" className="flex items-center gap-2.5">
          <img
            src={venttureLogo}
            alt="ventture health"
            className="h-9 w-9 shrink-0 rounded-lg object-cover"
          />
          <span className="font-display text-lg text-foreground">
            <span className="font-light">ventture</span><span className="font-bold text-primary">health</span>
          </span>
        </Link>
      </div>

      {/* Ações */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notificações"
          className="relative h-10 w-10 text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => setNotifOpen(true)}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Menu do usuário"
              className="flex items-center rounded-full outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Avatar className="h-9 w-9 ring-2 ring-border">
                <AvatarImage src={profile?.avatar_url ?? undefined} alt={profile?.full_name ?? "Usuário"} />
                <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="flex items-center gap-3 py-2">
              <Avatar className="h-9 w-9">
                <AvatarImage src={profile?.avatar_url ?? undefined} />
                <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {profile?.full_name || "Usuário"}
                </p>
                <p className="truncate text-xs font-normal text-muted-foreground">
                  {profile?.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/conta/perfil">
                <User className="mr-2 h-4 w-4" />
                Perfil
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/configuracoes?tab=preferencias">
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                Preferências
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/conta/seguranca">
                <Shield className="mr-2 h-4 w-4" />
                Segurança
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => signOut()}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <NotificationsDrawer open={notifOpen} onOpenChange={setNotifOpen} />
    </header>
  );
};

export default AppTopBar;
