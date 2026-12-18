# Instalação da área Meu desempenho

## 1. Atualizar o site

Extraia o pacote na raiz do projeto `autolog-erp`, permitindo a substituição dos arquivos existentes.

## 2. Atualizar as permissões no Supabase

No Supabase, abra **SQL Editor**, copie somente o conteúdo do arquivo
`supabase/meu_desempenho_politicas.sql` e execute com **Run**.

Não cole este arquivo de instruções no SQL Editor.

## 3. Publicar

```bash
git add .
git commit -m "feat: adiciona area meu desempenho"
git push origin main
```

## Resultado

- Conferentes entram em uma área pessoal com as próprias avaliações e produtividade.
- Eles continuam com acesso ao Ranking, Feedbacks e Meu perfil.
- Cadastros, avaliações, relatórios, produtividade administrativa, recebimento e configurações ficam ocultos e bloqueados para o papel `colaborador`.
- Administradores e líderes mantêm o acesso atual.
