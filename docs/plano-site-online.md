# Plano do site online

Objetivo: jogar pelo site sem depender do computador de ninguém. O site tem duas frentes separadas:
**criação de ficha** (aba Personagens) e **mesa/tabuleiro** (aba Jogar).

## Os três projetos

| Projeto | Pasta | Para quê |
| --- | --- | --- |
| Programa do mestre (.exe) | `apps/exe` + `apps/server` | mesa rodando no PC do mestre, jogadores entram pelo link |
| App de celular (APK) | `apps/mobile` | entrar na mesa do mestre ou jogar offline (Ordem 1) |
| Site | `apps/web` | fichas no navegador e mesas num servidor online |

Base comum: `packages/shared` (regras e catálogo), `packages/client` (conexão e offline) e `packages/ui` (fichas, mesa, rolagens).

## Como está hoje

- **Personagens:** funciona sem servidor. As fichas ficam salvas no navegador (`localStorage`).
- **Jogar:** pronto para usar, mas precisa de um servidor. Em desenvolvimento usa o servidor local.
- Para apontar o site para um servidor publicado: variável `VITE_UCOP_SERVER` no build.

## O que o servidor online precisa

O `apps/server` atual é Node + Socket.IO + SQLite, com imagens em disco. Para ir ao ar:

1. **Hospedagem com processo sempre ligado** (o tempo real usa WebSocket): um servidor virtual ou uma plataforma que
   rode contêiner Node. Hospedagem só de páginas estáticas não serve para o servidor, mas serve para o site.
2. **Disco persistente** para o banco e as imagens. SQLite em disco atende grupos pequenos; se crescer, passar para
   Postgres e guardar imagens num serviço de arquivos.
3. **Segurança:** `JWT_SECRET` definido, HTTPS, liberar apenas o domínio do site (CORS), limite de tentativas de login
   e de criação de conta, limite de tamanho e de quantidade de uploads por conta, backup automático.
4. **Contas:** recuperação de senha por e-mail (hoje não existe) e opção de excluir a conta.
5. **LGPD e licença da comunidade:** política de privacidade, não vender nem compartilhar dados, selo visível, sem
   textos dos livros.

## Fases

1. **Publicar o site estático** só com Personagens (não precisa de servidor).
2. **Servidor online:** preparar contêiner, variáveis de ambiente, CORS e limites; publicar e apontar o site.
3. **Fichas na conta:** salvar os personagens no servidor, para abrir em qualquer aparelho, e levar um personagem para
   dentro de uma mesa. Hoje as fichas da aba Personagens não vão para a mesa.
4. **Mesa no visual do site:** hoje o tabuleiro é o mesmo do `.exe`, só com as cores novas.

## Decisões em aberto

- Onde hospedar e quanto gastar por mês.
- Domínio (ex.: um subdomínio de um domínio que já existe).
- Quantas pessoas devem usar: só o seu grupo ou aberto ao público (muda segurança, backup e a licença).
