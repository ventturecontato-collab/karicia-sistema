import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import type { AppRole } from "@/types/clinic";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: AppRole[];
}

const EmailVerificationPending = () => {
  const { user, signOut } = useAuth();
  const [resending, setResending] = useState(false);

  const handleResend = async () => {
    if (!user?.email) return;
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: user.email,
    });
    if (error) {
      toast.error("Erro ao reenviar email. Tente novamente.");
    } else {
      toast.success("Email de verificação reenviado!");
    }
    setResending(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <MailCheck className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="font-display text-xl">Verifique seu email</CardTitle>
          <CardDescription>
            Enviamos um link de verificação para <strong>{user?.email}</strong>. Clique no link para ativar sua conta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full" onClick={handleResend} disabled={resending}>
            {resending ? "Reenviando..." : "Reenviar email de verificação"}
          </Button>
          <Button variant="ghost" className="w-full" onClick={signOut}>
            Voltar para login
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredRoles }) => {
  const { user, session, loading, roles } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user || !session) return <Navigate to="/login" replace />;

  if (!user.email_confirmed_at) return <EmailVerificationPending />;

  if (requiredRoles && requiredRoles.length > 0) {
    const hasAccess = requiredRoles.some((r) => roles.includes(r));
    if (!hasAccess) return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
