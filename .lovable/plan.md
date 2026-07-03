

## Foto do Paciente no Prontuario

### Resumo
Adicionar a possibilidade de fazer upload e editar a foto do paciente diretamente no prontuario. O avatar de iniciais atual passara a exibir a foto quando disponivel, com um overlay de camera ao passar o mouse para trocar a imagem.

### Alteracoes

**1. Migracao de banco de dados**
- Adicionar coluna `photo_url` (text, nullable) na tabela `patients`

**2. Novo componente: `src/components/patients/PatientAvatar.tsx`**
- Exibe a foto do paciente (se `photo_url` existir) ou fallback para iniciais coloridas
- Overlay com icone de camera ao hover
- Input file oculto acionado pelo clique
- Ao selecionar imagem:
  - Comprime usando `compressImage` de `src/utils/fileUpload.ts` (ja existente)
  - Faz upload para bucket `patient-files` no path `{clinic_id}/{patient_id}/avatar.jpg`
  - Gera URL publica/assinada
  - Atualiza `photo_url` na tabela `patients` via `useUpdatePatient`
  - Invalida cache do React Query
- Botao de remover foto (X) quando foto existe
- Props: `patientId`, `clinicId`, `photoUrl`, `fullName`, `size` (para reusar em diferentes tamanhos)

**3. Arquivo modificado: `src/pages/PacienteDetalhes.tsx`**
- Substituir o div de iniciais (linhas 60-62) pelo novo `PatientAvatar`
- Passar `editable={true}` para habilitar upload

**4. Arquivo modificado: `src/components/patients/PatientCard.tsx`**
- Substituir o div de iniciais (linha 25-27) pelo `PatientAvatar` em modo somente leitura (`editable={false}`, tamanho menor)

**5. Arquivo modificado: `src/hooks/usePatients.ts`**
- Adicionar `photo_url` na interface `PatientRow`

### Detalhes Tecnicos

- Reutiliza `compressImage` e `uploadToStorage` de `src/utils/fileUpload.ts`
- Usa o bucket `patient-files` ja existente (privado, com RLS)
- Gera signed URL com `createSignedUrl` para exibir a imagem
- Path do arquivo: `{clinic_id}/{patient_id}/avatar.jpg` (sobrescreve ao trocar foto)
- Aceita apenas imagens: `image/jpeg, image/png, image/webp`
- Limite: 5MB (compressao automatica acima de 2MB)
- Nenhuma dependencia nova

### Resultado Visual

```text
+--------------------------------------------------+
| Header do Prontuario                             |
|                                                  |
|  +--------+                                      |
|  |  FOTO  |  Joao Silva           [Ativo]        |
|  | [cam]  |  32 anos - Masculino - CPF: ...      |
|  +--------+  Tel: (11) 98765-4321                |
|                                                  |
|              [Editar]  [Nova Consulta]            |
+--------------------------------------------------+

Hover no avatar:
+--------+
| (foto) |
| [cam]  |  <-- overlay semi-transparente com icone
+--------+
```

