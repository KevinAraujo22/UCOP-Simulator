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

- **Escolha:** site e servidor na Vercel, banco no Neon, os dois gratuitos e em São Paulo. Passo a passo: `publicar-site.md`.
- **Personagens:** com login, as fichas ficam na conta. Sem login, ficam no navegador (`localStorage`).
- **Jogar:** o servidor está pronto para a Vercel. Falta publicar.

## Falta antes de divulgar o endereço

1. **Segurança:** limite de tentativas e código de cadastro (feitos); falta backup.
2. **Contas:** recuperação de senha por e-mail e opção de excluir a conta.
3. **LGPD e licença da comunidade:** política de privacidade, não vender nem compartilhar dados, selo visível, sem
   textos dos livros.

## Depois

- **Mesa no visual do site:** hoje o tabuleiro é o mesmo do `.exe`, só com as cores novas.
- App de celular apontando para o site por padrão.
- Domínio próprio, se quiser algo além do `.vercel.app`.
