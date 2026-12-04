# dion82.com

Site estático publicado em https://dion82.com.

## Publicação
- Cada `git push` na branch `main` é publicado automaticamente pelo Hostinger (hPanel → Avançado → Git, auto-deploy via webhook) na pasta `public_html`.
- Não há build: os arquivos do repositório são servidos como estão.

## Estrutura
- `index.html` — página inicial.
- `eurotrip2027/index.html` — versão PÚBLICA do roteiro da viagem.

## Regras
- O site é público. Nunca publicar códigos de reserva, vouchers, números de pedido, valores pagos, CPF ou documentos.
- A versão completa do roteiro fica fora deste repositório, em `../eurotrip2027/roteiro.html`. Para atualizar o site, copiar de lá removendo esses dados e conferir com grep antes do commit.
- Não commitar PDFs nem imagens de reservas (bloqueados no `.gitignore`).
