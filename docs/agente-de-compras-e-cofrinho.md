# Agente de compras e cofrinho com rendimento

Este é o prompt original corrigido com o que o código do projeto pede e com o que foi decidido na implementação. Vale como especificação da Fase 1.

## Contexto

O Budget Tracker é um app de finanças pessoais em Next.js 14 (App Router), TypeScript, Tailwind, Shadcn UI, Prisma 7 e PostgreSQL (Neon). O assistente é o **Monny**. Na Fase 1 o app não guarda, não investe e não move dinheiro: ele calcula, pede aprovação, lança o gasto e mostra como a pessoa conclui o pagamento.

## O que mudou em relação ao prompt original

| Pedido original | Como ficou | Motivo |
| --- | --- | --- |
| `PurchaseApproval` para uma compra e `PurchaseBundle` para pacotes | Só `PurchaseBundle`. Uma compra isolada é um pacote de um item | Seriam dois fluxos de aprovação iguais. O status, a validade, o Pix ou link e a foto do orçamento foram para o pacote |
| Limite de gasto da categoria | `FinancialAssistant` do tipo `CATEGORY_BUDGET` | O limite já existe no app, em Assistente |
| Teto com caixa, fatura e reserva | Entram também as contas a pagar que vencem no mês | Sem elas o teto contaria um dinheiro que já tem dono |
| Metas novas na aba Economizar | `SavingsGoal` e `SavingsDeposit`, que já existiam, com o % do CDI | O Cofrinho já tinha metas, aportes e resgates. As metas ficam só lá, para não aparecerem em dois lugares |
| Rendimento diário | Simulado na leitura, por dia útil | Não precisa de tarefa diária nem de uma linha por dia no banco |
| Mock de produtos | Só em desenvolvimento, com o selo "Exemplo" | Preço inventado não pode orientar uma compra de verdade |

O prompt original foi cortado em `lib/services/purchase-`. O restante da Feature 1 seguiu o complemento de arquitetura, e a Feature 2 seguiu o resumo do início.

## 1. Teto seguro

`src/lib/purchase-budget.ts` faz as contas e `src/lib/services/purchase-agent.ts` busca os dados.

```
caixa livre = saldo das contas − próxima fatura − contas do mês − reservado no cofrinho
teto seguro = menor entre caixa livre, resta do limite da categoria e teto dito pela pessoa
```

- O saldo soma contas correntes, poupança e carteira. Investimentos ficam de fora.
- A próxima fatura inclui as parcelas até o fechamento do cartão.
- O dinheiro do cofrinho é tratado como parte do saldo das contas, por isso é descontado.
- Um dado não cadastrado não entra na conta. Sem nenhum, o teto aparece como "Sem dados".
- Só contam valores na moeda da pessoa.

## 2. Pacote de compras

- O Monny chama a ferramenta `prepare_purchase` no chat. Itens com preço já entram escolhidos, e os outros esperam a busca de ofertas.
- Em Economizar, a aba "Procurar produtos" monta o mesmo cartão a partir de um formulário, sem IA e sem gastar créditos. O pacote também entra no histórico do Monny.
- Cada opção mostra a foto do anúncio, quando a fonte informa (`imageUrl`, hoje só o Google Shopping). Sem foto, aparece um desenho no lugar.
- O selo **Menor preço** compara só o preço, sem o frete, porque nem toda loja informa o frete.
- **Quero esse** troca a opção do item e refaz o total, com frete. Só uma opção vale por item.
- A opção pode ser descartada, e a pessoa pode incluir outra com preço, frete, link e previsão de entrega.
- A escolha do Monny chega no prazo e cabe no que resta do teto (`preço + frete <= restante`), e muda junto com o que a pessoa escolhe. Sem previsão de entrega ou sem frete, a opção aparece, mas sem esse selo.
- **Aprovar e registrar** cria um gasto por item escolhido, tudo junto ou nada. Se passar do teto, o botão vira "Aprovar mesmo assim".
- A conta que paga precisa estar na moeda do pacote. As aprovações de uma pessoa são conferidas uma por vez, para duas juntas não furarem o teto.
- Se o total mudou desde que a pessoa viu, a aprovação é recusada e ela confere de novo.
- O link de pagamento e o Pix copia e cola só vão para a tela depois da aprovação.
- O pacote expira em 48 horas.

## 3. Preços e pagamento

- `ProductSearchProvider` (`src/services/product-search`) tem o Google Shopping (SerpApi), o PriceWise e o mock. Com os dois primeiros configurados, a busca usa ambos ao mesmo tempo; o mock só entra em desenvolvimento, sem nenhum deles.
- `PaymentExecutionAdapter` (`src/services/payment`) só devolve o link ou o Pix. Um BaaS entra ali na Fase 2.

### Google Shopping

Com `SERPAPI_API_KEY`, a busca usa o Google Shopping do Brasil, que cobre várias lojas. Cada item gasta uma busca do plano da SerpApi. O link abre a página do produto no Google, e o prazo não é informado. Ficam de fora usados, preços por mês e preços muito abaixo dos outros. O cartão mostra até dez opções, sem repetir o anúncio da mesma loja e dando a vez a produtos e lojas diferentes.

### Mercado Livre

Com `MERCADO_LIVRE_CLIENT_ID` e `MERCADO_LIVRE_CLIENT_SECRET`, a busca inclui o catálogo do Mercado Livre pela API oficial. A busca de anúncios (`/sites/MLB/search`) responde 403 para aplicativos comuns, por isso usamos `/products/search` e o anúncio novo mais barato de `/products/{id}/items`. O token vem do próprio aplicativo (Client Credentials), sem login de ninguém.

### Vale usar a API do PriceWise?

Vale como complemento do Google Shopping. Se o Google já trouxe ofertas, o PriceWise tem até 20 segundos para completar a lista. No uso real, a Amazon e o AliExpress bloquearam as consultas (`blocked`), e nenhuma oferta voltou. Ela já busca por nome, separa variantes, descarta preço suspeito e devolve preço, frete quando a loja informa e link. O adaptador está pronto e só depende de `PRICEWISE_API_URL` e `PRICEWISE_API_KEY` na Vercel.

Limites que vêm do código dela:

- pesquisa só Amazon Brasil e AliExpress, abrindo as páginas na hora;
- não informa prazo de entrega, então o cartão mostra "Prazo não informado";
- a própria documentação avisa que essas lojas costumam bloquear servidores, e pode ser preciso um proxy pago;
- no plano grátis do Render, o serviço dorme depois de 15 minutos parado, e o banco grátis expira em 30 dias.

Se a busca falhar, o cartão avisa, oferece tentar de novo e continua aceitando opções incluídas à mão.

## 4. Cofrinho com % do CDI

- A pessoa escolhe a taxa do objetivo (100%, 110%, 120% ou outra). Vale só para objetivos em reais.
- O CDI anual vem da BrasilAPI. Cada mudança fica em `CdiRate`, para uma taxa nova não mudar os dias que já passaram.
- Cada dia útil rende `(1 + CDI)^(1/252) − 1` vezes o percentual, sobre o guardado e o já rendido. Fins de semana e feriados nacionais não rendem.
- A simulação começa no dia em que a taxa é ligada. É bruta, sem IR e IOF.
- Trocar a taxa não muda os dias que já passaram, e desfazer um aporte tira também o que ele rendeu na simulação.
- **Registrar rendimento** grava o valor conferido no banco e recomeça a simulação. O guardado só muda aí.

## 5. Lista de desejos

- Fica em Cofrinho (`WishItem`). Uma oferta entra por "Guardar nos desejos", e a pessoa também pode incluir um produto à mão.
- "Quando você quer comprar?" (`buyAt`) vai da busca para o desejo e define quanto guardar por mês.
- "Guardar dinheiro" cria um objetivo ligado ao desejo. "Comprei" lança o gasto e arquiva o objetivo, porque o dinheiro reservado foi usado. Aprovar a oferta no cartão faz o mesmo.
- Uma vez por mês, `ask-about-wishes` pergunta se comprou ou desistiu, em um aviso só para todos os desejos do dia. A ligação sobre o dia repete a pergunta uma vez. A compra contada na ligação ainda espera a confirmação em Assistente.
- As fotos da nota e do recibo (`WishProof`) e a garantia ficam no produto comprado.

## Fora da Fase 1

- Aprovação pelo WhatsApp e pela chamada de voz: o Monny pede para escrever no chat do app.
- Pagamento feito pelo app, cartão virtual e custódia.
