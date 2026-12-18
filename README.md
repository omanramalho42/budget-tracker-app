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

### Preparar uma conta Twilio dedicada

Cadastre um remetente do WhatsApp para o Budget Tracker na própria conta Twilio e conclua as verificações exigidas pela Twilio e pela Meta. Antes de ativar a integração, confirme que o remetente aparece como **Online**. [Cadastro de remetente WhatsApp](https://www.twilio.com/docs/whatsapp/self-sign-up)

Configure as seguintes variáveis no escopo do ambiente que receberá o teste. Use [.env.example](.env.example) como referência e cadastre os valores no painel do deploy.

| Variável | Valor |
| --- | --- |
| `TWILIO_ACCOUNT_SID` | SID da conta Twilio dedicada ao Budget Tracker. |
| `TWILIO_AUTH_TOKEN` | Auth Token dessa mesma conta, armazenado como segredo. |
| `TWILIO_WHATSAPP_FROM` | Número do remetente aprovado, no formato `whatsapp:+15551234567`. |
| `TWILIO_WHATSAPP_WEBHOOK_URL` | URL HTTPS pública do Budget Tracker terminada em `/api/twilio/whatsapp`. Use a mesma URL no painel da Twilio, incluindo parâmetros de consulta quando houver. |
| `TWILIO_WHATSAPP_RECEIPT_USERS` | Objeto JSON que associa cada telefone autorizado, no formato `whatsapp:+5585999999999`, ao `User.id` interno da conta no banco daquele ambiente. Cadastre apenas números verificados e mantenha a lista como segredo. |
| `INNGEST_EVENT_KEY` e `INNGEST_SIGNING_KEY` | Chaves do ambiente Inngest correspondente ao deploy. |
| `OPENAI_API_KEY` | Chave usada pelo app para ler as fotos. |

### Ativar e validar

1. Para testar antes do merge, use o preview da branch `codex/whatsapp-twilio-receipts`. Se o preview ainda tiver valores do Sandbox, substitua o SID, o número e o vínculo do usuário pelos valores do ambiente que você vai testar.
2. Faça um novo deploy após configurar as variáveis e sincronize `/api/inngest` no ambiente correspondente. Confirme que a função `register-whatsapp-receipt` aparece no painel do Inngest. [Configuração do Inngest na Vercel](https://www.inngest.com/docs/durable-execution/deploying-functions/platforms/vercel)
3. Na conta Twilio dedicada, configure a entrada de mensagens como **POST** no remetente aprovado ou no Messaging Service que recebe as mensagens dele. Use o valor exato de `TWILIO_WHATSAPP_WEBHOOK_URL`. O endpoint precisa estar acessível à Twilio e deve rejeitar um POST sem assinatura com HTTP `403`. [Configuração de mensagens recebidas no Twilio](https://help.twilio.com/articles/55716185417627)
4. Envie uma foto de teste com data e total legíveis a partir do telefone autorizado. Confirme na conversa que a resposta chegou pelo número dedicado e no histórico que uma única despesa foi registrada com a data e o valor esperados. Se reprocessar a mesma entrega, confirme que não houve um segundo lançamento. Em caso de falha, confira o identificador da mensagem nos logs da Twilio e procure a execução da função no Inngest.
5. Após a validação e o merge, aplique as variáveis no ambiente de produção, sincronize o Inngest desse ambiente e direcione o webhook do remetente dedicado para o domínio de produção. Repita o teste com uma foto. Para suspender a importação, remova o destino de entrada do remetente dedicado na Twilio.

A confirmação é uma resposta à foto enviada pelo usuário. Dentro da janela de atendimento de 24 horas, ela pode ser enviada como texto livre. [Regras de sessão do WhatsApp](https://www.twilio.com/docs/content/session-definitions)
