# Estrutura do projeto

```
apps/
  web/        site: abas Jogar e Personagens
  mobile/     APK (Capacitor): conectar na mesa ou jogar offline
  exe/        programa do mestre: tela da mesa e o script que gera o .exe
  server/     API, tempo real e o launcher; usado pelo exe e, depois, publicado online
packages/
  shared/     regras puras e catálogo, sem React nem navegador
    rules/    dados, fichas, grade, sistemas
    catalog/  op1/ (classes, origens, itens, rituais, Sobrevivendo ao Horror, arquivos secretos)
    protocol/ tipos, eventos e validações entre cliente e servidor
  client/     sem tela: api, socket, login, contexto de jogo, motor offline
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

`npm run typecheck`, `npm test` (regras), `npm run dev`, `npm run dev:site`, `npm run dev:mobile`,
`npm run build:exe`, `npm run build:apk`, `npm run build:site`.

## Pendências

- O launcher do `.exe` continua em `apps/server`, porque o servidor o chama ao iniciar.
- `Op1Creation.tsx` (~520 linhas) ainda pode ser dividido por etapa.
- Testes só das regras; telas, servidor e offline não têm.
