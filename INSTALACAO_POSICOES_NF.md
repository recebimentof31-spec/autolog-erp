# Instalação da nova área Posição das NFs

## 1. Atualizar o site

Extraia o pacote na raiz do projeto `autolog-erp`, permitindo a substituição dos arquivos existentes.

## 2. Criar a tabela independente

No Supabase, abra **SQL Editor**, copie todo o conteúdo de
`supabase/posicoes_nf_matriz.sql` e execute com **Run**.

Essa tabela é independente de Agendamentos e Valores recebidos.

## 3. Publicar

```bash
git add .
git commit -m "feat: separa controle de posicao das notas fiscais"
git push origin main
```

## 4. Testar

1. Entre com o acesso da Helena.
2. Abra **Recebimento > Posição das NFs**.
3. Clique em **Importar planilha** e selecione o arquivo enviado pela matriz.
4. Atualize uma das notas e salve.
5. Teste os filtros, a exportação da planilha e a impressão em PDF.

A importação reconhece na primeira aba as colunas `Nota NFº`, `Fornecedor`,
`Vencimento` e `Obs`. Também aceita `Transportadora` quando essa coluna existir.
