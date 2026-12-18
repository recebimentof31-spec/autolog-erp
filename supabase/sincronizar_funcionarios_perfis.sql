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

-- Quando o próprio usuário troca a foto em Meu Perfil, replica a imagem
-- para o cadastro de Funcionários e para todas as telas que usam esse cadastro.
create or replace function public.sincronizar_foto_perfil_com_funcionario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.funcionario_id is not null then
    update public.funcionarios
       set avatar_url = new.avatar_url,
           updated_at = now()
     where id = new.funcionario_id
       and avatar_url is distinct from new.avatar_url;
  end if;

  return new;
end;
$$;

drop trigger if exists perfis_sincronizar_foto_funcionario
on public.perfis_usuario;

create trigger perfis_sincronizar_foto_funcionario
after update of avatar_url
on public.perfis_usuario
for each row
when (old.avatar_url is distinct from new.avatar_url)
execute function public.sincronizar_foto_perfil_com_funcionario();

-- O nome oficial vem sempre de Funcionários. Isso impede que um usuário
-- altere o próprio nome nos rankings e relatórios pela tela Meu Perfil.
create or replace function public.preservar_nome_oficial_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.funcionario_id is not null then
    select f.nome
      into new.nome_exibicao
      from public.funcionarios f
     where f.id = new.funcionario_id;
  end if;

  return new;
end;
$$;

drop trigger if exists perfis_preservar_nome_oficial
on public.perfis_usuario;

create trigger perfis_preservar_nome_oficial
before update of nome_exibicao
on public.perfis_usuario
for each row
when (old.nome_exibicao is distinct from new.nome_exibicao)
execute function public.preservar_nome_oficial_perfil();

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
