# Plano: login com Google e banco de dados

Proposta, ainda não aplicada. Complementa `plano-site-online.md`.

## O que já existe

- Banco SQLite (`apps/server/src/db.ts`) com usuários, mesas, fichas de mesa, cenas, tokens e rolagens.
- Login por e-mail e senha (senha guardada com bcrypt) e sessão por token de 7 dias.
- **Falta:** os personagens da aba Personagens ficam só no navegador (`localStorage`), não no banco.

Ou seja, não é preciso criar um banco do zero: é preciso colocá-lo num servidor online e guardar nele os
personagens e o vínculo com o Google.

## Qual banco

| Opção | Quando faz sentido |
| --- | --- |
| SQLite em disco persistente (recomendado para começar) | um servidor só, grupo pequeno; nada muda no código |
| Postgres gerenciado | muita gente, mais de um servidor, backup automático pelo provedor |

## O que muda no banco

- `users`: `password_hash` passa a ser opcional (conta só Google não tem senha).
- Nova `identities (provider, subject, user_id)`: liga a conta Google (`sub`) ao usuário.
- Nova `characters (id, user_id, system, name, data, updated_at)`: personagens da conta, fora de mesas.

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

1. API `/api/characters` (listar, criar, atualizar, excluir), sempre restrita ao dono.
2. Sem login, o site continua salvando no navegador; ao entrar, oferece enviar os personagens locais.
3. A importação para a mesa passa a listar os personagens da conta, em qualquer aparelho.

## LGPD

Guardar só nome, e-mail e o identificador do Google; política de privacidade; botão para excluir a conta e os dados.

## Ordem

1. Publicar o servidor com SQLite em disco, HTTPS, limite de tentativas e backup.
2. Personagens na conta.
3. Login com Google.
4. Recuperação de senha.

## Para decidir

- Onde hospedar e o domínio (o Google precisa deles).
- Só o seu grupo ou aberto ao público.
