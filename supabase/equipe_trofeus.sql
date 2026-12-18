-- Perfis públicos seguros para a página Equipe e a Sala de Troféus.
-- Nenhuma observação de avaliação, feedback ou dado de autenticação é exposto.

create or replace function public.usuario_ativo_no_sistema()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.perfis_usuario p
     where p.auth_user_id = auth.uid()
       and p.ativo is true
  );
$$;

create or replace function public.listar_equipe_publica()
returns table (
  id uuid,
  nome text,
  cargo text,
  turno text,
  avatar_url text,
  media_avaliacoes numeric,
  total_skus bigint,
  dias_meta bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.usuario_ativo_no_sistema() then
    raise exception 'Acesso não autorizado';
  end if;

  return query
  select
    f.id,
    f.nome,
    f.cargo,
    f.turno,
    f.avatar_url,
    coalesce(round(avg(a.nota_final)::numeric, 1), 0) as media_avaliacoes,
    coalesce((select sum(lp.skus)::bigint from public.lancamentos_produtividade lp where lp.funcionario_id = f.id), 0) as total_skus,
    coalesce((select count(*)::bigint from public.lancamentos_produtividade lp where lp.funcionario_id = f.id and lp.skus >= 120), 0) as dias_meta
  from public.funcionarios f
  left join public.avaliacoes_semanais a on a.funcionario_id = f.id
  where lower(trim(coalesce(f.status, ''))) = 'ativo'
  group by f.id, f.nome, f.cargo, f.turno, f.avatar_url
  order by f.nome;
end;
$$;

create or replace function public.obter_perfil_publico_equipe(p_funcionario_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  resultado jsonb;
begin
  if not public.usuario_ativo_no_sistema() then
    raise exception 'Acesso não autorizado';
  end if;

  select jsonb_build_object(
    'funcionario', jsonb_build_object(
      'id', f.id,
      'nome', f.nome,
      'cargo', f.cargo,
      'turno', f.turno,
      'avatar_url', f.avatar_url
    ),
    'produtividade', coalesce((
      select jsonb_agg(jsonb_build_object('data', lp.data, 'skus', lp.skus, 'bonus', lp.bonus, 'itens', lp.itens) order by lp.data)
      from public.lancamentos_produtividade lp
      where lp.funcionario_id = f.id
    ), '[]'::jsonb),
    'avaliacoes', coalesce((
      select jsonb_agg(jsonb_build_object('periodo_inicio', a.periodo_inicio, 'nota_final', a.nota_final, 'classificacao', a.classificacao) order by a.periodo_inicio)
      from public.avaliacoes_semanais a
      where a.funcionario_id = f.id
    ), '[]'::jsonb),
    'podios', coalesce((
      with totais as (
        select date_trunc('month', lp.data)::date as competencia,
               lp.funcionario_id,
               sum(lp.skus) as total_skus
          from public.lancamentos_produtividade lp
         group by 1, 2
      ), colocacoes as (
        select competencia,
               funcionario_id,
               total_skus,
               dense_rank() over (partition by competencia order by total_skus desc) as posicao
          from totais
      )
      select jsonb_agg(jsonb_build_object('competencia', c.competencia, 'posicao', c.posicao, 'total_skus', c.total_skus) order by c.competencia desc)
        from colocacoes c
       where c.funcionario_id = f.id
         and c.posicao <= 3
    ), '[]'::jsonb)
  ) into resultado
  from public.funcionarios f
  where f.id = p_funcionario_id
    and lower(trim(coalesce(f.status, ''))) = 'ativo';

  return resultado;
end;
$$;

revoke all on function public.usuario_ativo_no_sistema() from public, anon;
revoke all on function public.listar_equipe_publica() from public, anon;
revoke all on function public.obter_perfil_publico_equipe(uuid) from public, anon;

grant execute on function public.usuario_ativo_no_sistema() to authenticated;
grant execute on function public.listar_equipe_publica() to authenticated;
grant execute on function public.obter_perfil_publico_equipe(uuid) to authenticated;
