# Exportacao de Leads em CSV — Como extrair mais de 2.000 leads sem travar

## O problema

O Supabase (nosso banco de dados) tem um **limite padrao de 1.000 rows por query**. Se voce fizer um simples `SELECT * FROM leads`, ele retorna no maximo 1.000 registros. Para clinicas com 2.000, 5.000 ou ate 30.000 leads no pipeline, isso nao funciona.

A maioria dos desenvolvedores cai nessa armadilha:

```typescript
// ERRADO — retorna no maximo 1.000 leads
const { data } = await supabase
  .from("leads")
  .select("*")
  .eq("clinic_id", clinicId);
// data.length === 1000 (mesmo que existam 5.000 leads)
```

## A solucao: Paginacao interna em batches

A tecnica e simples: em vez de buscar tudo de uma vez, buscamos **1.000 de cada vez** em um loop ate acabar.

### O codigo real do sistema

```typescript
// src/components/crm/ExportLeadsDialog.tsx

const PAGE_SIZE = 1000;
const MAX_PAGES = 50; // seguranca: max 50.000 leads

async function fetchAllLeads(): Promise<LeadRow[]> {
  if (!clinicId) throw new Error("Sem clinica");
  const all: LeadRow[] = [];
  let page = 0;

  while (page < MAX_PAGES) {
    // Busca 1.000 leads por vez, comecando do offset correto
    let query = supabase
      .from("leads")
      .select("*")
      .eq("clinic_id", clinicId)
      .order("last_interaction_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    // Aplica filtros opcionais
    if (stage !== "all") query = query.eq("stage", stage);
    if (source !== "all") query = query.eq("source", source);
    if (priority !== "all") query = query.eq("priority", priority);

    const { data, error } = await query;
    if (error) throw error;

    // Se nao retornou dados, acabou
    if (!data || data.length === 0) break;

    // Acumula os resultados
    all.push(...(data as LeadRow[]));

    // Mostra progresso pro usuario
    setProgress(`Buscando leads... ${all.length} carregados`);

    // Se retornou menos que PAGE_SIZE, e a ultima pagina
    if (data.length < PAGE_SIZE) break;

    page++;
  }

  return all; // Array completo com TODOS os leads
}
```

### Como funciona visualmente

```
Pagina 0:  .range(0, 999)      → 1.000 leads  → total: 1.000
Pagina 1:  .range(1000, 1999)   → 1.000 leads  → total: 2.000
Pagina 2:  .range(2000, 2999)   → 1.000 leads  → total: 3.000
Pagina 3:  .range(3000, 3999)   →   500 leads  → total: 3.500
Pagina 4:  .range(4000, 4999)   →     0 leads  → PAROU

Resultado: 3.500 leads exportados com sucesso
```

### O `.range()` do Supabase

O metodo `.range(from, to)` e equivalente ao `OFFSET/LIMIT` do SQL:

```typescript
// .range(0, 999)   → OFFSET 0   LIMIT 1000
// .range(1000, 1999) → OFFSET 1000 LIMIT 1000
// .range(2000, 2999) → OFFSET 2000 LIMIT 1000

// Formula geral:
.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
```

## A funcao de gerar o CSV

Depois de buscar todos os leads, convertemos pra CSV:

```typescript
// src/utils/exportLeadsCsv.ts

export function exportLeadsCsv(leads: LeadRow[], filename?: string): void {
  // Header com 14 colunas
  const header = [
    "Nome", "Telefone", "Email", "Stage", "Origem",
    "Prioridade", "Valor Estimado", "Probabilidade",
    "Status", "Nao Lidas", "Ultima Interacao",
    "Criado em", "Notas", "Motivo Perda",
  ].join(";");

  // Cada lead vira uma linha
  const rows = leads.map((lead) => {
    const cols = [
      cell(lead.name),
      cell(lead.phone ? formatPhoneDisplay(lead.phone) : ""),
      cell(lead.email),
      cell(lead.stage),
      cell(lead.source ? SOURCE_LABELS[lead.source] || lead.source : ""),
      cell(lead.priority ? PRIORITY_LABELS[lead.priority] || lead.priority : ""),
      cell(formatCurrencyBR(lead.estimated_value)),
      cell(lead.conversion_probability != null
        ? `${lead.conversion_probability}%` : ""),
      cell(lead.status ? STATUS_LABELS[lead.status] || lead.status : ""),
      cell(lead.unread_messages ?? 0),
      cell(formatDateTimeBR(lead.last_interaction_at)),
      cell(formatDateBR(lead.created_at)),
      cell(lead.notes),
      cell(lead.loss_reason),
    ];
    return cols.join(";");
  });

  // BOM + header + rows → arquivo CSV
  const content = "\uFEFF" + [header, ...rows].join("\n");

  // Cria blob e forca download no browser
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
```

### Detalhes tecnicos importantes

#### 1. BOM (Byte Order Mark) — `\uFEFF`

```typescript
const content = "\uFEFF" + [header, ...rows].join("\n");
//               ^^^^^^
//               Isso faz o Excel reconhecer UTF-8 automaticamente
//               Sem isso: caracteres como "ã", "ç", "é" ficam quebrados
```

Sem o BOM, ao abrir no Excel os acentos ficam assim: `AvaliaÃ§Ã£o` em vez de `Avaliacao`.

#### 2. Separador `;` (ponto-e-virgula)

No Brasil, o Excel usa `;` como separador por padrao (porque a `,` e usada como separador decimal). Se usarmos `,`, o Excel importa tudo numa coluna so.

```typescript
// ERRADO para Excel brasileiro
"Nome,Telefone,Email"

// CERTO
"Nome;Telefone;Email"
```

#### 3. Sanitizacao de celulas

```typescript
function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/;/g, ",")         // Remove ; do conteudo (quebraria colunas)
    .replace(/[\r\n]+/g, " ")   // Remove quebras de linha (quebraria linhas)
    .trim();
}
```

Se um lead tem uma nota com `;` ou quebra de linha, isso corromperia o CSV inteiro. A funcao `cell()` limpa cada valor antes de inserir.

## O dialog de exportacao

O componente `ExportLeadsDialog` e o que o usuario ve:

```typescript
// src/components/crm/ExportLeadsDialog.tsx

const ExportLeadsDialog = ({ open, onOpenChange }: Props) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const { data: pipelineStages = [] } = usePipelineStages();

  // Filtros selecionaveis
  const [stage, setStage] = useState<string>("all");
  const [source, setSource] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<string>("");

  const handleExport = async () => {
    setLoading(true);
    setProgress("Iniciando...");
    try {
      // 1. Busca TODOS os leads (paginando internamente)
      const leads = await fetchAllLeads();

      if (leads.length === 0) {
        toast.warning("Nenhum lead encontrado.");
        return;
      }

      // 2. Gera o nome do arquivo com a data e stage filtrado
      const date = new Date().toISOString().slice(0, 10);
      const stageLabel = stage !== "all"
        ? `-${stage.toLowerCase().replace(/\s+/g, "_")}`
        : "";
      
      // 3. Exporta o CSV
      exportLeadsCsv(leads, `leads${stageLabel}-${date}.csv`);

      // 4. Feedback pro usuario
      toast.success(`${leads.length} lead(s) exportado(s) com sucesso!`);
      onOpenChange(false);
    } catch (err) {
      toast.error(`Erro ao exportar: ${(err as Error).message}`);
    } finally {
      setLoading(false);
      setProgress("");
    }
  };

  // ... render com 3 selects (stage, source, priority) + botao Baixar CSV
};
```

### Filtros disponiveis

O usuario pode filtrar antes de exportar:

| Filtro | Opcoes | O que filtra |
|---|---|---|
| **Stage** | Novo Lead, Em Contato, Agendado, Convertido, Perdido, etc. | `WHERE stage = 'Em Contato'` |
| **Origem** | WhatsApp, Telefone, Site, Indicacao, etc. | `WHERE source = 'whatsapp'` |
| **Prioridade** | Alta, Media, Baixa | `WHERE priority = 'alta'` |

Se todos ficarem em "Todos", exporta a base inteira.

## Integracao no CRM

O botao "Exportar CSV" fica no toolbar da aba "Todos os Leads":

```typescript
// src/components/crm/CRMLeadsList.tsx

// No toolbar, ao lado do botao "Novo Lead":
<Button variant="outline" onClick={() => setShowExport(true)} className="gap-1.5">
  <Download className="h-4 w-4" /> Exportar CSV
</Button>

// No final do componente:
<ExportLeadsDialog open={showExport} onOpenChange={setShowExport} />
```

## Resultado

Ao clicar "Baixar CSV", o sistema:

1. Inicia paginacao (1.000 por vez)
2. Mostra progresso: "Buscando leads... 2.000 carregados"
3. Converte pra CSV com 14 colunas formatadas
4. Forca download no browser: `leads-em_contato-2026-04-10.csv`
5. Toast: "3.500 lead(s) exportado(s) com sucesso!"

O arquivo abre perfeitamente no Excel e Google Sheets, com acentos corretos e colunas separadas.

## Resumo tecnico

| Aspecto | Detalhe |
|---|---|
| **Limite real** | 50.000 leads (50 paginas x 1.000) |
| **Batch size** | 1.000 leads por query |
| **Encoding** | UTF-8 com BOM (`\uFEFF`) |
| **Separador** | `;` (compativel com Excel BR) |
| **Colunas** | 14 (nome, telefone, email, stage, origem, etc.) |
| **Filtros** | Stage, Origem, Prioridade |
| **Formato** | CSV (`.csv`) |
| **Compatibilidade** | Excel, Google Sheets, LibreOffice, Numbers |
