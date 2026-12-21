This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Importar cupons e notas fiscais pelo WhatsApp

A integração cadastra uma despesa em reais (só para contas com moeda BRL) a partir de uma foto em JPG, PNG ou WEBP de até 10 MB. Envie uma foto por mensagem. A leitura usa o mesmo serviço OpenAI do app. A imagem original permanece sujeita à retenção do Twilio e não é anexada à despesa. O lançamento fica em **Sem categoria**, sem conta bancária associada, com os itens, o estabelecimento e o CNPJ quando identificados. Revise o lançamento no histórico.

1. Configure as variáveis `TWILIO_*` de [.env.example](.env.example) e a chave `OPENAI_API_KEY` no servidor. `TWILIO_WHATSAPP_RECEIPT_USERS` é opcional: use só para vínculos fixos de administrador (remetente → `User.id`).
2. Rode as migrations (`prisma migrate deploy`) para criar as colunas de vínculo do WhatsApp no usuário.
3. Conecte o deploy ao Inngest e sincronize o endpoint HTTPS `/api/inngest`. Configure `INNGEST_EVENT_KEY` e `INNGEST_SIGNING_KEY` no deploy.
4. No Twilio (projeto **budget-tracker**), em Messaging > Try it out > Send a WhatsApp message > Sandbox settings, ou no remetente WhatsApp aprovado, configure **When a message comes in** com a URL do webhook e método POST. Ela deve coincidir exatamente com `TWILIO_WHATSAPP_WEBHOOK_URL`. No Sandbox, `TWILIO_WHATSAPP_FROM` é `whatsapp:+14155238886` e cada celular precisa antes enviar a mensagem `join <palavra>` mostrada no console.
5. Cada usuário vincula o próprio número em **Gerenciar > WhatsApp**: o app gera um código válido por 15 minutos e o usuário envia `VINCULAR <código>` do celular para o número do Twilio. Isso comprova que ele controla o número. O vínculo pode ser desfeito no mesmo lugar. Um remetente listado em `TWILIO_WHATSAPP_RECEIPT_USERS` prevalece sobre o vínculo pelo app e aparece no card como vinculado pelo administrador; para revogá-lo, remova-o da variável.
6. Envie uma foto de teste, aguarde a confirmação pelo WhatsApp e confira a despesa no histórico. A mesma entrega do Twilio é deduplicada pelo identificador da mensagem. Para investigar falhas, consulte os logs do Twilio e a execução `register-whatsapp-receipt` no Inngest.

Consulte a [configuração de mensagens recebidas do WhatsApp no Twilio](https://help.twilio.com/articles/55716185417627).

## Tetos de gasto e notificações

Em **Gerenciar > Tetos de gasto**, defina quanto quer gastar no máximo por mês em uma categoria de despesa (por exemplo, R$ 1.300 em gasolina) e em qual percentual quer ser avisado (80% por padrão). Os avisos são automáticos:

- **Teto ativado**: ao criar, reativar ou mudar o valor de um teto.
- **Perto do teto**: quando os gastos do mês chegam ao percentual escolhido.
- **Teto atingido**: quando os gastos do mês chegam a 100%.

O mês é o mês civil, como no resto do app. Os gastos contam venham de onde vierem: lançamento no app, WhatsApp, importação de fatura ou integração. Cada aviso tem uma chave única por teto, valor e mês, então nunca é criado duas vezes, mesmo com vários aparelhos ou lançamentos simultâneos. Apagar um aviso não faz ele voltar.

Todos os avisos aparecem na aba **Notificações** (sino na barra), onde dá para marcar como lido e apagar. Na mesma aba o usuário escolhe os canais extras:

- **Web push**: o app pede a permissão por um botão (o navegador exige um clique). Funciona no computador e no Android, e no iPhone/iPad (iOS 16.4+) com o app adicionado à Tela de Início. Cada aparelho mostra cada aviso uma única vez.
- **E-mail**: para o e-mail da conta, pelo mesmo SMTP do app.
- **SMS** e **WhatsApp**: para o número vinculado em Gerenciar > WhatsApp (o único número que o usuário comprovou controlar).

Configuração:

1. Rode as migrations (`prisma migrate deploy`).
2. Gere as chaves do web push com `npx web-push generate-vapid-keys` e preencha `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT`. O site precisa estar em HTTPS.
3. Para SMS, preencha `TWILIO_SMS_FROM` com um número do Twilio habilitado para SMS.
4. O WhatsApp só aceita mensagem livre até 24h depois da última mensagem do usuário. Para avisar fora dessa janela, crie e aprove um modelo com as variáveis `{{1}}` (título) e `{{2}}` (texto) e coloque o SID em `TWILIO_CONTENT_SID_BUDGET_ALERT`.
5. A entrega roda no Inngest (`deliver-notification`), um passo por canal, sem reenviar o que já foi entregue. Sem Inngest, a entrega acontece na hora.

Canais sem configuração aparecem como "ainda não configurado neste servidor" e ficam desligados.
