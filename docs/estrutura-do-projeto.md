# Estrutura do projeto

```
apps/
  web/        site: abas Jogar e Personagens
  mobile/     APK (Capacitor): conectar na mesa ou jogar offline
  exe/        programa do mestre: tela da mesa e o script que gera o .exe
  server/     API, tempo real e o launcher; usado pelo exe e pelo site
api/          entrada da Vercel: só aponta para o servidor compilado
packages/
  shared/     regras puras e catálogo, sem React nem navegador
    rules/    dados, fichas, grade, sistemas
    catalog/  op1/ (classes, origens, itens, rituais, Sobrevivendo ao Horror, arquivos secretos)
    protocol/ tipos, eventos e validações entre cliente e servidor
  client/     sem tela: api, socket, login, contexto de jogo, motor offline e personagens da conta
  ui/         só React, por assunto
    sheet/    op1/, op2/, creature/ e o que é comum às fichas
    table/    tabuleiro e painéis; gm/ tem o painel do mestre
    dice/     rolagens e dados 3D
    common/   selo, botão de copiar, tratamento de erro
    pages/    telas completas reaproveitadas pelos apps
    theme/    base.css e a ordem dos estilos (table.css)
```

## Regras de dependência

- `apps` usam `packages`; um app nunca importa outro.
- `ui` usa `client` e `shared`; `client` usa só `shared`; `shared` não usa ninguém.
- `server` usa só `shared`.
- O CSS fica junto do assunto; `theme/table.css` mantém a ordem da cascata.

## Comandos

`npm run typecheck`, `npm test` (regras e personagens da conta), `npm run dev`, `npm run dev:site`, `npm run dev:mobile`,
`npm run build:exe`, `npm run build:apk`, `npm run build:site`, `npm run build:vercel` (o que a Vercel executa).

## Servidor: PC e site

O mesmo código roda nos dois. A diferença é a variável `DATABASE_URL`:

| | PC e `.exe` | Site (Vercel) |
| --- | --- | --- |
| Entrada | `index.ts` | `vercel.ts` |
| Banco | SQLite (`db-sqlite.ts`) | Postgres (`db-postgres.ts`) |
| Imagens (`storage.ts`) | pasta `uploads` | tabela `files` |
| Aviso entre servidores (`bus.ts`) | desligado | LISTEN/NOTIFY do Postgres |

## Pendências

- O launcher do `.exe` continua em `apps/server`, porque o servidor o chama ao iniciar.
- `Op1Creation.tsx` (~520 linhas) ainda pode ser dividido por etapa.
- Testes só das regras e dos personagens da conta; telas e servidor não têm.
