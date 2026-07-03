import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { AlertTriangle, Copy, RefreshCcw } from "lucide-react";
import venttureLogo from "@/assets/ventture-logo.jpg";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// Health check so flagga erro de rede quando o fetch e rejeitado (TypeError /
// AbortError) — ou seja, quando o request nem consegue sair. Qualquer resposta
// HTTP (200, 401, 500) e considerada "rede ok" pois o servidor respondeu.
async function runHealthCheck(): Promise<{ ok: boolean; detail: string }> {
  if (!SUPABASE_URL) return { ok: false, detail: "VITE_SUPABASE_URL nao configurada" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      signal: ctrl.signal,
      headers: SUPABASE_ANON_KEY ? { apikey: SUPABASE_ANON_KEY } : {},
    });
    return { ok: true, detail: `HTTP ${res.status}` };
  } catch (err) {
    const msg = (err as Error).message || "erro desconhecido";
    return { ok: false, detail: msg };
  } finally {
    clearTimeout(timer);
  }
}

const Login = () => {
  const { signIn } = useAuth();
  const [loading, setLoading] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [healthDetail, setHealthDetail] = useState<string>("");
  const [checking, setChecking] = useState(false);

  const runCheck = useCallback(async () => {
    setChecking(true);
    const result = await runHealthCheck();
    setNetworkError(!result.ok);
    setHealthDetail(result.detail);
    setChecking(false);
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const { error } = await signIn(form.get("email") as string, form.get("password") as string);
    setLoading(false);

    if (!error) return;

    const msg = error.message || "";
    const low = msg.toLowerCase();

    if (msg === "NETWORK_TIMEOUT" || low.includes("failed to fetch") || low.includes("networkerror") || low.includes("load failed")) {
      setNetworkError(true);
      setHealthDetail(msg);
      toast.error("Nao foi possivel conectar ao servidor. Veja as sugestoes abaixo.");
    } else if (low.includes("invalid") || low.includes("credentials")) {
      toast.error("Email ou senha incorretos.");
    } else if (low.includes("email not confirmed")) {
      toast.error("Confirme seu email antes de entrar.");
    } else {
      toast.error(msg || "Erro ao entrar. Tente novamente.");
    }
  };

  const copyDiagnostic = async () => {
    const payload = {
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      supabaseUrl: SUPABASE_URL ?? "(nao setada)",
      healthCheck: healthDetail || "(nao executado)",
      online: navigator.onLine,
      language: navigator.language,
      platform: navigator.platform,
      cookieEnabled: navigator.cookieEnabled,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      toast.success("Diagnostico copiado. Envie para o suporte.");
    } catch {
      toast.error("Nao foi possivel copiar. Tire um print desta tela.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-8 text-center">
          <img src={venttureLogo} alt="VentturePRO" className="mx-auto mb-4 h-14 w-14 rounded-xl object-cover" />
          <h1 className="font-display text-2xl font-bold text-foreground">VentturePRO</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sistema de Gestão de Clínicas</p>
        </div>

        {networkError && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1 text-sm space-y-2">
                <p className="font-medium text-amber-800 dark:text-amber-200">
                  Problema de conexao detectado
                </p>
                <p className="text-amber-700 dark:text-amber-300">
                  Nao conseguimos alcancar o servidor de autenticacao. Possiveis causas:
                </p>
                <ul className="list-disc pl-5 text-amber-700 dark:text-amber-300 space-y-0.5">
                  <li>Extensoes de bloqueador (uBlock, Brave Shields, AdGuard, Privacy Badger)</li>
                  <li>VPN corporativa ou firewall restritivo</li>
                  <li>Rede publica (wifi de cafe/hotel) com captive portal</li>
                  <li>DNS do provedor instavel</li>
                </ul>
                <p className="text-amber-700 dark:text-amber-300">
                  <strong>Teste rapido:</strong> abra uma aba anonima ou troque para 4G. Se funcionar, desative extensoes ou troque de rede.
                </p>

                <details className="rounded-md border border-amber-300/60 dark:border-amber-800 bg-amber-100/40 dark:bg-amber-900/30 px-3 py-2">
                  <summary className="cursor-pointer font-medium text-amber-800 dark:text-amber-200">
                    Como corrigir passo a passo (provavel problema de DNS)
                  </summary>
                  <ol className="list-decimal pl-5 mt-2 space-y-1.5 text-amber-700 dark:text-amber-300">
                    <li>
                      <strong>Trocar DNS para 1.1.1.1 / 8.8.8.8</strong> — Windows: Configuracoes → Rede e Internet → Wi-Fi → Propriedades da rede atual → Editar "Atribuicao de servidor DNS" → Manual → Ligar IPv4 → Preferencial <code>1.1.1.1</code>, Alternativo <code>8.8.8.8</code>.
                    </li>
                    <li>
                      <strong>Desligar "Usar DNS seguro" do Chrome</strong> — colar na barra: <code>chrome://settings/security</code> → desativar "Usar DNS seguro".
                    </li>
                    <li>
                      <strong>Limpar cache DNS</strong> — menu iniciar → digitar <code>cmd</code> → clicar com botao direito → "Executar como administrador" → rodar: <code>ipconfig /flushdns</code>.
                    </li>
                    <li>
                      <strong>Reiniciar o roteador</strong> — tirar da tomada por 30 segundos e religar.
                    </li>
                    <li>
                      <strong>Pausar antivirus com "Web Protection"</strong> por 5 minutos e testar (Kaspersky, Bitdefender, McAfee, Norton fazem filtragem de DNS).
                    </li>
                    <li>
                      <strong>Testar em outra rede</strong> — hotspot 4G do proprio celular. Se funcionar, o problema e do roteador ou provedor local.
                    </li>
                  </ol>
                </details>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={runCheck}
                    disabled={checking}
                    className="h-8 gap-1.5"
                  >
                    <RefreshCcw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
                    Testar conexao novamente
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={copyDiagnostic}
                    className="h-8 gap-1.5"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copiar diagnostico
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="font-display text-lg">Acesse sua conta</CardTitle>
            <CardDescription>Entre com suas credenciais para acessar o sistema</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">Email</Label>
                <Input id="login-email" name="email" type="email" required placeholder="seu@email.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Senha</Label>
                <Input id="login-password" name="password" type="password" required placeholder="••••••••" />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Entrando..." : "Entrar"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Login;
