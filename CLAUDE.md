# dion82.com

Site estático publicado em https://dion82.com.

## Publicação
- Cada `git push` na branch `main` vai para o ar em até ~1 minuto.
- Servidor: VPS Hostinger `root@187.127.3.110` (srv1776087), chave local `~/.ssh/magrina_vps`.
- Na VPS: o timer systemd `dion82-deploy.timer` roda `/usr/local/bin/dion82-deploy` a cada minuto, que puxa o GitHub (deploy key `/root/.ssh/dion82_deploy`) para `/opt/dion82-repo` e copia para `/var/www/dion82`.
- Os arquivos são servidos pelo container `nginx:alpine` em `/docker/dion82` (docker compose), com HTTPS pelo Traefik já existente na VPS (`certresolver=letsencrypt`).
- Forçar publicação: `ssh -i ~/.ssh/magrina_vps root@187.127.3.110 dion82-deploy --force`.
- Não há build: os arquivos do repositório são servidos como estão.
- A VPS também roda outros projetos (luvialab, magrina, n8n, traefik): não mexer neles.

## Estrutura
- `index.html` — roteiro PÚBLICO da Eurotrip (página principal).
- `eurotrip2027/index.html` — só redireciona para `/` (link antigo).

## Regras
- O site é público. Nunca publicar códigos de reserva, vouchers, números de pedido, valores pagos, CPF ou documentos.
- A versão completa do roteiro fica fora deste repositório, em `../eurotrip2027/roteiro.html`. Para atualizar o site, copiar de lá removendo esses dados e conferir com grep antes do commit.
- Não commitar PDFs nem imagens de reservas (bloqueados no `.gitignore`).


## Atualização (07/12/2026)
Por decisão do usuário, o site público agora é a versão COMPLETA (com códigos) e os PDFs de bilhetes/vouchers ficam em `docs/`. Para atualizar: copiar `../eurotrip2027/roteiro.html` para `index.html` (manter a meta robots noindex) e os PDFs de `../eurotrip2027/docs/`.

## Lista "O que fazer" (aba #oque)
API `/api/todo` (GET/POST, PUT/DELETE `/api/todo/<id>`) em `api/server.mjs`, aberta a qualquer um (limite 300 alterações/h por IP). Dados em `/docker/dion82/data/todo.json` na VPS (volume `/data` do container chat). A lista também entra no contexto do Chat.
