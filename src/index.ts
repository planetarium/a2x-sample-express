import 'dotenv/config';
import express from 'express';
import {
  LlmAgent,
  InMemoryRunner,
  AgentExecutor,
  StreamingMode,
  InMemoryTaskStore,
  A2XAgent,
  DefaultRequestHandler,
  createSSEStream,
} from '@a2x/sdk';
import type {
  TaskStatusUpdateEvent,
  TaskArtifactUpdateEvent,
  RequestContext,
} from '@a2x/sdk';
import { GoogleProvider } from '@a2x/sdk/google';

// ─── 1. Define the agent ───

const agent = new LlmAgent({
  name: 'general-assistant',
  description: 'A general-purpose AI assistant powered by Google Gemini.',
  provider: new GoogleProvider({
    model: 'gemini-2.5-flash',
    apiKey: process.env.GOOGLE_API_KEY!,
  }),
  instruction: [
    'You are a helpful, general-purpose AI assistant.',
    'Respond accurately and politely to user queries.',
    'Support multiple languages — reply in the language the user uses.',
    'If you are unsure about something, say so honestly.',
  ].join('\n'),
});

// ─── 2. Wire up a2x runtime ───

const runner = new InMemoryRunner({ agent, appName: agent.name });
const agentExecutor = new AgentExecutor({
  runner,
  runConfig: { streamingMode: StreamingMode.SSE },
});
const taskStore = new InMemoryTaskStore();
const a2xAgent = new A2XAgent({
  taskStore,
  executor: agentExecutor,
  protocolVersion: '1.0',
});

const BASE_URL = process.env.BASE_URL || 'http://localhost:4000';
a2xAgent.setDefaultUrl(`${BASE_URL}/a2a`);
a2xAgent.addSkill({
  id: 'general-chat',
  name: 'General Chat',
  description:
    'Answer general questions, assist with tasks, and have natural conversations.',
  tags: ['chat', 'general'],
  examples: ['Hello, how are you?', 'Explain quantum computing in simple terms.'],
});

const handler = new DefaultRequestHandler(a2xAgent);

// ─── 3. Express app ───

const app = express();
app.use(express.json());

// Health check
app.get('/healthz', (_req, res) => {
  res.json({ status: 'ok' });
});

// Agent Card
app.get('/.well-known/agent.json', (_req, res) => {
  try {
    const card = handler.getAgentCard();
    res.json(card);
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal error',
    });
  }
});

// JSON-RPC endpoint
app.post('/a2a', async (req, res) => {
  const context: RequestContext = {
    headers: req.headers as Record<string, string | string[] | undefined>,
    query: req.query as Record<string, string | string[] | undefined>,
  };

  try {
    const result = await handler.handle(req.body, context);

    // Streaming response (message/stream)
    if (result && typeof result === 'object' && Symbol.asyncIterator in result) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const stream = createSSEStream(
        result as AsyncGenerator<TaskStatusUpdateEvent | TaskArtifactUpdateEvent>,
      );
      const reader = stream.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(
            typeof value === 'string' ? value : new TextDecoder().decode(value),
          );
        }
      } catch (error) {
        const errorData = JSON.stringify({
          error: error instanceof Error ? error.message : 'Internal error',
        });
        res.write(`event: error\ndata: ${errorData}\n\n`);
      }
      res.end();
      return;
    }

    // Standard JSON-RPC response (message/send, tasks/get, tasks/cancel)
    res.json(result);
  } catch {
    res.status(400).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error' },
    });
  }
});

// ─── 4. Start server ───

const PORT = Number(process.env.PORT) || 4000;

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  console.log(`  Agent card: http://localhost:${PORT}/.well-known/agent.json`);
  console.log(`  JSON-RPC:   POST http://localhost:${PORT}/a2a`);
  console.log(`  Health:     http://localhost:${PORT}/healthz`);
});
