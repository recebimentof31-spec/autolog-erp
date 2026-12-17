create table if not exists public.recebimentos_operacionais (
  id uuid primary key default gen_random_uuid(),
  data_prevista date not null,
  data_recebimento date,
  nf text not null,
  fornecedor text not null,
  transportadora text,
  volumes text,
  origem text not null default 'Compra' check (origem in ('Compra','Transferência')),
  filial_origem text,
  valor numeric(14,2) check (valor is null or valor >= 0),
  status text not null default 'Agendada' check (status in ('Agendada','Aguardando embarque','Em trânsito','Recebida','Integrada','Pendência','Cancelada')),
  vencimento date,
  conhecimento text,
  posicao text,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.recebimentos_operacionais enable row level security;
grant select, insert, update, delete on public.recebimentos_operacionais to authenticated;
drop policy if exists "recebimento_select" on public.recebimentos_operacionais;
create policy "recebimento_select" on public.recebimentos_operacionais for select to authenticated using (true);
drop policy if exists "recebimento_insert" on public.recebimentos_operacionais;
create policy "recebimento_insert" on public.recebimentos_operacionais for insert to authenticated with check (exists (select 1 from public.perfis_usuario p where p.auth_user_id=auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel,''))) in ('admin','administrador','apoio','agendamento')));
drop policy if exists "recebimento_update" on public.recebimentos_operacionais;
create policy "recebimento_update" on public.recebimentos_operacionais for update to authenticated using (exists (select 1 from public.perfis_usuario p where p.auth_user_id=auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel,''))) in ('admin','administrador','apoio','agendamento'))) with check (exists (select 1 from public.perfis_usuario p where p.auth_user_id=auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel,''))) in ('admin','administrador','apoio','agendamento')));
drop policy if exists "recebimento_delete" on public.recebimentos_operacionais;
create policy "recebimento_delete" on public.recebimentos_operacionais for delete to authenticated using (exists (select 1 from public.perfis_usuario p where p.auth_user_id=auth.uid() and p.ativo is true and lower(trim(coalesce(p.papel,''))) in ('admin','administrador')));

insert into public.funcionarios (nome,matricula,cargo,setor,turno,data_admissao,status)
select 'Helena Carla Santos da Silva','REC-010','Agendamento','Recebimento','A definir',date '2022-11-21','Ativo'
where not exists (select 1 from public.funcionarios where lower(nome)=lower('Helena Carla Santos da Silva') or matricula='REC-010');
