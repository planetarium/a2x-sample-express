# A2X Sample Express

A2A protocol sample agent built with Express + TypeScript and [@a2x/sdk](https://www.npmjs.com/package/@a2x/sdk).

This project demonstrates how to build and deploy an A2A (Agent-to-Agent) protocol agent using the `@a2x/sdk` with Express as the HTTP framework and Google Gemini as the LLM provider.

## Prerequisites

- [Node.js](https://nodejs.org/) 20 or later
- A [Google AI Studio](https://aistudio.google.com/) API key (for Gemini)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your API key:

```bash
cp .env.example .env
```

Edit `.env`:

```
PORT=4000
BASE_URL=http://localhost:4000
GOOGLE_API_KEY=your-google-api-key-here
```

### 3. Run in development mode

```bash
npm run dev
```

The server starts at `http://localhost:4000` with hot reload enabled.

### 4. Build and run in production mode

```bash
npm run build
npm start
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/healthz` | Health check |
| `GET` | `/.well-known/agent.json` | A2A Agent Card (discovery) |
| `POST` | `/a2a` | A2A JSON-RPC endpoint |

### Supported JSON-RPC Methods

| Method | Description |
|--------|-------------|
| `message/send` | Send a message and receive a synchronous response |
| `message/stream` | Send a message and receive a streaming SSE response |
| `tasks/get` | Retrieve the current state of a task |
| `tasks/cancel` | Cancel a running task |

### Example: Send a message

```bash
curl -X POST http://localhost:4000/a2a \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "message/send",
    "params": {
      "message": {
        "messageId": "msg-1",
        "role": "user",
        "parts": [{ "text": "Hello, how are you?" }]
      }
    }
  }'
```

## Deploy to Fly.io

### 1. Create the app

```bash
fly apps create a2x-sample-express --org <your-org>
```

### 2. Set secrets

```bash
fly secrets set GOOGLE_API_KEY=<your-key> --app a2x-sample-express
fly secrets set BASE_URL=https://a2x-sample-express.fly.dev --app a2x-sample-express
```

### 3. Deploy

```bash
fly deploy --app a2x-sample-express
```

### 4. Verify

```bash
curl https://a2x-sample-express.fly.dev/healthz
curl https://a2x-sample-express.fly.dev/.well-known/agent.json
```

## Project Structure

```
a2x-sample-express/
├── src/
│   └── index.ts              # Application entry point (agent + Express server)
├── dist/                     # TypeScript build output (gitignored)
├── package.json              # Project manifest
├── tsconfig.json             # TypeScript configuration
├── eslint.config.js          # ESLint flat config
├── .env.example              # Environment variable template
├── .gitignore                # Git ignore rules
├── Dockerfile                # Multi-stage Docker build
├── fly.toml                  # Fly.io deployment config
├── LICENSE                   # MIT License
└── README.md                 # This file
```

## Tech Stack

- **Runtime**: [Node.js](https://nodejs.org/) 20+
- **Framework**: [Express](https://expressjs.com/) 5
- **Language**: [TypeScript](https://www.typescriptlang.org/) 5
- **A2A SDK**: [@a2x/sdk](https://www.npmjs.com/package/@a2x/sdk)
- **LLM**: [Google Gemini](https://ai.google.dev/) via `@google/genai`
- **Deployment**: [Fly.io](https://fly.io/) (Docker-based)

## Notes

- **No authentication**: This sample does not implement authentication. For production use, add API key or OAuth2 authentication using `@a2x/sdk`'s security scheme classes.
- **In-memory task store**: All task data is lost on server restart. For production, use a persistent store like Redis.

## License

[MIT](LICENSE)
