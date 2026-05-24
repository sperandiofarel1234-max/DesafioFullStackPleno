# FURY – Takedown API

> Mini-API que simula o fluxo de integração do **FURY** (gestor autônomo de tráfego pago). Recebe webhooks de violação de anúncios, valida, enfileira jobs de takedown e os processa de forma assíncrona com retry automático.

---

## Sumário

- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Instalação e execução local](#instalação-e-execução-local)
- [Execução via Docker](#execução-via-docker)
- [Endpoints](#endpoints)
- [Exemplos de requisições e respostas](#exemplos-de-requisições-e-respostas)
- [Decisões técnicas](#decisões-técnicas)

---

## Tecnologias

| Tecnologia | Versão | Papel |
|---|---|---|
| Node.js | 20 LTS | Runtime |
| TypeScript | 5 | Tipagem estática |
| Express | 4 | Framework HTTP |
| Zod | 3 | Validação de schemas |
| BullMQ | 5 | Gerenciamento de filas |
| Redis | 7 | Backend da fila |
| Axios | 1 | Cliente HTTP (simulação Meta API) |
| dotenv | 16 | Variáveis de ambiente |
| ts-node-dev | 2 | Dev server com hot reload |

---

## Arquitetura

```
src/
├── config/
│   ├── env.ts              # Variáveis de ambiente validadas com Zod
│   └── redis.ts            # Configuração de conexão Redis para o BullMQ
│
├── controllers/
│   ├── webhookController.ts # HTTP: POST /webhook/violation
│   └── jobController.ts     # HTTP: GET /jobs/:id
│
├── routes/
│   ├── index.ts            # Composição de rotas
│   ├── webhookRoutes.ts
│   └── jobRoutes.ts
│
├── services/
│   ├── takedownService.ts  # Lógica de negócio: enfileirar com idempotência
│   ├── jobService.ts       # Lógica de negócio: consultar status do job
│   └── metaApiService.ts   # Integração HTTP com Meta Ads API (simulada)
│
├── queues/
│   └── takedownQueue.ts    # Instância singleton da fila BullMQ
│
├── workers/
│   └── takedownWorker.ts   # Worker BullMQ que processa os jobs
│
├── schemas/
│   └── violationSchema.ts  # Schema Zod do payload do webhook
│
├── types/
│   ├── violation.ts        # ViolationType, Severity, ViolationPayload
│   └── job.ts              # JobStatus, JobData, JobResult, JobResponse
│
├── utils/
│   ├── logger.ts           # Logger simples e estruturado
│   ├── generateJobId.ts    # Geração determinística de ID para idempotência
│   └── AppError.ts         # Classe de erro com statusCode HTTP
│
├── app.ts                  # Factory do Express com injeção de dependências
├── server.ts               # Entry point da API
└── worker.ts               # Entry point do Worker
```

### Fluxo de dados

```
POST /webhook/violation
        │
        ▼
  WebhookController
  └─ Valida com Zod (400 se inválido)
        │
        ▼
  TakedownService.enqueue()
  ├─ Verifica job duplicado (idempotência)
  └─ queue.add('takedown', data, { jobId })
        │
        ▼  (assíncrono)
  takedown-queue (Redis / BullMQ)
        │
        ▼
  TakedownWorkerService.process()
  └─ MetaApiService.simulateTakedown()
     ├─ Sucesso 2xx → job completed ✅
     └─ Falha (timeout/4xx/5xx) → retry com backoff ⚠️
```

---

## Variáveis de ambiente

Copie o arquivo de exemplo e ajuste conforme necessário:

```bash
cp .env.example .env
```

| Variável | Padrão | Descrição |
|---|---|---|
| `NODE_ENV` | `development` | Ambiente da aplicação |
| `PORT` | `3000` | Porta da API |
| `REDIS_HOST` | `localhost` | Host do Redis |
| `REDIS_PORT` | `6379` | Porta do Redis |
| `REDIS_PASSWORD` | _(vazio)_ | Senha do Redis (opcional) |

---

## Instalação e execução local

### Pré-requisitos

- Node.js 20+
- Redis rodando localmente (`redis-server` ou Docker)

### Passo a passo

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env

# 3. Subir Redis (se não tiver instalado localmente)
docker run -d -p 6379:6379 redis:7-alpine

# 4. Iniciar a API (terminal 1)
npm run dev

# 5. Iniciar o Worker (terminal 2)
npm run dev:worker
```

---

## Execução via Docker

Apenas um comando inicializa Redis, API e Worker:

```bash
docker-compose up --build
```

Para rodar em background:

```bash
docker-compose up --build -d
```

Para parar tudo:

```bash
docker-compose down
```

---

## Endpoints

### `POST /webhook/violation`

Recebe uma notificação de violação de anúncio e enfileira um job de takedown.

**Body:**

```json
{
  "adId": "string (obrigatório)",
  "tenantId": "string (obrigatório)",
  "violationType": "PROHIBITED_TERM | BRAND_VIOLATION | COMPLIANCE_FAIL",
  "severity": "LOW | MEDIUM | HIGH | CRITICAL",
  "detectedAt": "ISO 8601 datetime"
}
```

**Respostas:**

| Status | Situação |
|---|---|
| `202 Created` | Job criado com sucesso |
| `200 OK` | Job já existia (idempotência), retorna o existente |
| `400 Bad Request` | Payload inválido com erros detalhados |

---

### `GET /jobs/:id`

Retorna o estado atual de um job.

**Resposta:**

```json
{
  "jobId": "takedown:tenant-abc:ad-123",
  "status": "completed",
  "attempts": 1,
  "result": {
    "success": true,
    "statusCode": 200,
    "completedAt": "2024-01-01T12:00:00.000Z"
  },
  "error": null
}
```

**Status possíveis:** `waiting` · `active` · `completed` · `failed` · `delayed` · `paused` · `unknown`

---

### `GET /health`

Health check simples.

```json
{ "status": "ok", "timestamp": "2024-01-01T12:00:00.000Z" }
```

---

## Exemplos de requisições e respostas

### 1. Criar job — sucesso

```bash
curl -X POST http://localhost:3000/webhook/violation \
  -H "Content-Type: application/json" \
  -d '{
    "adId": "ad-123",
    "tenantId": "tenant-abc",
    "violationType": "PROHIBITED_TERM",
    "severity": "HIGH",
    "detectedAt": "2024-01-01T10:00:00Z"
  }'
```

```json
{
  "success": true,
  "jobId": "takedown:tenant-abc:ad-123",
  "message": "Takedown job enqueued successfully"
}
```

### 2. Mesmo payload enviado novamente (idempotência)

```bash
# Mesmo comando acima, enviado enquanto o job ainda está ativo
```

```json
{
  "success": true,
  "jobId": "takedown:tenant-abc:ad-123",
  "message": "Job already exists and is being processed"
}
```

### 3. Payload inválido

```bash
curl -X POST http://localhost:3000/webhook/violation \
  -H "Content-Type: application/json" \
  -d '{ "adId": "", "violationType": "INVALID" }'
```

```json
{
  "success": false,
  "message": "Payload validation failed",
  "errors": {
    "adId": {
      "_errors": ["adId is required and must be a non-empty string"]
    },
    "tenantId": {
      "_errors": ["Required"]
    },
    "violationType": {
      "_errors": ["violationType must be one of: PROHIBITED_TERM, BRAND_VIOLATION, COMPLIANCE_FAIL"]
    },
    "severity": {
      "_errors": ["Required"]
    },
    "detectedAt": {
      "_errors": ["Required"]
    }
  }
}
```

### 4. Consultar status do job

```bash
curl http://localhost:3000/jobs/takedown:tenant-abc:ad-123
```

```json
{
  "jobId": "takedown:tenant-abc:ad-123",
  "status": "completed",
  "attempts": 1,
  "result": {
    "success": true,
    "statusCode": 200,
    "completedAt": "2024-01-01T10:00:05.123Z"
  },
  "error": null
}
```

### 5. Job com falha após todas as tentativas

```json
{
  "jobId": "takedown:tenant-abc:ad-999",
  "status": "failed",
  "attempts": 3,
  "result": null,
  "error": "Meta API timeout for ad \"ad-999\""
}
```

---

## Decisões técnicas

### Idempotência

O ID de cada job é gerado deterministicamente a partir de `adId + tenantId`:

```
takedown:{tenantId}:{adId}
```

Antes de enfileirar, o `TakedownService` consulta o BullMQ para verificar se já existe um job com esse ID em estado ativo (`waiting`, `active`, `delayed`, `paused`). Se sim, retorna o job existente sem criar um duplicado.

O BullMQ também usa scripts Lua internamente para garantir atomicidade na adição de jobs — mesmo em cenários de alta concorrência, dois requests simultâneos para o mesmo `adId + tenantId` não geram dois jobs.

### Retry com backoff exponencial

Configurado no nível da fila (`defaultJobOptions`):

```ts
{
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 1000, // ms
  }
}
```

| Tentativa | Espera antes da próxima |
|---|---|
| 1 (falha) | 1 segundo |
| 2 (falha) | 2 segundos |
| 3 (falha) | — (job marcado como `failed`) |

O worker simplesmente lança (`throw`) o erro recebido da camada de integração — o BullMQ cuida do agendamento das retentativas automaticamente.

### Separação de responsabilidades (SRP / SOLID)

Cada camada tem uma única responsabilidade:

- **Controller** → HTTP: parse de request/response, status codes
- **Service** → negócio: enfileirar, consultar, decidir sobre idempotência  
- **Worker** → processamento assíncrono: chamar a API externa
- **MetaApiService** → integração: isolar toda a lógica HTTP externa
- **Queue** → infraestrutura: configuração e ciclo de vida da fila

### Injeção de dependência

Controllers e Services recebem suas dependências pelo construtor. O `app.ts` é o único lugar com conhecimento do grafo de dependências. Isso permite mockar qualquer peça em testes sem modificar código de produção.

### Tipagem rigorosa

- Zero uso de `any` em todo o projeto
- `useUnknownInCatchVariables: true` no `tsconfig.json`
- Todos os blocos `catch` usam type guards (`instanceof Error`, `axios.isAxiosError`)
- Enums modelados como `as const` arrays com types derivados

### Jobs persistidos no Redis

`removeOnComplete: false` e `removeOnFail: false` garantem que `GET /jobs/:id` sempre encontra o job — tanto os concluídos quanto os que falharam definitivamente.

### Processo separado para o Worker

O Worker roda como processo independente (`src/worker.ts`), permitindo:
- Escalar workers horizontalmente sem escalar a API
- Isolar falhas de processamento da camada HTTP
- Deploy independente em containers separados (ver `docker-compose.yml`)
