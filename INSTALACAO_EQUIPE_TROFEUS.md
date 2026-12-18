# Instalação — Equipe e Sala de Troféus

## 1. Atualizar o site

Extraia o pacote na raiz do projeto `autolog-erp`, permitindo substituir os arquivos existentes.

## 2. Criar as consultas seguras no Supabase

No Supabase, abra **SQL Editor**, copie somente o conteúdo do arquivo
`supabase/equipe_trofeus.sql` e execute com **Run**.

O SQL não altera avaliações nem lançamentos existentes. Ele cria consultas públicas seguras para usuários autenticados, sem expor observações, feedbacks ou dados de login.

## 3. Publicar

```bash
git add .
git commit -m "feat: adiciona equipe e sala de trofeus"
git push origin main
```

## Regras automáticas iniciais

- Primeiro passo: pelo menos um dia com 120 SKUs.
- Meta alcançada: cinco dias com 120 SKUs ou mais.
- Ritmo forte: média de 150 SKUs/dia em uma semana com pelo menos três lançamentos.
- Alta produtividade: dez dias com 120 SKUs ou mais.
- Desempenho excelente: avaliação igual ou superior a 90.
- Consistência: quatro avaliações consecutivas com nota igual ou superior a 80.
- Pódio do mês: uma das três maiores somas mensais de SKUs.
