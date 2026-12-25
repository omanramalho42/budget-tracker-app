# Passo a passo: lembretes, WhatsApp e ligação do Monny

O código já está publicado. Faltam os passos abaixo, fora do código. A parte 1 é rápida e já deixa os lembretes completos. A parte 2 libera a ligação, que até lá aparece como **Em manutenção**.

Nunca cole senhas ou tokens em conversas nem no repositório. Eles ficam só na Vercel e no `.env` do seu computador.

## Parte 1: lembretes e resumo diário

- [ ] **Confira o deploy.** Na Vercel, o último deploy de produção precisa estar como **Ready**. As migrations do banco rodam sozinhas nele.
- [ ] **Sincronize o Inngest.** No painel do Inngest, abra o app e confira se aparecem `notify-reminders`, `call-reminders`, `call-at-night`, `place-reminder-call`, `answer-call-request`, `remind-debtors`, `send-debtor-reminder` e `call-debtor`. Se não, sincronize a URL `/api/inngest` do site.
- [ ] **Crie os templates do WhatsApp.** No seu computador, com as chaves da Twilio no `.env`:

  ```sh
  git checkout main
  git pull
  pnpm install
  pnpm whatsapp:templates --enviar
  ```

  O comando cria os Content SIDs do lembrete e do resumo diário em português, inglês e espanhol e pede a aprovação da Meta. Não é preciso copiar os SIDs: o app acha os templates pelo nome.

- [ ] **Acompanhe a aprovação.** Rode `pnpm whatsapp:templates`, sem `--enviar`, para ver a situação de cada um.
- [ ] **Ative os seus avisos.** No app, em **Configurações → Notificações**, marque e-mail, SMS e WhatsApp, salve, e marque **Resumo diário de gastos**.
- [ ] **Teste.** Em **Assistente**, cadastre uma conta que vence amanhã, com aviso 1 dia antes. Os avisos saem às 8h de Fortaleza, então ela aparece no próximo envio.

## Parte 2: ligação do Monny

### 1. Número de telefone

- [ ] Na Twilio, em **Phone Numbers → Buy a number**, escolha Brasil e confirme que o número tem **Voice**.
- [ ] Envie os documentos que a Twilio pedir. Pelas [regras do Brasil](https://www.twilio.com/en-us/guidelines/br/regulatory):

  | Tipo | Pessoa física | Empresa |
  | --- | --- | --- |
  | Fixo (local) | Não disponível | CNPJ, registro da empresa e comprovante de endereço no Brasil |
  | Celular | Documento com foto e comprovante de endereço no Brasil | CNPJ, registro da empresa e comprovante de endereço no Brasil |

  A página não informa o prazo de aprovação. Em dezembro de 2026, a busca da Twilio por números do Brasil com **Voice** só mostrava números fixos (US$ 4,25 por mês), que pedem CNPJ.

- [ ] Para testar sem comprar, use um número com **Voice** que a conta já tenha, mesmo de outro país. A ligação chega com esse número na tela.

### 2. Tronco de voz na Twilio

- [ ] Em **Voice → Settings → Geographic permissions**, libere o **Brasil**.
- [ ] Em **Elastic SIP Trunking → Trunks**, crie um tronco.
- [ ] Nas configurações gerais dele, ligue **Secure Trunking**.
- [ ] Em **Termination**, defina o endereço, por exemplo `budget-tracker.pstn.twilio.com`.
- [ ] Ainda em **Termination**, crie uma **Credential List** com um usuário e uma senha forte e associe ao tronco.
- [ ] Em **Numbers**, associe o número comprado.

Os nomes dos menus podem mudar um pouco no painel da Twilio.

### 3. Variáveis na Vercel

- [ ] Em **Settings → Environment Variables**, no ambiente **Production**, preencha:

  | Variável | Valor |
  | --- | --- |
  | `TWILIO_SIP_TRUNK_DOMAIN` | O endereço do tronco, sem `sip:` |
  | `TWILIO_SIP_USERNAME` | O usuário da Credential List |
  | `TWILIO_SIP_PASSWORD` | A senha da Credential List |
  | `TWILIO_VOICE_FROM` | O número do tronco, como `+5585999999999` |

- [ ] Confira se `ADMIN_EMAIL` e `OPENAI_API_KEY` já estão preenchidas.
- [ ] Deixe `REMINDER_CALLS_RELEASED` vazia por enquanto.
- [ ] Publique de novo (**Redeploy**), porque as variáveis só valem em um deploy novo.

### 4. Teste no seu número

- [ ] Entre com a conta de admin e confira se o telefone dela está verificado.
- [ ] Em **Configurações**, o selo **Em manutenção** some para você. Toque em **Ligar agora para testar**. Isso faz uma ligação de verdade, cobrada pela Twilio e pela OpenAI.
- [ ] Ouça a voz em português e confira se ela só diz a conta depois de confirmar com quem fala.
- [ ] Recarregue a página para ver o resultado em **Última ligação**. Se falhar, o motivo aparece entre parênteses. Envie esse código no thread do projeto.
- [ ] Confira o custo no painel da Twilio e no da OpenAI. A estimativa é de US$ 0,12 por minuto.

### 5. Liberar para o Deluxe

- [ ] Se gostar da voz e do custo, defina `REMINDER_CALLS_RELEASED=1` na Vercel e publique de novo.

Cada ligação atendida usa 30 créditos do plano. A da noite e a do botão **Monny, me liga** usam 60. Para mudar, altere `reminderCall`, `nightCall` e `talkCall` em `featureCredits`, em [`src/lib/plan-catalog.ts`](../src/lib/plan-catalog.ts).

Para bloquear de novo, apague `REMINDER_CALLS_RELEASED` e publique. Os assinantes voltam a ver **Em manutenção**.
