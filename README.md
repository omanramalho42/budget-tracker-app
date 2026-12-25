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

A integração cadastra uma despesa em reais (só para contas com moeda BRL) a partir de uma foto em JPG, PNG ou WEBP de até 10 MB. Envie uma foto por mensagem. A leitura usa a OpenAI com o modelo `gpt-6-luna`, então a chave precisa ter acesso a ele. Compras parceladas viram um lançamento por mês. A imagem original permanece sujeita à retenção do Twilio e não é anexada à despesa. O lançamento registra os itens, o estabelecimento e o CNPJ quando identificados. Revise o lançamento no histórico.

Também dá para pedir por áudio, com uma mensagem de voz de até 2 MB (mais de 5 minutos), como “ei Budge, almocei hoje e gastei 25 reais”. A função `transcribe-whatsapp-audio` transcreve com o modelo `gpt-transcribe`, cobrado por minuto, e entrega o texto pelo evento `app/whatsapp.request.received`. Nada é gravado sem a confirmação pelos botões. O áudio original permanece sujeito à retenção do Twilio, e a transcrição, à do Inngest.

1. Configure as variáveis `TWILIO_*` de [.env.example](.env.example) e a chave `OPENAI_API_KEY` no servidor. `TWILIO_WHATSAPP_RECEIPT_USERS` é opcional: use só para vínculos fixos de administrador (remetente → `User.id`).
2. Rode as migrations (`prisma migrate deploy`) para criar as colunas de vínculo do WhatsApp no usuário.
3. Conecte o deploy ao Inngest e sincronize o endpoint HTTPS `/api/inngest`. Configure `INNGEST_EVENT_KEY` e `INNGEST_SIGNING_KEY` no deploy.
4. No Twilio (projeto **budget-tracker**), em Messaging > Try it out > Send a WhatsApp message > Sandbox settings, ou no remetente WhatsApp aprovado, configure **When a message comes in** com a URL do webhook e método POST. Ela deve coincidir exatamente com `TWILIO_WHATSAPP_WEBHOOK_URL`. No Sandbox, `TWILIO_WHATSAPP_FROM` é `whatsapp:+14155238886` e cada celular precisa antes enviar a mensagem `join <palavra>` mostrada no console.
5. Cada usuário vincula o próprio número em **Gerenciar > WhatsApp**: o app gera um código válido por 15 minutos e o usuário envia `VINCULAR <código>` do celular para o número do Twilio. Isso comprova que ele controla o número. O vínculo pode ser desfeito no mesmo lugar. Um remetente listado em `TWILIO_WHATSAPP_RECEIPT_USERS` prevalece sobre o vínculo pelo app e aparece no card como vinculado pelo administrador; para revogá-lo, remova-o da variável.
6. Envie uma foto de teste, aguarde a confirmação pelo WhatsApp e confira a despesa no histórico. A mesma entrega do Twilio é deduplicada pelo identificador da mensagem. Para investigar falhas, consulte os logs do Twilio e a execução `register-whatsapp-receipt` no Inngest. Quando a foto não é lida, a execução termina com o motivo em `unreadable` (`image`, `document`, `amount` ou `date`).

Também dá para criar o lançamento por texto, sem foto: “almocei hoje e gastei 25 reais” ou “recebi 500 de salário ontem”. O pedido passa pelos mesmos botões e pela escolha da conta antes de ser gravado. Sem o valor, o assistente pergunta e espera a resposta por 15 minutos. Enquanto o lançamento não é confirmado, uma nova mensagem pode corrigi-lo (“na verdade foram 30 reais”). Cada mensagem cria um lançamento. A execução no Inngest é `register-whatsapp-request`, que recebe o evento `app/whatsapp.request.received`.

Perguntas do dia a dia também são respondidas, por texto ou áudio: “quanto gastei ontem?”, “onde gastei mais este mês?”, “quanto gastei no uber na semana passada?”, “quais foram meus últimos gastos?” ou “qual o saldo do Bradesco?”. A IA só interpreta a pergunta. Os valores vêm do banco, sempre da conta vinculada ao remetente, e nada é gravado. Sem período dito, os totais são do mês atual até hoje. Perguntar não descarta um lançamento que aguarda confirmação.

A primeira resposta a qualquer número, vinculado ou não, é a pergunta sobre o idioma. Ela usa uma lista do WhatsApp com 10 opções, o máximo permitido, que o app cria sozinho na conta Twilio (`budget_tracker_choose_language_v1`) e que não precisa de aprovação da Meta, porque só responde a uma mensagem da pessoa. Se a primeira mensagem já trouxer um gasto ou uma pergunta, ele também é atendido. As respostas, os botões e a transcrição de áudio seguem a escolha, e “idioma” ou “language” mostra a lista de novo. A escolha fica em `User.messageLanguage`, a mesma dos avisos, e em `WhatsAppContact` para números ainda sem conta. Quem digitar outro idioma aceito nos avisos, como “Deutsch”, recebe os avisos nele e a conversa em inglês. Os textos ficam em `src/lib/whatsapp-assistant/texts`. As variáveis `TWILIO_CONTENT_SID_CONFIRM_*` e `TWILIO_CONTENT_SID_SAVE_COMPANY` valem só para os botões em português.

Consulte a [configuração de mensagens recebidas do WhatsApp no Twilio](https://help.twilio.com/articles/55716185417627).

## Notificações de orçamento e PWA

1. O build de produção na Vercel já aplica as migrações do Prisma. Nos outros ambientes, rode `pnpm exec prisma migrate deploy` no banco.
2. Gere um par estável com `pnpm exec web-push generate-vapid-keys --json`. Configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` no servidor. Use como assunto um endereço de contato no formato `mailto:` ou uma URL HTTPS pública.
3. Sincronize `/api/inngest` no Inngest com `INNGEST_EVENT_KEY` e `INNGEST_SIGNING_KEY`. As funções `scan-budget-notifications` e `deliver-budget-push` rodam a cada cinco minutos. No ambiente de desenvolvimento, o servidor local do Inngest pode sincronizar `http://localhost:3000/api/inngest` com `INNGEST_DEV=1` no app.
4. Abra **Configurações → Notificações push** no navegador ou PWA e ative naquele dispositivo. Use HTTPS fora do localhost. Em iPhone e iPad compatíveis, adicione o app à Tela de Início e abra por esse ícone para conceder a permissão.

O painel mostra o alerta atual do assistente. Ao salvar uma despesa manual, o app registra imediatamente um aviso de aproximação ou de limite atingido, cada um no máximo uma vez por assistente e mês. O Inngest recebe um evento para entregar o aviso e verifica pendências a cada cinco minutos. Em desenvolvimento, sem Inngest configurado, o lançamento manual tenta enviar diretamente pelos canais habilitados.

Em **Configurações**, cada pessoa pode ativar e-mail e SMS separadamente. O e-mail usa as variáveis SMTP existentes e o endereço principal verificado. O SMS exige `TWILIO_SMS_FROM` ou `TWILIO_MESSAGING_SERVICE_SID` e um telefone verificado no Clerk ou vinculado em **Gerenciar → WhatsApp**. Os avisos externos são genéricos, com os valores só no app autenticado. As exceções são o resumo diário, que leva a quantidade e o total de despesas por e-mail, SMS e WhatsApp, e os lembretes de contas, que levam nome, valor e data por e-mail e SMS. O push nunca leva valores, porque aparece na tela bloqueada.

Cada push tem título, texto, imagem do Monny e tela de destino do seu tipo, definidos em `src/lib/push-notices.ts`. O iPhone mostra só o título e o texto; o ícone e a imagem aparecem no Android e no computador. De hora em hora, das 9h às 21h no fuso da pessoa, a função `notify-habits` do Inngest avisa quem ganhou uma conquista ainda não comemorada no app. A partir das 19h, ela avisa quem tem uma sequência de dois dias ou mais e ainda não registrou nada no dia. Esses avisos vão só por push e podem ser desligados em **Configurações**.

No iPhone, o ícone do app mostra a quantidade de avisos não lidos. No Android, o sistema marca o ícone sozinho enquanto há uma notificação na bandeja, sem número definido pelo app. Tocar em um push marca o aviso como lido.

Pelo WhatsApp, depois dos botões de confirmação do gasto ou da entrada, a conversa oferece as contas em reais cadastradas no app. Para faturas, lista cartões de crédito. A instituição identificada pode aparecer como sugestão. A resposta do usuário determina a conta registrada e a opção `0` salva sem vínculo.

### Empresa e categoria pelo CNPJ

Os dados de empresas ficam em um microsserviço com banco próprio, o [`microservice-budget-tracker`](https://github.com/omanramalho42/microservice-budget-tracker). Os clientes dele ficam em `src/services/microservice`. O Budget o consulta com `MICROSERVICE_API_URL` e `MICROSERVICE_API_KEY`. Sem essas variáveis, ou com o serviço fora do ar, os gastos continuam sendo registrados, só sem as sugestões.

## Lista do ebook

Em **Ebook grátis**, na página pública, a pessoa deixa email e celular, aceita receber as mensagens e baixa o ebook na hora. O contato fica na tabela `Lead`. O Inngest envia o email (`NODEMAILER_*`) e o WhatsApp, com o trailer e os links do ebook e dos planos. Cada contato recebe no máximo um envio por dia, e sai da lista pelo link do email ou respondendo SAIR no WhatsApp.

- A primeira mensagem de WhatsApp exige um template de marketing aprovado pela Meta. Depois de publicar o site, rode `pnpm whatsapp:templates --enviar`, que cria o de cada idioma do app. Até a aprovação, o botão **Receber no WhatsApp** funciona sem template, porque é a pessoa quem escreve primeiro.
- Para trocar o ebook ou o trailer, substitua os arquivos em `public/lista` (até 16 MB, em MP4 com H.264 e AAC). O template guarda uma cópia do vídeo: ao trocar o trailer, suba a versão em [`src/lib/lead-templates.ts`](src/lib/lead-templates.ts) e envie de novo.
- Os links usam `APP_URL` ou, na Vercel, o domínio de produção.

## Painel de admin

`/admin` mostra usuários, consumo de IA, transações criadas e a qualidade das consultas de empresas e preços. Só abre para a conta cujo e-mail principal, verificado no Clerk, é igual a `ADMIN_EMAIL`. Sem essa variável, ninguém tem acesso.

O quadro **Ligações e lembretes amigáveis** conta, por usuário, os convites criados, aceitos e recusados, os lembretes enviados e as ligações do Monny, com o motivo das falhas. Ele não mostra nome, contato nem valor de quem recebe. A entrega e a leitura no WhatsApp chegam da Twilio em `/api/twilio/lembretes/entrega`; por email, só se sabe que a mensagem saiu.

O quadro **Direct automático do Instagram** guarda as palavras-chave e o texto do direct enviado a quem comenta em um post, liga e desliga o envio e mostra o que saiu. O quadro **Reels do Instagram** recebe vários vídeos de uma vez, agenda e mostra o resultado de cada post. Nada sai sem as variáveis `INSTAGRAM_*`. Como conectar está em [docs/instagram.md](docs/instagram.md).

O consumo de IA e as consultas são registrados a partir da migration `add_admin_metrics`. O custo é uma estimativa pelos preços em [`src/lib/ai-pricing.ts`](src/lib/ai-pricing.ts): ao trocar de modelo, atualize a tabela.

Em cupons e notas de gastos com CNPJ legível, o serviço informa o ramo da empresa. Se a IA não achar uma categoria adequada entre as do usuário, o ramo (CNAE) sugere uma existente ou uma nova, que só é criada quando o gasto é confirmado. Depois da confirmação, a conversa oferece cadastrar a empresa no catálogo do usuário, com os botões **Cadastrar empresa** e **Agora não**. O modelo desses botões é criado na conta Twilio no primeiro uso, ou definido em `TWILIO_CONTENT_SID_SAVE_COMPANY`.

O catálogo aparece em **Gerenciar → Empresas**, onde também é possível cadastrar pelo CNPJ e remover. **Comparar preços com IA** usa as compras do mesmo CNPJ e as das outras empresas do catálogo.

### Economizar

Em **Economizar**, quem autoriza compartilha os preços dos próprios cupons com CNPJ (loja, item e seu tipo, preço unitário e data; em serviços, também o detalhe, sem placa de carro) e pode consultar os de todos, sem identificação de quem comprou. Desativar apaga o que foi compartilhado. A tela busca produtos por loja e cidade, mostra quanto o preço mudou, e monta a compra mais barata em uma ou duas lojas, contando o combustível. Também indica um posto.

Cada item é uma **compra recorrente** (mercado, farmácia, posto), um **serviço** (oficina, salão) ou uma **compra avulsa** (abajur, móvel, peça). A IA identifica o tipo ao ler o cupom, e dá para corrigir no formulário ou nos itens do histórico. Sem o tipo, o microsserviço o deduz pelo nome e pelo ramo da loja. Serviços e compras avulsas mostram a faixa de preço e lojas próximas do mesmo ramo, e não entram na lista de compras.

As compras são enviadas ao abrir a tela e, com o Inngest configurado, depois de cada mudança nos gastos. A localização vem do navegador, é arredondada para cerca de 100 m e não é guardada.

O mapa mostra as lojas com preço compartilhado, a posição da pessoa, o trajeto até a loja escolhida e o tempo de carro, sem trânsito. Com uma busca, ficam só as lojas que têm o item, e cada uma mostra quanto custa a lista de compras. O boneco percorre o trajeto até a loja, e a pessoa escolhe o visual do mapa e se os prédios aparecem em 3D. O desenho do mapa vem do [OpenFreeMap](https://openfreemap.org), sem chave, e o trajeto, do microsserviço, que precisa ser publicado antes do Budget. O serviço de rotas recebe e registra a posição aproximada, sem identificar a pessoa.

### Contas a pagar e valores a receber

Em **Assistente**, a pessoa cadastra o que tem a pagar e quem deve a ela. Cada lembrete tem sua hora, das 8h às 21h no fuso de Fortaleza. De hora em hora, a função `notify-reminders` do Inngest junta em um aviso só o que está perto de vencer, vence no dia ou acabou de atrasar. Quando outra pessoa deve, o aviso ao dono sai uma hora antes do lembrete dela. Cada vencimento gera no máximo um aviso de cada tipo. **Paguei** e **Recebi** criam o lançamento e, se a conta se repete, passam para o próximo vencimento. No WhatsApp do Monny, o botão **Já paguei** do lembrete, ou responder PAGUEI, faz o mesmo com a conta que teve aviso. Com mais de uma, ele pergunta qual; “paguei luz 142,50” registra outro valor. O botão depende do template aprovado por `pnpm whatsapp:templates --enviar`; sem ele, as respostas escritas já funcionam.

A aba **A pagar** tem um calendário com os vencimentos e o dia do primeiro aviso de cada conta, contando as próximas repetições. A aba **Me devem** tem um gráfico por mês do que entrou e do que falta, dos três meses anteriores aos dois seguintes.

Esses avisos vão só para a própria pessoa. A [política do WhatsApp Business](https://whatsappbusiness.com/policy/) proíbe cobrança de dívidas, então **Enviar lembrete** abre a conversa no WhatsApp de quem cobra, com o texto pronto para revisar. O número do app nunca escreve para quem deve.

Quem deve pode receber um lembrete por email ou WhatsApp, se aceitar. Em **Convidar para receber lembrete**, a pessoa manda um link pelo próprio WhatsApp. Quem abre vê o nome, o valor e a data, informa o email e confirma pelo botão que chega nele, para ninguém aceitar no lugar de outro. No dia combinado, a partir da hora escolhida, `remind-debtors` pede os envios e `send-debtor-reminder` manda cada email, só se ainda estiver em aberto. Todo email traz o link para parar, que apaga o endereço e bloqueia novos convites da mesma conta. Quem convidou nunca vê o email. Se a pessoa avisa que já pagou, pela página do convite ou respondendo PAGUEI no WhatsApp, o lembrete para e o dono recebe um aviso. A transação só é criada quando ele confirma em **Recebi**; **Ainda não recebi** reabre o lembrete. Os envios usam as variáveis SMTP existentes e `APP_URL`.

O aceite pelo WhatsApp aparece na página do convite quando duas coisas estão prontas: o template do idioma aprovado pela Meta, criado por `pnpm whatsapp:templates --enviar`, e `TWILIO_DEBTOR_WHATSAPP_FROM` com o remetente, como `whatsapp:+5511912345678`. A pessoa aceita enviando ela mesma uma mensagem pronta. No dia combinado sai uma única mensagem, sem valor e com o botão **Já resolvi**, e responder SAIR cancela todas e apaga o número. Use um remetente separado do assistente, porque a Meta proíbe cobrança de dívidas e pode punir o número; na Twilio, aponte as mensagens recebidas dele para `/api/twilio/lembretes`. O comando `pnpm whatsapp:numero +12025550123 --enviar` cadastra um número já comprado na Twilio e faz esse apontamento, sem passar pela tela do Facebook; sem `--enviar`, ele só mostra a situação. Se a variável tiver o mesmo número de `TWILIO_WHATSAPP_FROM`, as respostas chegam pelo endereço do assistente e não é preciso mudar nada. Para desligar, apague a variável.

#### Ligação do Monny

No dia do vencimento, às 10h de Fortaleza, o Monny liga para a própria pessoa e fala o que vence. Ela ativa em **Configurações**, e a ligação só vai para o telefone verificado dela, do Brasil. Vale para o plano Deluxe, com 70 créditos por ligação atendida (`featureCredits.reminderCall`), e para o admin, sem créditos.

A voz começa dizendo que é uma IA e pergunta com quem fala. Só depois diz o nome e o valor da conta. São até 40 segundos tocando e até 2 minutos de conversa (`TALK_MS`), porque Twilio e OpenAI cobram por minuto. Uns 20 segundos antes do limite, ele avisa que precisa desligar. O custo da voz entra no painel de admin; o da Twilio, não.

A **conversa do dia** é uma ligação livre, como a voz ao vivo do app. O Monny já sabe dos lançamentos de hoje, de quem combinou de pagar até amanhã e das contas da semana. Os números vêm prontos de [`src/lib/day-recap.ts`](src/lib/day-recap.ts), para a IA não calcular. Ela sai nos dias e na hora escolhidos em **Configurações**, ou na hora, pelo botão **Monny, me liga**, em **Assistente**.

O servidor fica conectado durante a conversa para receber a transcrição. Depois, a IA separa os lançamentos e as contas que a pessoa disse que pagou em [`src/lib/monny-call.ts`](src/lib/monny-call.ts), a transcrição é apagada e tudo espera a confirmação em **Assistente** (`CallEntry`). Na ligação marcada, um push avisa.

Cada conversa atendida usa 140 créditos (`featureCredits.dayCall`), o custo estimado de 2 minutos. Assim, o plano só paga as ligações que cabem no orçamento dele. Se a tarifa ou o dólar mudar, reveja os valores em [`src/lib/plan-catalog.ts`](src/lib/plan-catalog.ts).

O código que disca, avisa do limite e desliga fica em [`src/lib/phone-call.ts`](src/lib/phone-call.ts).

Enquanto não for liberada, a tela mostra **Em manutenção** e nada é discado. O passo a passo para comprar o número, testar e liberar está em [`docs/liberar-lembretes-e-ligacao.md`](docs/liberar-lembretes-e-ligacao.md).

Para receber alertas pelo WhatsApp, habilite o canal em **Configurações**, vincule o número em **Gerenciar → WhatsApp** e cadastre os templates na Twilio com `pnpm whatsapp:templates --enviar`. Cada Content SID tem um idioma só, então o comando cria um template para cada idioma de [`src/lib/alert-languages.ts`](src/lib/alert-languages.ts) e pede a aprovação da Meta. Ele também cria os dos lembretes e do resumo diário, nos idiomas do app. Sem `--enviar`, ele só mostra a situação de cada um. O app acha os templates pelo nome e usa os aprovados. É preciso um remetente WhatsApp próprio: o Sandbox não envia templates personalizados fora da conversa. `TWILIO_CONTENT_SID_BUDGET_ALERT` é opcional: um template geral, com título e texto nas variáveis `{{1}}` e `{{2}}`, usado enquanto o do idioma da pessoa não está aprovado. O número do WhatsApp e o remetente de SMS são configurações independentes.

**Gerenciar → Orçamentos por categoria** abre o cadastro de assistentes. O sino abre a mesma caixa sem sair da página. Ocultar um aviso preserva sua chave de deduplicação.
