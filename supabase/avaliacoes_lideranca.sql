create table if not exists public.avaliacoes_lideranca_mensais (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references public.funcionarios(id) on delete restrict,
  avaliador_id uuid not null references public.perfis_usuario(id) on delete restrict,
  competencia date not null,
  execucao_funcao integer not null check (execucao_funcao between 0 and 30),
  organizacao_controle integer not null check (organizacao_controle between 0 and 20),
  apoio_operacao integer not null check (apoio_operacao between 0 and 20),
  comunicacao_retorno integer not null check (comunicacao_retorno between 0 and 15),
  responsabilidade_postura integer not null check (responsabilidade_postura between 0 and 15),
  nota_final integer not null check (nota_final between 0 and 100),
  classificacao text not null,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (funcionario_id, competencia)
);

alter table public.avaliacoes_lideranca_mensais enable row level security;

drop policy if exists "avaliacao_lideranca_admin_select" on public.avaliacoes_lideranca_mensais;
create policy "avaliacao_lideranca_admin_select"
on public.avaliacoes_lideranca_mensais for select
to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador')
  )
);

drop policy if exists "avaliacao_lideranca_admin_insert" on public.avaliacoes_lideranca_mensais;
create policy "avaliacao_lideranca_admin_insert"
on public.avaliacoes_lideranca_mensais for insert
to authenticated
with check (
  exists (
    select 1 from public.perfis_usuario p
    where p.id = avaliador_id
      and p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador')
  )
);

drop policy if exists "avaliacao_lideranca_admin_update" on public.avaliacoes_lideranca_mensais;
create policy "avaliacao_lideranca_admin_update"
on public.avaliacoes_lideranca_mensais for update
to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador')
  )
)
with check (
  exists (
    select 1 from public.perfis_usuario p
    where p.id = avaliador_id
      and p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador')
  )
);

drop policy if exists "avaliacao_lideranca_admin_delete" on public.avaliacoes_lideranca_mensais;
create policy "avaliacao_lideranca_admin_delete"
on public.avaliacoes_lideranca_mensais for delete
to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador')
  )
);
