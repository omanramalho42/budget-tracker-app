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

A integração cadastra uma despesa em reais a partir de uma foto em JPG, PNG ou WEBP de até 10 MB. Envie uma foto por mensagem. A leitura usa o mesmo serviço OpenAI do app. A imagem original permanece sujeita à retenção do Twilio e não é anexada à despesa. O lançamento fica em **Sem categoria**, sem conta bancária associada, com os itens, o estabelecimento e o CNPJ quando identificados. Revise o lançamento no histórico.

1. Configure as variáveis `TWILIO_*` de [.env.example](.env.example) e a chave `OPENAI_API_KEY` no servidor. Em `TWILIO_WHATSAPP_RECEIPT_USERS`, associe cada remetente autorizado ao `User.id` interno da conta. Use números verificados pelo administrador e remova o vínculo se o titular perder o acesso ao número.
2. Conecte o deploy ao Inngest e sincronize o endpoint HTTPS `/api/inngest`. Configure `INNGEST_EVENT_KEY` e `INNGEST_SIGNING_KEY` no deploy.
3. No remetente WhatsApp do Twilio ou no Sandbox, configure a URL de mensagens recebidas com método POST. Ela deve coincidir exatamente com `TWILIO_WHATSAPP_WEBHOOK_URL`.
4. Envie uma foto de teste a partir de um número autorizado, aguarde a confirmação pelo WhatsApp e confira a despesa no histórico. A mesma entrega do Twilio é deduplicada pelo identificador da mensagem. Para investigar falhas, consulte os logs do Twilio e a execução `register-whatsapp-receipt` no Inngest.

Consulte a [configuração de mensagens recebidas do WhatsApp no Twilio](https://help.twilio.com/articles/55716185417627).
