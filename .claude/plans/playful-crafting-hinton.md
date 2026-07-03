# Fix: Lazy load tabs esteticas para resolver TDZ bundling error

## Contexto

Erro "Cannot access 'i' before initialization" ao clicar na tab Protocolo Facial em producao. O Vite bundla todos os modulos do protocolo facial (`types/aesthetic.ts`, hooks, componentes) no chunk `PacienteDetalhes`, e a minificacao cria uma Temporal Dead Zone (TDZ) entre as variaveis concatenadas.

## Causa raiz

Sourcemap confirma que `types/aesthetic.ts`, `useFacialProtocol.ts`, `FacialProtocol.tsx` e todos os subcomponentes estao no MESMO chunk. O Rollup concatena os modulos em uma unica funcao, e a ordem de inicializacao das `const` minificadas causa TDZ.

## Correcao

**Lazy load das 4 novas tabs** no `PacienteDetalhes.tsx` usando `React.lazy()` + `Suspense`. Isso forca o Vite a separar cada feature em seu proprio chunk, eliminando qualquer colisao de inicializacao.

### Arquivo a modificar: `src/pages/PacienteDetalhes.tsx`

Trocar imports estaticos:
```tsx
import ProtocoloFacialTab from "@/components/patients/tabs/ProtocoloFacialTab";
import SimulacaoTab from "@/components/patients/tabs/SimulacaoTab";
import GaleriaTab from "@/components/patients/tabs/GaleriaTab";
import ConsentimentosTab from "@/components/patients/tabs/ConsentimentosTab";
```

Por imports lazy:
```tsx
const ProtocoloFacialTab = lazy(() => import("@/components/patients/tabs/ProtocoloFacialTab"));
const SimulacaoTab = lazy(() => import("@/components/patients/tabs/SimulacaoTab"));
const GaleriaTab = lazy(() => import("@/components/patients/tabs/GaleriaTab"));
const ConsentimentosTab = lazy(() => import("@/components/patients/tabs/ConsentimentosTab"));
```

E envolver cada `TabsContent` novo em `<Suspense fallback={<Loader />}>`.

## Verificacao

1. `npx vite build` — confirmar que PacienteDetalhes chunk fica menor e novos chunks sao criados
2. Sourcemap nao contem mais `facial-protocol` no chunk PacienteDetalhes
3. Tab Protocolo Facial funciona sem erro em producao

