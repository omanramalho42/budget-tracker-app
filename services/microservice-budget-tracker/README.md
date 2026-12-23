# microservice-budget-tracker

API em NestJS com banco próprio (Postgres no Neon, com Prisma). Guarda os dados públicos de CNPJ, o catálogo de empresas de cada pessoa e os preços que elas autorizam compartilhar. O Budget Tracker a consulta pelo servidor. A chave dá acesso aos dados de todos: não a coloque no navegador.

## Rotas

Todas, menos `/health`, exigem `Authorization: Bearer <API_KEY>`. O CNPJ vai sem pontuação.

| Rota                                                     | O que faz                                                         |
| :------------------------------------------------------- | :---------------------------------------------------------------- |
| `GET /health`                                            | Confere o serviço e o banco                                       |
| `GET /v1/companies/:cnpj`                                | Dados públicos, ramo (CNAE) e situação na Receita                 |
| `GET /v1/users/:userId/companies`                        | Catálogo da pessoa                                                |
| `GET`, `PUT`, `DELETE /v1/users/:userId/companies/:cnpj` | Consulta, cadastra (`{"name": "..."}` opcional) ou remove         |
| `GET`, `PUT`, `DELETE /v1/users/:userId/consent`         | Consulta, dá ou retira a autorização de compartilhar preços       |
| `PUT /v1/users/:userId/observations`                     | Troca todos os preços da pessoa pelos enviados                    |
| `POST /v1/users/:userId/prices`                          | Busca um produto por loja, com distância e histórico              |
| `POST /v1/users/:userId/basket`                          | Monta a compra mais barata em uma ou duas lojas e indica um posto |
| `POST /v1/stores/locate`                                 | Localiza algumas lojas novas. Devolve quantas faltam              |

`404` indica que não existe, `403`, que a pessoa não autorizou compartilhar, e `502`, que a BrasilAPI não respondeu.

## Como funciona

- **Empresas:** o primeiro acesso a um CNPJ consulta a [BrasilAPI](https://brasilapi.com.br/docs#tag/CNPJ). Depois de 7 dias, a próxima consulta confere de novo se a empresa segue ativa. Se a fonte falhar, vale o dado salvo, e `checkedAt` mostra a idade dele. Sócios e contatos não são guardados.
- **Privacidade:** só quem compartilha pode consultar. Retirar a autorização apaga os preços da pessoa. As respostas dizem se um preço é dela, mas nunca de quem é. A posição de quem consulta não é guardada.
- **Produtos:** nomes de cupom são normalizados, com o tamanho separado. "leite integral 1l" acha "LEITE UHT INTEG 1000ML". Só preços do mesmo tamanho se comparam.
- **Distância:** o endereço público da loja vira coordenada no Nominatim (OpenStreetMap), ou o CEP, se a rua não for achada, no máximo uma consulta por segundo. A distância é a linha reta vezes 1,3, uma estimativa do trajeto de carro.

## Rodar localmente

```bash
npm install
cp .env.example .env   # preencha DATABASE_URL e API_KEY
npm run db:deploy
npm run start:dev
```

Testes: `npm test` para as regras e `TEST_DATABASE_URL=postgresql://... npm run test:e2e` para a API. O segundo **apaga** os dados do banco indicado, que precisa ter as migrações aplicadas.

Para mudar o banco, edite `prisma/schema.prisma` e rode `npx prisma migrate dev --name <mudança>` com um banco local.

## Publicar na Vercel

1. Importe o repositório. A Vercel reconhece o NestJS pelo `src/main.ts`.
2. Em **Environment Variables**, preencha `DATABASE_URL` (endereço do Neon com `-pooler`), `API_KEY` e `GEOCODER_USER_AGENT`.
3. Faça o deploy e abra `/health`. A resposta deve ser `{"status":"ok"}`.
4. No projeto do Budget, defina `MICROSERVICE_API_URL` com o endereço do serviço e `MICROSERVICE_API_KEY` com a mesma chave, e faça um novo deploy.

Cada envio para a `main` publica em produção. As migrações não rodam no deploy: aplique antes com `npm run db:deploy`, usando em `DIRECT_URL` o endereço do Neon sem `-pooler`.
