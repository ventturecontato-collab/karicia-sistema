-- Habilitar realtime para a tabela leads (necessário para o CRM atualizar sem F5)
ALTER PUBLICATION supabase_realtime ADD TABLE public.leads;
