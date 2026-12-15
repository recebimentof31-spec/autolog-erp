create table if not exists public.lancamentos_produtividade (
    id uuid primary key default gen_random_uuid(),
    funcionario_id uuid not null references public.funcionarios(id) on delete cascade,
    data date not null,
    skus integer not null default 0 check (skus >= 0),
    bonus integer not null default 0 check (bonus >= 0),
    itens integer not null default 0 check (itens >= 0),
    criado_em timestamptz not null default now(),
    atualizado_em timestamptz not null default now(),
    unique (funcionario_id, data)
);

alter table public.lancamentos_produtividade enable row level security;
grant select, insert, update, delete on public.lancamentos_produtividade to authenticated;

drop policy if exists "produtividade_select_autenticado" on public.lancamentos_produtividade;
create policy "produtividade_select_autenticado" on public.lancamentos_produtividade for select to authenticated using (true);

drop policy if exists "produtividade_admin_insert" on public.lancamentos_produtividade;
create policy "produtividade_admin_insert" on public.lancamentos_produtividade for insert to authenticated with check (
    exists (select 1 from public.perfis_usuario p where p.auth_user_id = auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel, ''))) in ('admin','administrador','lider'))
);
drop policy if exists "produtividade_admin_update" on public.lancamentos_produtividade;
create policy "produtividade_admin_update" on public.lancamentos_produtividade for update to authenticated using (
    exists (select 1 from public.perfis_usuario p where p.auth_user_id = auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel, ''))) in ('admin','administrador','lider'))
) with check (
    exists (select 1 from public.perfis_usuario p where p.auth_user_id = auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel, ''))) in ('admin','administrador','lider'))
);
drop policy if exists "produtividade_admin_delete" on public.lancamentos_produtividade;
create policy "produtividade_admin_delete" on public.lancamentos_produtividade for delete to authenticated using (
    exists (select 1 from public.perfis_usuario p where p.auth_user_id = auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel, ''))) in ('admin','administrador','lider'))
);
