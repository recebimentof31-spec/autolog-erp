create table if not exists public.feedbacks_lideranca (
  id uuid primary key default gen_random_uuid(),
  destinatario text not null,
  categoria text not null,
  ponto_positivo text,
  melhoria text not null,
  sugestao text not null,
  competencia date not null,
  anonimo boolean not null default true,
  autor_perfil_id uuid not null references public.perfis_usuario(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.feedbacks_lideranca enable row level security;
alter table public.feedbacks_lideranca drop constraint if exists feedback_identificacao_coerente;
alter table public.feedbacks_lideranca add column if not exists destinatario text;
update public.feedbacks_lideranca set destinatario = 'derick' where destinatario is null;
alter table public.feedbacks_lideranca alter column destinatario set not null;
alter table public.feedbacks_lideranca drop constraint if exists feedback_destinatario_check;
alter table public.feedbacks_lideranca add constraint feedback_destinatario_check
  check (destinatario in ('derick', 'arao', 'naelson', 'antonio'));

create table if not exists public.feedbacks_envios_mensais (
  auth_user_id uuid not null,
  competencia date not null,
  destinatario text not null,
  created_at timestamptz not null default now(),
  primary key (auth_user_id, competencia, destinatario)
);

alter table public.feedbacks_envios_mensais enable row level security;
alter table public.feedbacks_envios_mensais add column if not exists destinatario text;
update public.feedbacks_envios_mensais set destinatario = 'derick' where destinatario is null;
alter table public.feedbacks_envios_mensais alter column destinatario set not null;
alter table public.feedbacks_envios_mensais drop constraint if exists feedbacks_envios_mensais_pkey;
alter table public.feedbacks_envios_mensais add primary key (auth_user_id, competencia, destinatario);

drop policy if exists "feedback_equipe_insert" on public.feedbacks_lideranca;

drop policy if exists "feedback_admin_select" on public.feedbacks_lideranca;
create policy "feedback_admin_select"
on public.feedbacks_lideranca for select
to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel, ''))) in ('admin', 'administrador')
  )
);

drop policy if exists "feedback_lider_select" on public.feedbacks_lideranca;
create policy "feedback_lider_select"
on public.feedbacks_lideranca for select
to authenticated
using (
  exists (
    select 1 from public.perfis_usuario p
    where p.auth_user_id = auth.uid()
      and p.ativo is true
      and lower(trim(coalesce(p.papel, ''))) = 'lider'
      and destinatario = case
        when translate(lower(p.nome_exibicao), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') like '%arao%' then 'arao'
        when translate(lower(p.nome_exibicao), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') like '%naelson%' then 'naelson'
        when translate(lower(p.nome_exibicao), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') like '%antonio%' then 'antonio'
        else ''
      end
  )
);

create or replace view public.feedbacks_lideranca_visiveis
with (security_invoker = true)
as
select
  f.id,
  f.destinatario,
  f.categoria,
  f.ponto_positivo,
  f.melhoria,
  f.sugestao,
  f.anonimo,
  f.created_at,
  case when f.anonimo is false then p.nome_exibicao else null end as autor_nome
from public.feedbacks_lideranca f
left join public.perfis_usuario p on p.id = f.autor_perfil_id;

grant select on public.feedbacks_lideranca_visiveis to authenticated;

drop function if exists public.enviar_feedback_lideranca(text,text,text,text,boolean);

create or replace function public.enviar_feedback_lideranca(
  p_destinatario text,
  p_categoria text,
  p_ponto_positivo text,
  p_melhoria text,
  p_sugestao text,
  p_anonimo boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario uuid := auth.uid();
  v_perfil uuid;
  v_competencia date := date_trunc('month', current_date)::date;
  v_feedback uuid;
begin
  if v_usuario is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select id into v_perfil
  from public.perfis_usuario
  where auth_user_id = v_usuario and ativo is true;

  if v_perfil is null then
    raise exception 'Perfil ativo não encontrado.';
  end if;

  if p_destinatario not in ('derick', 'arao', 'naelson', 'antonio') then
    raise exception 'Destinatário inválido.';
  end if;

  if trim(coalesce(p_categoria, '')) = ''
     or trim(coalesce(p_melhoria, '')) = ''
     or trim(coalesce(p_sugestao, '')) = '' then
    raise exception 'Preencha os campos obrigatórios.';
  end if;

  begin
    insert into public.feedbacks_envios_mensais (auth_user_id, competencia, destinatario)
    values (v_usuario, v_competencia, p_destinatario);
  exception when unique_violation then
    raise exception 'Você já enviou um feedback para esta liderança neste mês.';
  end;

  insert into public.feedbacks_lideranca (
    destinatario, categoria, ponto_positivo, melhoria, sugestao,
    competencia, anonimo, autor_perfil_id
  ) values (
    p_destinatario, trim(p_categoria), nullif(trim(coalesce(p_ponto_positivo, '')), ''),
    trim(p_melhoria), trim(p_sugestao), v_competencia,
    coalesce(p_anonimo, true),
    v_perfil
  ) returning id into v_feedback;

  return v_feedback;
end;
$$;

revoke all on function public.enviar_feedback_lideranca(text,text,text,text,text,boolean) from public;
grant execute on function public.enviar_feedback_lideranca(text,text,text,text,text,boolean) to authenticated;
