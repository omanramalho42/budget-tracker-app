# Serviço de empresas

Microsserviço com banco próprio que guarda dados públicos de CNPJ e o catálogo de empresas de cada usuário. O Budget Tracker o consulta pelo servidor. Outros projetos podem usar o mesmo serviço, mas a chave dá acesso a todos os catálogos: não a coloque no navegador.

O primeiro acesso a um CNPJ consulta a [BrasilAPI](https://brasilapi.com.br/docs#tag/CNPJ), gratuita e sem chave. Depois, a resposta sai do banco por 90 dias. Sócios e contatos não são guardados.

## Rotas

Todas, menos `/health`, exigem `Authorization: Bearer <API_KEY>`. O CNPJ vai sem pontuação.

| Rota | O que faz |
| :--- | :--- |
| `GET /health` | Confere o serviço e o banco |
| `GET /v1/companies/:cnpj` | Dados públicos e ramo (CNAE) |
| `GET /v1/users/:userId/companies` | Catálogo do usuário |
| `GET /v1/users/:userId/companies/:cnpj` | Uma empresa do catálogo |
| `PUT /v1/users/:userId/companies/:cnpj` | Cadastra; `{"name": "..."}` é opcional |
| `DELETE /v1/users/:userId/companies/:cnpj` | Remove do catálogo |

`404` indica que não existe, e `502`, que a BrasilAPI não respondeu.

## Rodar localmente

```bash
cd services/empresas
npm install
cp .env.example .env   # preencha DATABASE_URL e API_KEY
npm run migrate
npm run dev
```

Testes: `TEST_DATABASE_URL=postgresql://... npm test`. Eles **apagam** os dados do banco indicado, então use um só para isso.

## Publicar na Vercel

1. Crie um projeto novo a partir deste repositório, com **Root Directory** em `services/empresas`.
2. Em **Storage**, crie um Postgres só para esse projeto. Não reaproveite o do Budget.
3. Em **Environment Variables**, confira `DATABASE_URL` e crie `API_KEY` com pelo menos 24 caracteres aleatórios.
4. Rode `npm run migrate` uma vez, com o `DATABASE_URL` do banco novo no `.env` desta pasta.
5. Faça o deploy e abra `/health`. A resposta deve ser `{"status":"ok"}`.
6. No projeto do Budget, defina `COMPANIES_API_URL` com o endereço do serviço e `COMPANIES_API_KEY` com a mesma chave, e faça um novo deploy.
