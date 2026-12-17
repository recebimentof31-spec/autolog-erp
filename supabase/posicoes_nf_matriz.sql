create table if not exists public.posicoes_nf_matriz (
  id uuid primary key default gen_random_uuid(),
  nf text not null,
  fornecedor text not null,
  transportadora text,
  vencimento date not null,
  status text not null default 'Pendente' check (status in ('Pendente','Em contato','Aguardando retorno','Agendada','Em trânsito','Integrada','Não localizada')),
  previsao_entrega date,
  posicao text not null default 'Aguardando contato com a transportadora.',
  observacoes text,
  data_solicitacao date not null default current_date,
  origem_arquivo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posicoes_nf_matriz_nf_vencimento_key unique (nf, vencimento)
);

alter table public.posicoes_nf_matriz enable row level security;
grant select, insert, update, delete on public.posicoes_nf_matriz to authenticated;

drop policy if exists "posicoes_matriz_select" on public.posicoes_nf_matriz;
create policy "posicoes_matriz_select" on public.posicoes_nf_matriz
for select to authenticated using (true);

drop policy if exists "posicoes_matriz_insert" on public.posicoes_nf_matriz;
create policy "posicoes_matriz_insert" on public.posicoes_nf_matriz
for insert to authenticated with check (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel,''))) in ('admin','administrador','apoio','agendamento')
  )
);

drop policy if exists "posicoes_matriz_update" on public.posicoes_nf_matriz;
create policy "posicoes_matriz_update" on public.posicoes_nf_matriz
for update to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel,''))) in ('admin','administrador','apoio','agendamento')
  )
)
with check (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel,''))) in ('admin','administrador','apoio','agendamento')
  )
);

drop policy if exists "posicoes_matriz_delete" on public.posicoes_nf_matriz;
create policy "posicoes_matriz_delete" on public.posicoes_nf_matriz
for delete to authenticated using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel,''))) in ('admin','administrador')
  )
);
