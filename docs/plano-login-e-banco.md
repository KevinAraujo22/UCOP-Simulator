# Plano: login com Google e banco de dados

Complementa `plano-site-online.md`. **Feito:** personagens na conta (etapa 1). O resto ainda é proposta.

## O que já existe

- Banco (`apps/server/src/db.ts`): Postgres no site, SQLite no PC, com as mesmas tabelas (`schema.ts`): usuários, mesas, fichas de mesa, cenas, tokens e rolagens.
- Login por e-mail e senha (senha guardada com bcrypt) e sessão por token de 7 dias.
- Personagens da conta na tabela `characters`. Sem login, continuam só no navegador (`localStorage`).

Falta publicar (`publicar-site.md`) e, depois, o vínculo com o Google.

## Qual banco

| Opção | Quando faz sentido |
| --- | --- |
| Postgres no Neon (escolhido para o site) | gratuito até 1 GB; combina com a Vercel, que não guarda arquivos |
| SQLite em disco | no PC e no `.exe`: não precisa de internet nem de conta |

## O que muda no banco

- `users`: `password_hash` passa a ser opcional (conta só Google não tem senha).
- Nova `identities (provider, subject, user_id)`: liga a conta Google (`sub`) ao usuário.
- `characters` (feito): personagens da conta, fora de mesas. `rev` aumenta a cada gravação e detecta edições simultâneas.

## Login com Google

1. Criar um projeto no Google Cloud, configurar a tela de consentimento e um "ID do cliente OAuth" para web,
   com os endereços autorizados (localhost em desenvolvimento e o domínio do site).
2. No site, o botão "Continuar com Google" (Google Identity Services) devolve um token de identidade.
3. `POST /api/auth/google`: o servidor confere o token com a biblioteca oficial (`google-auth-library`),
   valida o público e o e-mail verificado, acha ou cria o usuário e abre a sessão como hoje.
4. E-mail que já tem conta com senha: pedir a senha uma vez antes de vincular, para ninguém tomar a conta.

O ID do cliente é público; segredos ficam só em variáveis de ambiente, nunca no repositório.

**Limites:** o Google exige domínio autorizado, então não funciona no `.exe` aberto pelo IP ou por túnel
temporário (lá continua e-mail e senha). No APK exige um plugin nativo e um ID de cliente Android.

## Outros itens da tela de referência

- **Recuperar senha:** precisa de um serviço de envio de e-mail.
- **Manter conectado:** sessão mais longa quando marcado.
- **Passkey:** fica para depois; é mais trabalhoso e pouco urgente.

## Personagens na conta

Feito:

1. API `/api/characters` (listar, criar, atualizar, excluir), sempre restrita ao dono, até 60 por conta.
2. Sem login, o site salva no navegador; ao entrar, oferece enviar os personagens locais.
3. A importação para a mesa lista os personagens da conta, em qualquer aparelho.
4. Sem rede, as mudanças ficam na página e são reenviadas. Edições em aparelhos diferentes se juntam por
   parte da ficha; na mesma parte, vale a que chegou primeiro e a pessoa é avisada.
5. "Baixar cópia" e "Importar arquivo" levam fichas de um endereço para outro (ex.: do localhost para o site).

## LGPD

Guardar só nome, e-mail e o identificador do Google; política de privacidade; botão para excluir a conta e os dados.

## Ordem

1. Personagens na conta (feito).
2. Publicar na Vercel com o Neon; depois, backup. Limite de tentativas e código de cadastro: feitos.
3. Login com Google.
4. Recuperação de senha.

## Para decidir

- O domínio (o Google precisa dele); a Vercel dá um endereço `.vercel.app`.
- Só o seu grupo ou aberto ao público.
