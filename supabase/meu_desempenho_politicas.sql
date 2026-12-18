alter table public.lancamentos_produtividade enable row level security;

-- Substitui a leitura geral criada na instalação inicial. Administradores e
-- líderes continuam vendo a equipe; colaboradores consultam apenas o próprio histórico.
drop policy if exists "produtividade_select_autenticado" on public.lancamentos_produtividade;
drop policy if exists "produtividade_proprio_select" on public.lancamentos_produtividade;
create policy "produtividade_proprio_select"
on public.lancamentos_produtividade for select
to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and (
        lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador', 'lider')
        or p.funcionario_id = lancamentos_produtividade.funcionario_id
      )
  )
);

alter table public.avaliacoes_semanais enable row level security;

drop policy if exists "avaliacoes_proprias_select" on public.avaliacoes_semanais;
create policy "avaliacoes_proprias_select"
on public.avaliacoes_semanais for select
to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and (
        lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador', 'lider')
        or p.funcionario_id = avaliacoes_semanais.funcionario_id
      )
  )
);
