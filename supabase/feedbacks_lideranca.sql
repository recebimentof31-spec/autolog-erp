create table if not exists public.feedbacks_lideranca (
  id uuid primary key default gen_random_uuid(),
  categoria text not null,
  ponto_positivo text,
  melhoria text not null,
  sugestao text not null,
  competencia date not null,
  anonimo boolean not null default true,
  autor_perfil_id uuid references public.perfis_usuario(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint feedback_identificacao_coerente check (
    (anonimo is true and autor_perfil_id is null)
    or
    (anonimo is false and autor_perfil_id is not null)
  )
);

alter table public.feedbacks_lideranca enable row level security;

create table if not exists public.feedbacks_envios_mensais (
  auth_user_id uuid not null,
  competencia date not null,
  created_at timestamptz not null default now(),
  primary key (auth_user_id, competencia)
);

alter table public.feedbacks_envios_mensais enable row level security;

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

create or replace function public.enviar_feedback_lideranca(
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

  if trim(coalesce(p_categoria, '')) = ''
     or trim(coalesce(p_melhoria, '')) = ''
     or trim(coalesce(p_sugestao, '')) = '' then
    raise exception 'Preencha os campos obrigatórios.';
  end if;

  begin
    insert into public.feedbacks_envios_mensais (auth_user_id, competencia)
    values (v_usuario, v_competencia);
  exception when unique_violation then
    raise exception 'Você já enviou seu feedback neste mês.';
  end;

  insert into public.feedbacks_lideranca (
    categoria, ponto_positivo, melhoria, sugestao,
    competencia, anonimo, autor_perfil_id
  ) values (
    trim(p_categoria), nullif(trim(coalesce(p_ponto_positivo, '')), ''),
    trim(p_melhoria), trim(p_sugestao), v_competencia,
    coalesce(p_anonimo, true),
    case when coalesce(p_anonimo, true) then null else v_perfil end
  ) returning id into v_feedback;

  return v_feedback;
end;
$$;

revoke all on function public.enviar_feedback_lideranca(text,text,text,text,boolean) from public;
grant execute on function public.enviar_feedback_lideranca(text,text,text,text,boolean) to authenticated;
