# Instalação do módulo de Recebimento

## 1. Atualizar os arquivos do site

Extraia o pacote na raiz do projeto `autolog-erp`, permitindo a substituição dos arquivos existentes.

## 2. Criar a estrutura no Supabase

No painel do Supabase, abra **SQL Editor**, copie todo o conteúdo de
`supabase/recebimento_operacional.sql` e execute com **Run**.

O script cria:

- a tabela única de agendamentos, valores e posição das notas;
- as regras de acesso e edição;
- o cadastro provisório da Helena na tabela de funcionários, caso ainda não exista.

## 3. Publicar

No terminal do Codespaces, execute:

```bash
git add .
git commit -m "feat: adiciona modulo operacional de recebimento"
git push origin main
```

## 4. Acesso da Helena

O cadastro de funcionário não cria automaticamente um login. Para liberar o acesso da Helena,
crie a usuária em **Authentication > Users** e vincule o identificador dela em
`perfis_usuario` usando o papel `apoio` ou `agendamento`.

Permissões do módulo:

- administrador: consultar, cadastrar, editar e excluir;
- apoio/agendamento: consultar, cadastrar e editar;
- demais usuários autenticados: somente consultar e imprimir.
