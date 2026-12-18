-- Mantém nome e foto do login vinculados ao cadastro profissional.
-- E-mail e papel de acesso não são alterados por esta automação.

create or replace function public.sincronizar_funcionario_com_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.perfis_usuario
     set nome_exibicao = new.nome,
         avatar_url = new.avatar_url,
         updated_at = now()
   where funcionario_id = new.id;

  return new;
end;
$$;

drop trigger if exists funcionarios_sincronizar_perfil
on public.funcionarios;

create trigger funcionarios_sincronizar_perfil
after update of nome, avatar_url
on public.funcionarios
for each row
when (
  old.nome is distinct from new.nome
  or old.avatar_url is distinct from new.avatar_url
)
execute function public.sincronizar_funcionario_com_perfil();

-- Corrige agora os perfis que já estavam vinculados antes desta atualização.
update public.perfis_usuario p
   set nome_exibicao = f.nome,
       avatar_url = f.avatar_url,
       updated_at = now()
  from public.funcionarios f
 where p.funcionario_id = f.id
   and (
     p.nome_exibicao is distinct from f.nome
     or p.avatar_url is distinct from f.avatar_url
   );
