# Publicar o site (Vercel + Neon)

O código fica no GitHub, a Vercel roda o site e o servidor, e o Neon guarda contas, fichas, mesas e imagens.
Os dois têm plano gratuito.

## 1. Banco no Neon

1. Crie uma conta em https://neon.com e um projeto na região **AWS São Paulo**.
2. Em **Connect**, copie o endereço que começa com `postgresql://`. Ele contém a senha do banco: não coloque no
   GitHub nem mande para ninguém.

As tabelas são criadas sozinhas no primeiro acesso.

## 2. Código no GitHub

Faça o commit e o push da branch `main`.

## 3. Site na Vercel

1. Crie uma conta em https://vercel.com entrando com o GitHub.
2. **Add New → Project** e importe o repositório. Não mude pasta nem comandos: o `vercel.json` já define tudo.
3. Antes de publicar, abra **Environment Variables** e crie:

| Nome | Valor |
| --- | --- |
| `DATABASE_URL` | o endereço copiado do Neon |
| `JWT_SECRET` | um texto aleatório com 32 caracteres ou mais (comando abaixo) |
| `SIGNUP_CODE` | o código que seus amigos vão digitar para criar conta (8 caracteres ou mais, difícil de adivinhar) |

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

4. Clique em **Deploy**. O endereço final termina em `.vercel.app`.

Depois disso, cada push na `main` publica a versão nova. Trocar o `JWT_SECRET` desconecta todo mundo.

Sem o `SIGNUP_CODE`, o site funciona, mas ninguém consegue criar conta. Para trocar o código ou fechar o cadastro
depois que todos entraram, mude ou apague a variável e publique de novo (**Deployments → Redeploy**). Quem já tem
conta continua entrando.

## Conferir

1. `https://SEU-ENDERECO.vercel.app/api/health` mostra `{"ok":true}`.
2. Crie uma conta, uma mesa e uma cena com imagem.
3. Entre com outra conta em outro aparelho e role um dado: o resultado aparece nos dois.

Se der erro 500, veja **Logs** no projeto da Vercel: variável faltando aparece escrita lá.

## O que saber

- **Dados do PC não vão junto.** O site começa vazio. Para levar fichas, use "Baixar cópia" e "Importar arquivo" na
  aba Personagens.
- **Limite de tentativas.** Dez senhas erradas seguidas bloqueiam aquele e-mail naquela rede por até 15 minutos. Também
  há limite por rede e por conta, e 20 tentativas de cadastro por hora.
- **Esqueci a senha ainda não existe.** Guardem a senha no navegador.
- **Conexão renovada a cada 5 minutos.** É um limite da Vercel; a mesa reconecta sozinha.
- **Primeiro acesso mais lento.** Sem uso, o banco dorme e leva um instante para acordar.
- **Imagens:** até 4 MB por arquivo (as grandes são reduzidas no envio; GIF não), 150 MB por mesa e 700 MB no total.
- **Cota gratuita por mês:** perto de 180 h de mesa aberta na Vercel (360 GB-h com 2 GB de memória) e 400 h no Neon.
  Feche a aba da mesa quando terminar.
- O plano gratuito da Vercel é só para uso pessoal, sem fins comerciais.
