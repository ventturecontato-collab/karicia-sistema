import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useApiKeys } from "@/hooks/useApiKeys";
import { Copy, ExternalLink, Key, ChevronRight } from "lucide-react";
import { toast } from "sonner";

function CodeBlock({ children, language = "bash" }: { children: string; language?: string }) {
  const copy = () => {
    navigator.clipboard.writeText(children);
    toast.success("Copiado!");
  };
  return (
    <div className="relative group">
      <pre className="rounded-lg bg-zinc-950 text-zinc-100 p-4 pr-12 text-sm font-mono overflow-x-auto whitespace-pre-wrap">
        <code>{children}</code>
      </pre>
      <button onClick={copy} className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300">
        <Copy className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function MethodBadge({ method }: { method: string }) {
  const colors: Record<string, string> = {
    GET: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    POST: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
    PATCH: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    DELETE: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  };
  return <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${colors[method] || ""}`}>{method}</span>;
}

function Endpoint({ method, path, description, body, response }: {
  method: string; path: string; description: string;
  body?: string; response?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border rounded-lg overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors text-left">
        <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
        <MethodBadge method={method} />
        <code className="text-sm font-mono font-medium">{path}</code>
        <span className="text-sm text-muted-foreground ml-auto hidden sm:inline">{description}</span>
      </button>
      {open && (
        <div className="border-t px-4 py-4 space-y-3 bg-muted/20">
          <p className="text-sm text-muted-foreground">{description}</p>
          {body && (
            <div>
              <p className="text-xs font-semibold mb-1">Request body:</p>
              <CodeBlock language="json">{body}</CodeBlock>
            </div>
          )}
          {response && (
            <div>
              <p className="text-xs font-semibold mb-1">Response:</p>
              <CodeBlock language="json">{response}</CodeBlock>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const NAV_SECTIONS = [
  { id: "quickstart", label: "Quick Start" },
  { id: "auth", label: "Autenticacao" },
  { id: "leads", label: "Leads" },
  { id: "consultations", label: "Consultas" },
  { id: "financial", label: "Financeiro" },
  { id: "webhooks", label: "Webhooks" },
  { id: "ai-webhook", label: "Webhook de IA" },
  { id: "errors", label: "Erros" },
  { id: "ratelimits", label: "Rate Limits" },
  { id: "n8n", label: "n8n" },
];

const Documentacao = () => {
  const navigate = useNavigate();
  const { data: keys = [] } = useApiKeys();
  const activeKeys = keys.filter((k) => k.is_active);

  return (
    <div className="flex gap-8 animate-fade-in">
      {/* Sidebar nav */}
      <nav className="hidden lg:block w-48 shrink-0 sticky top-4 self-start">
        <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Navegacao</p>
        <ul className="space-y-1">
          {NAV_SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="block text-sm py-1 text-muted-foreground hover:text-foreground transition-colors">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-10 pb-20 max-w-4xl">
        {/* Header */}
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold">API VenttureHealth</h1>
            <Badge variant="secondary">v1</Badge>
          </div>
          <p className="text-muted-foreground">
            API REST para integracao com sistemas externos, agentes de IA e automacoes (n8n, Make, etc).
          </p>
        </div>

        {/* Quick Start */}
        <section id="quickstart">
          <h2 className="text-xl font-bold mb-4">Quick Start</h2>
          <Card>
            <CardContent className="pt-6 space-y-4">
              {activeKeys.length > 0 ? (
                <div className="flex items-center gap-3">
                  <Key className="h-5 w-5 text-green-600" />
                  <span className="text-sm">
                    Voce tem <strong>{activeKeys.length}</strong> chave(s) ativa(s): {activeKeys.map((k) => (
                      <code key={k.id} className="mx-1 bg-muted px-2 py-0.5 rounded text-xs font-mono">{k.key_prefix}****</code>
                    ))}
                  </span>
                  <Button variant="outline" size="sm" onClick={() => navigate("/configuracoes/api")}>
                    Gerenciar
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Key className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Nenhuma API key criada ainda.</span>
                  <Button size="sm" onClick={() => navigate("/configuracoes/api")}>
                    Criar API Key
                  </Button>
                </div>
              )}

              <p className="text-sm font-medium">Teste sua primeira chamada:</p>
              <CodeBlock>{`curl -H "X-API-Key: vtt_SUA_CHAVE_AQUI" \\
  ${window.location.origin}/api/v1/leads`}</CodeBlock>
            </CardContent>
          </Card>
        </section>

        {/* Authentication */}
        <section id="auth">
          <h2 className="text-xl font-bold mb-4">Autenticacao</h2>
          <div className="space-y-3 text-sm">
            <p>Todas as requisicoes precisam de uma API key no header. Dois formatos aceitos:</p>
            <CodeBlock>{`# Opcao 1: Header Authorization
Authorization: Bearer vtt_sua_chave_aqui

# Opcao 2: Header X-API-Key (recomendado para n8n)
X-API-Key: vtt_sua_chave_aqui`}</CodeBlock>
            <p>Cada API key pertence a uma clinica e tem <strong>scopes</strong> que definem quais operacoes sao permitidas:</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {["leads:read", "leads:write", "consultations:read", "consultations:write", "financial:read", "financial:write", "webhooks:read", "webhooks:write"].map((s) => (
                <Badge key={s} variant="outline" className="font-mono text-xs justify-center">{s}</Badge>
              ))}
            </div>
          </div>
        </section>

        {/* Leads */}
        <section id="leads">
          <h2 className="text-xl font-bold mb-4">Leads</h2>
          <p className="text-sm text-muted-foreground mb-4">Gerenciar leads do CRM. Scopes: <code>leads:read</code>, <code>leads:write</code></p>
          <div className="space-y-2">
            <Endpoint method="GET" path="/api/v1/leads" description="Listar leads (paginado)"
              response={`{
  "data": [{ "id": "uuid", "name": "Joao Silva", "phone": "11999990000", "stage": "Novo Lead", ... }],
  "pagination": { "page": 1, "pageSize": 20, "total": 142, "totalPages": 8 }
}`}
            />
            <Endpoint method="GET" path="/api/v1/leads/:id" description="Buscar lead por ID"
              response={`{ "data": { "id": "uuid", "name": "Joao Silva", "phone": "11999990000", ... } }`}
            />
            <Endpoint method="POST" path="/api/v1/leads" description="Criar novo lead"
              body={`{
  "name": "Joao Silva",        // obrigatorio
  "phone": "11999990000",      // opcional
  "email": "joao@email.com",   // opcional
  "source": "n8n",             // opcional
  "priority": "alta",          // baixa | media | alta | urgente
  "notes": "Veio do chatbot",  // opcional
  "services_of_interest": ["Implante", "Clareamento"]  // opcional
}`}
              response={`{ "data": { "id": "uuid", "name": "Joao Silva", "stage": "Novo Lead", "status": "novo", ... } }`}
            />
            <Endpoint method="PATCH" path="/api/v1/leads/:id" description="Atualizar lead"
              body={`{
  "stage": "Em Contato",
  "priority": "alta",
  "notes": "Retornar amanha"
}`}
            />
            <Endpoint method="DELETE" path="/api/v1/leads/:id" description="Deletar lead" />
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Filtros disponiveis em GET: <code>?status=novo&stage=Em Contato&priority=alta&source=n8n&search=joao&page=1&pageSize=20</code>
          </p>
        </section>

        {/* Consultations */}
        <section id="consultations">
          <h2 className="text-xl font-bold mb-4">Consultas</h2>
          <p className="text-sm text-muted-foreground mb-4">Gerenciar consultas. Scopes: <code>consultations:read</code>, <code>consultations:write</code></p>
          <div className="space-y-2">
            <Endpoint method="GET" path="/api/v1/consultations" description="Listar consultas (paginado)"
              response={`{
  "data": [{ "id": "uuid", "status": "pendente", "patient": { "full_name": "..." }, ... }],
  "pagination": { ... }
}`}
            />
            <Endpoint method="GET" path="/api/v1/consultations/:id" description="Buscar consulta por ID" />
            <Endpoint method="POST" path="/api/v1/consultations" description="Criar consulta (cria agendamento automaticamente)"
              body={`{
  "patient_id": "uuid",          // obrigatorio
  "date": "2026-03-01T10:00:00", // obrigatorio
  "duration_minutes": 30,        // obrigatorio
  "professional_id": "uuid",     // opcional
  "reason": "Avaliacao",         // opcional
  "value": 250.00,               // opcional
  "payment_method": "pix",       // opcional
  "payment_status": "pendente",  // pendente | pago | a_receber
  "create_financial": true        // criar transacao financeira automaticamente
}`}
            />
            <Endpoint method="PATCH" path="/api/v1/consultations/:id" description="Atualizar consulta"
              body={`{
  "status": "em_atendimento",
  "chief_complaint": "Dor no dente 36",
  "diagnoses": [{ "code": "K02", "description": "Carie dentaria", "isPrimary": true }]
}`}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Status: <code>pendente</code> → <code>confirmada</code> → <code>em_atendimento</code> → <code>finalizada</code> (ou <code>cancelada</code>)
          </p>
        </section>

        {/* Financial */}
        <section id="financial">
          <h2 className="text-xl font-bold mb-4">Financeiro</h2>
          <p className="text-sm text-muted-foreground mb-4">Gerenciar transacoes financeiras. Scopes: <code>financial:read</code>, <code>financial:write</code></p>
          <div className="space-y-2">
            <Endpoint method="GET" path="/api/v1/financial" description="Listar transacoes (paginado)"
              response={`{
  "data": [{ "id": "uuid", "type": "receita", "amount": 250.00, "status": "pago", ... }],
  "pagination": { ... }
}`}
            />
            <Endpoint method="GET" path="/api/v1/financial/:id" description="Buscar transacao por ID" />
            <Endpoint method="POST" path="/api/v1/financial" description="Criar transacao"
              body={`{
  "type": "receita",         // obrigatorio: receita | despesa
  "amount": 250.00,          // obrigatorio
  "date": "2026-03-01",      // obrigatorio
  "status": "pendente",      // obrigatorio: pago | pendente | a_receber | vencido
  "category": "Consultas",   // opcional
  "description": "Consulta avaliacao",  // opcional
  "payment_method": "pix",   // opcional
  "due_date": "2026-03-05"   // opcional
}`}
            />
            <Endpoint method="PATCH" path="/api/v1/financial/:id" description="Atualizar transacao" />
            <Endpoint method="DELETE" path="/api/v1/financial/:id" description="Deletar transacao" />
          </div>
        </section>

        {/* Webhooks */}
        <section id="webhooks">
          <h2 className="text-xl font-bold mb-4">Webhooks</h2>
          <p className="text-sm text-muted-foreground mb-4">Receba notificacoes em tempo real quando eventos acontecem. Scopes: <code>webhooks:read</code>, <code>webhooks:write</code></p>

          <div className="space-y-2 mb-6">
            <Endpoint method="POST" path="/api/v1/webhooks" description="Registrar webhook"
              body={`{
  "url": "https://seu-servidor.com/webhook",
  "events": ["lead.created", "consultation.created"]
}`}
              response={`{
  "data": {
    "id": "uuid",
    "url": "https://...",
    "events": ["lead.created", "consultation.created"],
    "secret": "hex-string-para-verificar-assinatura"
  }
}`}
            />
            <Endpoint method="GET" path="/api/v1/webhooks" description="Listar webhooks registrados" />
            <Endpoint method="DELETE" path="/api/v1/webhooks/:id" description="Remover webhook" />
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base">Eventos disponiveis</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {["lead.created", "lead.updated", "lead.deleted", "consultation.created", "consultation.updated", "financial.created", "financial.updated", "financial.deleted"].map((e) => (
                  <Badge key={e} variant="outline" className="font-mono text-xs justify-center">{e}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="mt-4 space-y-3">
            <p className="text-sm font-medium">Formato do payload recebido:</p>
            <CodeBlock language="json">{`{
  "event": "lead.created",
  "data": { "id": "uuid", "name": "Joao Silva", ... },
  "timestamp": "2026-03-01T10:00:00.000Z",
  "webhook_id": "uuid"
}`}</CodeBlock>
            <p className="text-sm font-medium">Verificar assinatura (HMAC-SHA256):</p>
            <CodeBlock>{`// O header X-Ventture-Signature contem a assinatura
const crypto = require("crypto");
const signature = crypto
  .createHmac("sha256", WEBHOOK_SECRET)
  .update(requestBody)
  .digest("hex");

if (signature === req.headers["x-ventture-signature"]) {
  // Payload autentico
}`}</CodeBlock>
          </div>
        </section>

        {/* AI Webhook */}
        <section id="ai-webhook">
          <h2 className="text-xl font-bold mb-4">Webhook de IA</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Receba notificacoes quando o toggle de IA for ativado ou desativado para um lead no CRM.
            Configure a URL do webhook em <strong>Configuracoes → API → aba IA</strong>.
          </p>

          <Card className="mb-6">
            <CardHeader><CardTitle className="text-base">Como funciona</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-2">
              <ol className="list-decimal list-inside space-y-2 ml-2">
                <li>Acesse <strong>Configuracoes → API → aba IA</strong> e configure a URL do seu webhook (ex: endpoint n8n, Make.com, servidor proprio)</li>
                <li>Quando um usuario ativar ou desativar a IA em um lead no CRM, o sistema enviara um <code>POST</code> para a URL configurada</li>
                <li>Use os dados recebidos para conectar/desconectar seu agente de IA para aquele lead</li>
              </ol>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <p className="text-sm font-medium">Payload enviado (POST):</p>
            <CodeBlock language="json">{`{
  "event": "ai.toggle",
  "lead": {
    "id": "uuid",
    "name": "Nome do Lead",
    "phone": "5534999999999",
    "email": "lead@email.com",
    "stage": "Novo Lead",
    "status": "novo",
    "ai_enabled": true,
    "source": "whatsapp",
    "notes": null,
    "priority": "media",
    "chat_link": "https://app-ventturehealth.g1qdop.easypanel.host/crm/chat/uuid"
  },
  "operation": "activate",
  "clinic_id": "uuid",
  "timestamp": "2026-03-06T12:00:00.000Z"
}`}</CodeBlock>
          </div>

          <div className="mt-4 rounded-lg border overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50"><th className="px-4 py-2 text-left">Campo</th><th className="px-4 py-2 text-left">Descricao</th></tr></thead>
              <tbody>
                <tr className="border-b"><td className="px-4 py-2 font-mono text-xs">event</td><td className="px-4 py-2"><code>ai.toggle</code> (producao) ou <code>ai.toggle.test</code> (teste)</td></tr>
                <tr className="border-b"><td className="px-4 py-2 font-mono text-xs">operation</td><td className="px-4 py-2"><code>activate</code> quando IA e ligada, <code>deactivate</code> quando desligada</td></tr>
                <tr className="border-b"><td className="px-4 py-2 font-mono text-xs">lead</td><td className="px-4 py-2">Dados completos do lead no momento da alteracao</td></tr>
                <tr className="border-b"><td className="px-4 py-2 font-mono text-xs">lead.chat_link</td><td className="px-4 py-2">Link direto para o chat do lead no CRM</td></tr>
                <tr className="border-b"><td className="px-4 py-2 font-mono text-xs">clinic_id</td><td className="px-4 py-2">ID da clinica que disparou o evento</td></tr>
                <tr><td className="px-4 py-2 font-mono text-xs">timestamp</td><td className="px-4 py-2">Data/hora do evento em formato ISO 8601</td></tr>
              </tbody>
            </table>
          </div>

          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium">Exemplo: Integrar com n8n</p>
            <div className="text-sm space-y-2 text-muted-foreground">
              <ol className="list-decimal list-inside space-y-2 ml-2">
                <li>No n8n, crie um workflow com trigger <strong>Webhook</strong> (metodo POST)</li>
                <li>Copie a URL gerada pelo n8n</li>
                <li>Cole a URL em <strong>Configuracoes → API → aba IA</strong> e salve</li>
                <li>Clique em "Testar" para verificar que o n8n recebe o payload</li>
                <li>No workflow, use o campo <code>operation</code> para decidir se ativa ou desativa o agente</li>
              </ol>
            </div>
          </div>
        </section>

        {/* Errors */}
        <section id="errors">
          <h2 className="text-xl font-bold mb-4">Erros</h2>
          <p className="text-sm text-muted-foreground mb-4">Todas as respostas de erro seguem o mesmo formato:</p>
          <CodeBlock language="json">{`{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Descricao do erro",
    "details": [{ "field": "name", "message": "name is required" }]
  }
}`}</CodeBlock>
          <div className="mt-4 rounded-lg border overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50"><th className="px-4 py-2 text-left">HTTP</th><th className="px-4 py-2 text-left">Codigo</th><th className="px-4 py-2 text-left">Descricao</th></tr></thead>
              <tbody>
                <tr className="border-b"><td className="px-4 py-2 font-mono">401</td><td className="px-4 py-2 font-mono text-xs">UNAUTHORIZED</td><td className="px-4 py-2">API key ausente ou invalida</td></tr>
                <tr className="border-b"><td className="px-4 py-2 font-mono">403</td><td className="px-4 py-2 font-mono text-xs">FORBIDDEN</td><td className="px-4 py-2">Scope insuficiente</td></tr>
                <tr className="border-b"><td className="px-4 py-2 font-mono">404</td><td className="px-4 py-2 font-mono text-xs">NOT_FOUND</td><td className="px-4 py-2">Recurso nao encontrado</td></tr>
                <tr className="border-b"><td className="px-4 py-2 font-mono">422</td><td className="px-4 py-2 font-mono text-xs">VALIDATION_ERROR</td><td className="px-4 py-2">Dados invalidos no body</td></tr>
                <tr><td className="px-4 py-2 font-mono">429</td><td className="px-4 py-2 font-mono text-xs">RATE_LIMIT_EXCEEDED</td><td className="px-4 py-2">Rate limit excedido</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Rate Limits */}
        <section id="ratelimits">
          <h2 className="text-xl font-bold mb-4">Rate Limits</h2>
          <div className="text-sm space-y-3">
            <p>Cada API key tem um rate limit configuravel (padrao: 60 req/min). Os headers de resposta informam o status:</p>
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b bg-muted/50"><th className="px-4 py-2 text-left">Header</th><th className="px-4 py-2 text-left">Descricao</th></tr></thead>
                <tbody>
                  <tr className="border-b"><td className="px-4 py-2 font-mono text-xs">X-RateLimit-Limit</td><td className="px-4 py-2">Limite maximo por minuto</td></tr>
                  <tr className="border-b"><td className="px-4 py-2 font-mono text-xs">X-RateLimit-Remaining</td><td className="px-4 py-2">Requisicoes restantes na janela</td></tr>
                  <tr><td className="px-4 py-2 font-mono text-xs">X-RateLimit-Reset</td><td className="px-4 py-2">Unix timestamp do reset da janela</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* n8n Integration */}
        <section id="n8n">
          <h2 className="text-xl font-bold mb-4">Integracao com n8n</h2>
          <div className="text-sm space-y-4">
            <p>Para usar a API no n8n, configure um node <strong>HTTP Request</strong>:</p>
            <ol className="list-decimal list-inside space-y-3 ml-2">
              <li>
                <strong>Credentials:</strong> Crie uma credencial do tipo "Header Auth"
                <ul className="list-disc list-inside ml-6 text-muted-foreground mt-1">
                  <li>Name: <code>X-API-Key</code></li>
                  <li>Value: <code>vtt_sua_chave_aqui</code></li>
                </ul>
              </li>
              <li>
                <strong>HTTP Request node:</strong>
                <ul className="list-disc list-inside ml-6 text-muted-foreground mt-1">
                  <li>Method: <code>POST</code></li>
                  <li>URL: <code>{window.location.origin}/api/v1/leads</code></li>
                  <li>Body: JSON com os campos desejados</li>
                  <li>Authentication: Selecione a credencial criada</li>
                </ul>
              </li>
              <li>
                <strong>Webhook Trigger:</strong> Para receber eventos, use um node "Webhook" no n8n e registre a URL via <code>POST /api/v1/webhooks</code>
              </li>
            </ol>

            <p className="font-medium mt-4">Exemplo: Criar lead quando formulario e preenchido</p>
            <CodeBlock>{`// No n8n HTTP Request node:
// Method: POST
// URL: ${window.location.origin}/api/v1/leads
// Header: X-API-Key = vtt_sua_chave
// Body (JSON):
{
  "name": "{{ $json.nome }}",
  "phone": "{{ $json.telefone }}",
  "email": "{{ $json.email }}",
  "source": "formulario-site"
}`}</CodeBlock>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Documentacao;
