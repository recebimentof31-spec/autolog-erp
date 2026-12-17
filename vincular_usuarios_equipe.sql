alter table public.perfis_usuario
  drop constraint if exists perfis_usuario_papel_check;

alter table public.perfis_usuario
  add constraint perfis_usuario_papel_check
  check (papel in ('admin', 'administrador', 'lider', 'agendamento', 'apoio', 'colaborador'));

with equipe(auth_user_id, nome_exibicao, papel, nome_busca) as (
  values
    ('1aef1f29-aec3-453b-a336-8a7b18333193'::uuid, 'Derick Bryan', 'admin', 'Derick Bryan%'),
    ('8d80597e-655e-41c5-a35a-dfd3e3692f62'::uuid, 'Arão Alves', 'lider', 'Arão Alves%'),
    ('f900960c-e6ba-4659-b287-88d9d49344af'::uuid, 'Naelson Melo', 'lider', 'Naelson Melo%'),
    ('423af0d7-a8a2-4818-af75-6dab1ba4ab2d'::uuid, 'Antonio Carlos', 'lider', 'Antônio Carlos%'),
    ('0ce2c8b2-267f-4582-9954-64c112784923'::uuid, 'Helena Carla', 'agendamento', 'Helena Carla%'),
    ('92f341a4-bccb-4aeb-b616-b38a640e4f3f'::uuid, 'Lucas Almeida', 'colaborador', 'Lucas Pereira%'),
    ('59679df5-f2f0-47aa-a9db-33b31eff15d9'::uuid, 'Bruno Victor', 'colaborador', 'Bruno Victor%'),
    ('b3ea7a4f-c344-41cc-a7dc-b51e0ced8891'::uuid, 'Denis Claudio', 'colaborador', 'Denis Claudio%'),
    ('d247c765-29f8-431b-b5c1-3695462b9cb1'::uuid, 'Carlos Henrique', 'colaborador', 'Carlos Henrique%'),
    ('2a6f8d91-4efa-49f1-b80c-52bd46966e87'::uuid, 'Cristian Ryan', 'colaborador', 'Cristian Ryan%'),
    ('cb95079e-c17a-482d-87a4-6ab46130700a'::uuid, 'Wellington Silva', 'colaborador', 'Wellington%'),
    ('22d04959-bd17-4476-bcc2-bffc3f0edb5c'::uuid, 'Wilson Martins', 'colaborador', 'Wilson Martins%')
), resolvida as (
  select e.*, (
    select f.id from public.funcionarios f
    where f.nome ilike e.nome_busca
    order by f.created_at nulls last
    limit 1
  ) as funcionario_id
  from equipe e
)
update public.perfis_usuario p
set funcionario_id = coalesce(r.funcionario_id, p.funcionario_id),
    nome_exibicao = r.nome_exibicao,
    papel = r.papel,
    ativo = true,
    updated_at = now()
from resolvida r
where p.auth_user_id = r.auth_user_id;

with equipe(auth_user_id, nome_exibicao, papel, nome_busca) as (
  values
    ('1aef1f29-aec3-453b-a336-8a7b18333193'::uuid, 'Derick Bryan', 'admin', 'Derick Bryan%'),
    ('8d80597e-655e-41c5-a35a-dfd3e3692f62'::uuid, 'Arão Alves', 'lider', 'Arão Alves%'),
    ('f900960c-e6ba-4659-b287-88d9d49344af'::uuid, 'Naelson Melo', 'lider', 'Naelson Melo%'),
    ('423af0d7-a8a2-4818-af75-6dab1ba4ab2d'::uuid, 'Antonio Carlos', 'lider', 'Antônio Carlos%'),
    ('0ce2c8b2-267f-4582-9954-64c112784923'::uuid, 'Helena Carla', 'agendamento', 'Helena Carla%'),
    ('92f341a4-bccb-4aeb-b616-b38a640e4f3f'::uuid, 'Lucas Almeida', 'colaborador', 'Lucas Pereira%'),
    ('59679df5-f2f0-47aa-a9db-33b31eff15d9'::uuid, 'Bruno Victor', 'colaborador', 'Bruno Victor%'),
    ('b3ea7a4f-c344-41cc-a7dc-b51e0ced8891'::uuid, 'Denis Claudio', 'colaborador', 'Denis Claudio%'),
    ('d247c765-29f8-431b-b5c1-3695462b9cb1'::uuid, 'Carlos Henrique', 'colaborador', 'Carlos Henrique%'),
    ('2a6f8d91-4efa-49f1-b80c-52bd46966e87'::uuid, 'Cristian Ryan', 'colaborador', 'Cristian Ryan%'),
    ('cb95079e-c17a-482d-87a4-6ab46130700a'::uuid, 'Wellington Silva', 'colaborador', 'Wellington%'),
    ('22d04959-bd17-4476-bcc2-bffc3f0edb5c'::uuid, 'Wilson Martins', 'colaborador', 'Wilson Martins%')
), resolvida as (
  select e.*, (
    select f.id from public.funcionarios f
    where f.nome ilike e.nome_busca
    order by f.created_at nulls last
    limit 1
  ) as funcionario_id
  from equipe e
)
insert into public.perfis_usuario
  (auth_user_id, funcionario_id, nome_exibicao, papel, ativo)
select r.auth_user_id, r.funcionario_id, r.nome_exibicao, r.papel, true
from resolvida r
where not exists (
  select 1 from public.perfis_usuario p where p.auth_user_id = r.auth_user_id
);

select
  p.nome_exibicao,
  p.papel,
  p.auth_user_id,
  f.nome as funcionario_vinculado,
  p.ativo
from public.perfis_usuario p
left join public.funcionarios f on f.id = p.funcionario_id
where p.auth_user_id in (
  '1aef1f29-aec3-453b-a336-8a7b18333193',
  '8d80597e-655e-41c5-a35a-dfd3e3692f62',
  'f900960c-e6ba-4659-b287-88d9d49344af',
  '423af0d7-a8a2-4818-af75-6dab1ba4ab2d',
  '0ce2c8b2-267f-4582-9954-64c112784923',
  '92f341a4-bccb-4aeb-b616-b38a640e4f3f',
  '59679df5-f2f0-47aa-a9db-33b31eff15d9',
  'b3ea7a4f-c344-41cc-a7dc-b51e0ced8891',
  'd247c765-29f8-431b-b5c1-3695462b9cb1',
  '2a6f8d91-4efa-49f1-b80c-52bd46966e87',
  'cb95079e-c17a-482d-87a4-6ab46130700a',
  '22d04959-bd17-4476-bcc2-bffc3f0edb5c'
)
order by p.papel, p.nome_exibicao;
