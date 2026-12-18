-- Perfis públicos seguros para Equipe e Sala de Troféus.
-- Observações, feedbacks e dados de autenticação não são expostos.

create or replace function public.usuario_ativo_no_sistema()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.perfis_usuario p where p.auth_user_id=auth.uid() and p.ativo is true);
$$;

-- A assinatura mudou na versão com trilhas; por isso a função anterior é recriada.
drop function if exists public.listar_equipe_publica();
create function public.listar_equipe_publica()
returns table(
  id uuid, nome text, cargo text, turno text, avatar_url text, trilha text,
  media_avaliacoes numeric, total_avaliacoes bigint, melhor_nota numeric,
  total_skus bigint, dias_meta bigint, total_agendamentos bigint,
  total_recebidas bigint, total_posicoes bigint
)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.usuario_ativo_no_sistema() then raise exception 'Acesso não autorizado'; end if;
  return query
  select f.id,f.nome,f.cargo,f.turno,f.avatar_url,
    case
      when lower(trim(coalesce(f.cargo,''))) in ('líder','lider','encarregado') then 'lideranca'
      when lower(trim(coalesce(f.cargo,'')))='agendamento' then 'agendamento'
      else 'conferente'
    end as trilha,
    case
      when lower(trim(coalesce(f.cargo,''))) in ('líder','lider','encarregado')
        then coalesce((select round(avg(al.nota_final)::numeric,1) from public.avaliacoes_lideranca_mensais al where al.funcionario_id=f.id),0)
      when lower(trim(coalesce(f.cargo,'')))='agendamento' then 0
      else coalesce((select round(avg(a.nota_final)::numeric,1) from public.avaliacoes_semanais a where a.funcionario_id=f.id),0)
    end as media_avaliacoes,
    case
      when lower(trim(coalesce(f.cargo,''))) in ('líder','lider','encarregado') then (select count(*) from public.avaliacoes_lideranca_mensais al where al.funcionario_id=f.id)
      else (select count(*) from public.avaliacoes_semanais a where a.funcionario_id=f.id)
    end::bigint as total_avaliacoes,
    case
      when lower(trim(coalesce(f.cargo,''))) in ('líder','lider','encarregado') then coalesce((select max(al.nota_final) from public.avaliacoes_lideranca_mensais al where al.funcionario_id=f.id),0)
      else coalesce((select max(a.nota_final) from public.avaliacoes_semanais a where a.funcionario_id=f.id),0)
    end::numeric as melhor_nota,
    coalesce((select sum(lp.skus)::bigint from public.lancamentos_produtividade lp where lp.funcionario_id=f.id),0) as total_skus,
    coalesce((select count(*)::bigint from public.lancamentos_produtividade lp where lp.funcionario_id=f.id and lp.skus>=120),0) as dias_meta,
    case when lower(trim(coalesce(f.cargo,'')))='agendamento' then (select count(*) from public.recebimentos_operacionais) else 0 end::bigint as total_agendamentos,
    case when lower(trim(coalesce(f.cargo,'')))='agendamento' then (select count(*) from public.recebimentos_operacionais where data_recebimento is not null) else 0 end::bigint as total_recebidas,
    case when lower(trim(coalesce(f.cargo,'')))='agendamento' then (select count(*) from public.posicoes_nf_matriz) else 0 end::bigint as total_posicoes
  from public.funcionarios f
  where lower(trim(coalesce(f.status,'')))='ativo'
    and not exists (
      select 1
      from public.perfis_usuario pu
      where pu.funcionario_id=f.id
        and lower(trim(coalesce(pu.papel,''))) in ('admin','administrador')
        and pu.ativo is true
    )
  order by f.nome;
end; $$;

create or replace function public.obter_perfil_publico_equipe(p_funcionario_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare resultado jsonb;
begin
  if not public.usuario_ativo_no_sistema() then raise exception 'Acesso não autorizado'; end if;
  select jsonb_build_object(
    'funcionario',jsonb_build_object(
      'id',f.id,'nome',f.nome,'cargo',f.cargo,'turno',f.turno,'avatar_url',f.avatar_url,
      'trilha',case when lower(trim(coalesce(f.cargo,''))) in ('líder','lider','encarregado') then 'lideranca' when lower(trim(coalesce(f.cargo,'')))='agendamento' then 'agendamento' else 'conferente' end
    ),
    'produtividade',coalesce((select jsonb_agg(jsonb_build_object('data',lp.data,'skus',lp.skus,'bonus',lp.bonus,'itens',lp.itens) order by lp.data) from public.lancamentos_produtividade lp where lp.funcionario_id=f.id),'[]'::jsonb),
    'avaliacoes',coalesce((select jsonb_agg(jsonb_build_object('periodo_inicio',a.periodo_inicio,'nota_final',a.nota_final,'classificacao',a.classificacao) order by a.periodo_inicio) from public.avaliacoes_semanais a where a.funcionario_id=f.id),'[]'::jsonb),
    'avaliacoes_lideranca',coalesce((select jsonb_agg(jsonb_build_object(
      'competencia',al.competencia,'nota_final',al.nota_final,'classificacao',al.classificacao,
      'execucao_funcao',al.execucao_funcao,'organizacao_controle',al.organizacao_controle,
      'apoio_operacao',al.apoio_operacao,'comunicacao_retorno',al.comunicacao_retorno,
      'responsabilidade_postura',al.responsabilidade_postura
    ) order by al.competencia) from public.avaliacoes_lideranca_mensais al where al.funcionario_id=f.id),'[]'::jsonb),
    'podios',coalesce((
      with totais as(select date_trunc('month',lp.data)::date competencia,lp.funcionario_id,sum(lp.skus) total_skus from public.lancamentos_produtividade lp group by 1,2),
      colocacoes as(select competencia,funcionario_id,total_skus,dense_rank() over(partition by competencia order by total_skus desc) posicao from totais)
      select jsonb_agg(jsonb_build_object('competencia',c.competencia,'posicao',c.posicao,'total_skus',c.total_skus) order by c.competencia desc) from colocacoes c where c.funcionario_id=f.id and c.posicao<=3
    ),'[]'::jsonb),
    'podios_lideranca',coalesce((
      with colocacoes as(select al.competencia,al.funcionario_id,al.nota_final,dense_rank() over(partition by al.competencia order by al.nota_final desc) posicao from public.avaliacoes_lideranca_mensais al)
      select jsonb_agg(jsonb_build_object('competencia',c.competencia,'posicao',c.posicao,'nota_final',c.nota_final) order by c.competencia desc) from colocacoes c where c.funcionario_id=f.id and c.posicao=1
    ),'[]'::jsonb),
    'operacao_agendamento',jsonb_build_object(
      'agendamentos',(select count(*) from public.recebimentos_operacionais),
      'recebidas',(select count(*) from public.recebimentos_operacionais where data_recebimento is not null),
      'valores_lancados',(select count(*) from public.recebimentos_operacionais where data_recebimento is not null and valor is not null),
      'posicoes',(select count(*) from public.posicoes_nf_matriz),
      'posicoes_concluidas',(select count(*) from public.posicoes_nf_matriz where status='Integrada'),
      'meses_atividade',(select count(distinct mes) from(
        select date_trunc('month',created_at)::date mes from public.recebimentos_operacionais
        union select date_trunc('month',created_at)::date mes from public.posicoes_nf_matriz
      ) atividade)
    )
  ) into resultado
  from public.funcionarios f
  where f.id=p_funcionario_id
    and lower(trim(coalesce(f.status,'')))='ativo'
    and not exists (
      select 1
      from public.perfis_usuario pu
      where pu.funcionario_id=f.id
        and lower(trim(coalesce(pu.papel,''))) in ('admin','administrador')
        and pu.ativo is true
    );
  return resultado;
end; $$;

revoke all on function public.usuario_ativo_no_sistema() from public,anon;
revoke all on function public.listar_equipe_publica() from public,anon;
revoke all on function public.obter_perfil_publico_equipe(uuid) from public,anon;
grant execute on function public.usuario_ativo_no_sistema() to authenticated;
grant execute on function public.listar_equipe_publica() to authenticated;
grant execute on function public.obter_perfil_publico_equipe(uuid) to authenticated;
