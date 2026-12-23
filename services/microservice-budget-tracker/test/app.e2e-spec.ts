import assert from 'node:assert/strict'
import { Test } from '@nestjs/testing'
import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, test, vi } from 'vitest'
import { AppModule } from '../src/app.module.js'
import { configureApp } from '../src/configure-app.js'
import { PrismaService } from '../src/prisma/prisma.service.js'

// Usa o banco de TEST_DATABASE_URL, com as migrações aplicadas, e apaga os
// dados dele. A BrasilAPI e o Nominatim são simulados.
const url = process.env.TEST_DATABASE_URL
if (!url) throw new Error('Defina TEST_DATABASE_URL com um banco só de testes')
const key = 'chave-de-teste-com-mais-de-24-letras'
const cnpj = '11222333000181'

let app: NestExpressApplication
let db: PrismaService
let status = 200
let calls = 0
let geocoded: string[] = []
let streetUnknown = false

vi.stubGlobal('fetch', async (input: string | URL) => {
  if (String(input).startsWith('https://nominatim.')) {
    const query = new URL(String(input)).searchParams
    geocoded.push(query.get('street') ?? query.get('postalcode') ?? '')
    if (streetUnknown && query.has('street')) return Response.json([])
    return Response.json([{ lat: '-3.74', lon: '-38.5' }])
  }
  calls++
  return status === 200
    ? Response.json({
        razao_social: 'LOJA EXEMPLO LTDA',
        nome_fantasia: '',
        cnae_fiscal: 111301,
        cnae_fiscal_descricao: 'Cultivo de arroz',
        descricao_situacao_cadastral: 'ATIVA',
        data_situacao_cadastral: '2014-04-09',
        descricao_tipo_de_logradouro: 'RUA',
        logradouro: 'EXEMPLO',
        numero: '10',
        cep: '60000000',
        municipio: 'FORTALEZA',
        uf: 'CE',
        qsa: [{ nome_socio: 'Pessoa' }],
      })
    : new Response(null, { status })
})

async function call(path: string, method = 'GET', body?: object, token = key) {
  const verb = method.toLowerCase() as 'get' | 'put' | 'post' | 'delete'
  const response = await request(app.getHttpServer())
    [verb](path)
    .set('Authorization', `Bearer ${token}`)
    .send(body)
  return { status: response.status, body: response.body }
}

beforeAll(async () => {
  process.env.DATABASE_URL = url
  process.env.API_KEY = key
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile()
  app = module.createNestApplication<NestExpressApplication>()
  configureApp(app)
  await app.init()
  db = app.get(PrismaService)
})
beforeEach(async () => {
  await db.$transaction([
    db.contributor.deleteMany(),
    db.company.deleteMany(),
    db.catalogEntry.deleteMany(),
    db.lease.deleteMany(),
  ])
  status = 200
  calls = 0
  geocoded = []
  streetUnknown = false
})
afterAll(() => app.close())

test('exige a chave', async () => {
  const path = `/v1/companies/${cnpj}`
  assert.equal((await call(path, 'GET', undefined, 'errada')).status, 401)
  assert.equal(calls, 0)
})

test('consulta uma vez e depois responde do banco', async () => {
  const first = await call(`/v1/companies/${cnpj}`)
  assert.equal(first.body.cnae, '0111301')
  assert.equal(first.body.status, 'ATIVA')
  assert.equal(first.body.statusSince, '2014-04-09')
  assert.ok(!('qsa' in first.body))
  assert.deepEqual((await call(`/v1/companies/${cnpj}`)).body, first.body)
  assert.equal(calls, 1)
})

test('usa o dado antigo se a atualização falhar', async () => {
  await call(`/v1/companies/${cnpj}`)
  await db.company.updateMany({ data: { checkedAt: new Date(0) } })
  status = 503
  assert.equal((await call(`/v1/companies/${cnpj}`)).status, 200)
  assert.equal(calls, 2)
})

test('distingue CNPJ inválido, inexistente e fonte fora do ar', async () => {
  assert.equal((await call('/v1/companies/11222333000182')).status, 400)
  status = 404
  assert.equal((await call(`/v1/companies/${cnpj}`)).status, 404)
  status = 503
  assert.equal((await call(`/v1/companies/${cnpj}`)).status, 502)
})

test('separa o catálogo de cada usuário', async () => {
  const path = `/v1/users/a/companies/${cnpj}`
  assert.equal((await call(path, 'PUT', { name: 'Loja' })).status, 201)
  assert.equal((await call(path, 'PUT', { name: 'Outro' })).status, 200)
  const list = (await call('/v1/users/a/companies')).body
  assert.deepEqual(
    list.map((c: { name: string; city: string }) => [c.name, c.city]),
    [['Loja', 'FORTALEZA']],
  )
  assert.deepEqual((await call('/v1/users/b/companies')).body, [])
  assert.equal((await call(path.replace('/a/', '/b/'), 'DELETE')).status, 204)
  assert.equal((await call(path)).status, 200)
  assert.equal((await call(path, 'DELETE')).status, 204)
  assert.equal((await call(path)).status, 404)
})

test('cadastra pelo nome lido mesmo com a fonte fora do ar', async () => {
  status = 503
  const path = `/v1/users/a/companies/${cnpj}`
  assert.equal((await call(path, 'PUT', {})).status, 502)
  assert.equal((await call(path, 'PUT', { name: 'Loja' })).status, 201)
  assert.equal((await call(path)).body.legalName, null)
})

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
const other = '11444777000161'
const share = async (
  userId: string,
  items: [store: string, product: string, cents: number, days: number][],
) => {
  await call(`/v1/users/${userId}/consent`, 'PUT')
  return call(`/v1/users/${userId}/observations`, 'PUT', {
    observations: items.map(([store, product, priceCents, days], index) => ({
      id: String(index),
      cnpj: store,
      store: `Loja ${store.slice(0, 3)}`,
      product,
      priceCents,
      date: daysAgo(days),
    })),
  })
}

test('só quem autoriza envia e consulta; sair apaga tudo', async () => {
  const search = { query: 'arroz' }
  assert.equal((await call('/v1/users/a/prices', 'POST', search)).status, 403)
  assert.equal(
    (await call('/v1/users/a/observations', 'PUT', { observations: [] }))
      .status,
    403,
  )
  await share('a', [[cnpj, 'ARROZ 1KG', 600, 1]])
  await share('b', [[other, 'ARROZ 1KG', 500, 1]])
  const found = (await call('/v1/users/b/prices', 'POST', search)).body
  assert.equal(found.results.length, 2)
  assert.ok(!JSON.stringify(found).toLowerCase().includes('user'))
  await call('/v1/users/a/consent', 'DELETE')
  assert.equal(
    (await call('/v1/users/b/prices', 'POST', search)).body.results.length,
    1,
  )
  assert.equal(await db.observation.count({ where: { userId: 'a' } }), 0)
})

test('reenviar troca os preços, sem duplicar', async () => {
  await share('a', [
    [cnpj, 'ARROZ 1KG', 600, 1],
    [cnpj, 'LEITE 1L', 500, 1],
  ])
  assert.equal((await share('a', [[cnpj, 'ARROZ 1KG', 650, 1]])).body.saved, 1)
  const { body } = await call('/v1/users/a/prices', 'POST', { query: 'arroz' })
  assert.equal(body.results[0].priceCents, 650)
})

test('compara com o preço antigo da mesma loja', async () => {
  await share('a', [[cnpj, 'ARROZ 1KG', 700, 2]])
  await share('b', [[cnpj, 'ARROZ 1KG', 600, 35]])
  const { body } = await call('/v1/users/a/prices', 'POST', { query: 'arroz' })
  assert.equal(body.results[0].mine, true)
  assert.deepEqual(body.results[0].previous, {
    product: 'ARROZ 1KG',
    priceCents: 600,
    observedOn: daysAgo(35),
    mine: false,
  })
})

test('localiza as lojas uma vez e mede a distância', async () => {
  await share('a', [[cnpj, 'ARROZ 1KG', 700, 2]])
  assert.equal((await call('/v1/stores/locate', 'POST')).body.remaining, 0)
  await call('/v1/stores/locate', 'POST')
  assert.deepEqual(geocoded, ['10 RUA EXEMPLO'])
  const search = async (lat: number) =>
    (
      await call('/v1/users/a/prices', 'POST', {
        query: 'arroz',
        origin: { lat, lng: -38.5 },
      })
    ).body.results
  assert.equal((await search(-3.75))[0].store.distanceKm, 1.4)
  assert.equal((await search(-5)).length, 0)
})

test('monta a compra e indica o posto', async () => {
  await share('a', [
    [cnpj, 'LEITE 1L', 700, 2],
    [cnpj, 'OVOS 30UN', 2000, 2],
  ])
  await share('b', [
    [other, 'LEITE 1L', 500, 2],
    [other, 'OVOS 30UN', 2600, 2],
    [other, 'GASOLINA COMUM', 580, 2],
  ])
  const { body } = await call('/v1/users/a/basket', 'POST', {
    items: [{ name: 'leite', quantity: 2 }, { name: 'ovos' }],
  })
  assert.equal(body.usual.productsCents, 3400)
  assert.equal(body.split.productsCents, 3000)
  assert.equal(body.split.tripCents, null)
  assert.equal(body.fuel.station.priceCents, 580)
})

test('aceita um envio grande', async () => {
  const items = Array.from(
    { length: 5000 },
    (_, index): [string, string, number, number] => [
      cnpj,
      `PRODUTO COM NOME LONGO DE CUPOM ${index}`,
      100,
      1,
    ],
  )
  assert.equal((await share('a', items)).body.saved, 5000)
})

test('recusa corpo inválido e deixa a saúde aberta', async () => {
  await call('/v1/users/a/consent', 'PUT')
  assert.equal(
    (await call('/v1/users/a/prices', 'POST', { query: 'a' })).status,
    400,
  )
  assert.equal((await call('/health', 'GET', undefined, 'errada')).status, 200)
})

test('usa o CEP se o mapa não conhece a rua', async () => {
  streetUnknown = true
  await share('a', [[cnpj, 'ARROZ 1KG', 700, 2]])
  await call('/v1/stores/locate', 'POST')
  assert.deepEqual(geocoded, ['10 RUA EXEMPLO', '60000000'])
  assert.equal((await db.company.findFirstOrThrow()).lat, -3.74)
})
