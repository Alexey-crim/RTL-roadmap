import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type MarketNewsTopic = 'all' | 'yadro_riscv' | 'hiring_salaries' | 'eda_tools';

interface GroundedMarketItem {
  title: string;
  category: string;
  dateLabel: string;
  summary: string;
  honestTakeaway: string;
}

interface GroundedSource {
  title: string;
  url: string;
}

interface MarketNewsResponse {
  topic: MarketNewsTopic;
  updatedAtIso: string;
  summary: string;
  items: GroundedMarketItem[];
  sources: GroundedSource[];
  cached: boolean;
}

const ALLOWED_TOPICS: Record<MarketNewsTopic, string> = {
  all: 'Российский рынок микроэлектроники, RTL/ASIC/FPGA разработки, YADRO, Syntacore, RISC-V, стажировки YADRO Импульс, Школа синтеза цифровых схем, зарплаты и найм джунов и мидлов в 2025–2026 году',
  yadro_riscv: 'Новости YADRO, Syntacore, RISC-V в России, процессоры SCR1-SCR9, Байкал Электроникс, АО ПК Элвис, Микрон, НИИЭТ за 2025–2026 год',
  hiring_salaries: 'Найм и зарплаты RTL, ASIC, FPGA, DV/UVM инженеров в России (Москва, СПб), дефицит кадров в микроэлектронике, стажировки YADRO Импульс и Школа синтеза цифровых схем в 2025–2026 году',
  eda_tools: 'Отечественные и открытые САПР / EDA инструменты для RTL и ASIC (Vulkan EDA, OpenLane, Yosys, Verilator, cocotb, UVM), реальные требования к стеку STA/SDC и Python/Tcl в 2025–2026 году',
};

const CACHE_TTL_MS = 5 * 60 * 1000;
const MIN_REFRESH_INTERVAL_MS = 15 * 1000;

const newsCache = new Map<MarketNewsTopic, { expiresAt: number; payload: MarketNewsResponse }>();
let lastLiveCallAt = 0;

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function parseJsonPayload(rawText: string): {
  summary: string;
  items: GroundedMarketItem[];
} | null {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  try {
    const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as {
      summary?: unknown;
      items?: unknown;
    };

    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items: GroundedMarketItem[] = rawItems
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const obj = entry as Record<string, unknown>;
        const title = sanitizeText(obj.title, 180);
        const summary = sanitizeText(obj.summary, 420);
        if (!title || !summary) return null;
        return {
          title,
          category: sanitizeText(obj.category, 60) || 'Рынок RTL',
          dateLabel: sanitizeText(obj.dateLabel, 40) || '2025–2026',
          summary,
          honestTakeaway:
            sanitizeText(obj.honestTakeaway, 320) ||
            'Учитывайте этот фактор при планировании стажировки и откликов.',
        };
      })
      .filter((item): item is GroundedMarketItem => item !== null)
      .slice(0, 6);

    const summary =
      sanitizeText(parsed.summary, 500) ||
      'Свежая сводка по российскому и мировому рынку RTL, RISC-V и микроэлектроники.';

    if (items.length === 0) return null;
    return { summary, items };
  } catch {
    return null;
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/market-news', async (req, res) => {
    const rawTopic = typeof req.body?.topic === 'string' ? req.body.topic : 'all';
    const topic: MarketNewsTopic =
      rawTopic === 'yadro_riscv' ||
      rawTopic === 'hiring_salaries' ||
      rawTopic === 'eda_tools'
        ? rawTopic
        : 'all';
    const forceRefresh = req.body?.forceRefresh === true;

    const now = Date.now();
    const cachedEntry = newsCache.get(topic);
    if (!forceRefresh && cachedEntry && cachedEntry.expiresAt > now) {
      res.json({ ...cachedEntry.payload, cached: true });
      return;
    }

    if (forceRefresh && now - lastLiveCallAt < MIN_REFRESH_INTERVAL_MS && cachedEntry) {
      res.json({ ...cachedEntry.payload, cached: true });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Серверная переменная GEMINI_API_KEY не настроена. Показывается проверенная базовая сводка рынка.',
      });
      return;
    }

    try {
      lastLiveCallAt = now;
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const topicPrompt = ALLOWED_TOPICS[topic];
      const prompt = [
        `Найди актуальные факты и новости за 2025–2026 годы по теме: ${topicPrompt}.`,
        'Собери 5 конкретных, проверяемых рыночных сигналов и новостей без воды и без маркетингового оптимизма.',
        'Для каждой новости добавь короткий честный вывод ("honestTakeaway") для кандидата, который готовится к стажировке или позиции Junior RTL/ASIC/FPGA.',
        'Верни ответ строго в виде JSON-объекта (можно внутри блока ```json ... ```) следующей структуры:',
        '{',
        '  "summary": "2 предложения: честный вывод по текущей конъюнктуре рынка прямо сейчас",',
        '  "items": [',
        '    {',
        '      "title": "Короткий фактологичный заголовок",',
        '      "category": "YADRO / Syntacore | Найм и стажировки | Рынок РФ и RISC-V | Инструменты EDA",',
        '      "dateLabel": "Месяц и год (например, Весна 2026 или 2025–2026)",',
        '      "summary": "2–3 предложения с конкретными фактами, компаниями и цифрами из найденных источников.",',
        '      "honestTakeaway": "1–2 предложения: что это реально значит для соискателя Junior RTL без иллюзий."',
        '    }',
        '  ]',
        '}',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            'Ты строгий инженерный аналитик рынка микроэлектроники и RTL/ASIC/FPGA в России и мире. Опирайся только на найденные факты, пиши по-русски, избегай маркетинговых лозунгов, честно отмечай пороги входа и ограничения для джунов.',
        },
      });

      const rawText = response.text || '';
      const parsed = parseJsonPayload(rawText);
      if (!parsed) {
        res.status(502).json({
          error:
            'Не удалось разобрать структуру ответа поисковой сводки. Попробуйте повторить запрос чуть позже.',
        });
        return;
      }

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUrls = new Set<string>();
      const sources: GroundedSource[] = [];

      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (typeof uri === 'string' && isSafeHttpUrl(uri) && !seenUrls.has(uri)) {
          seenUrls.add(uri);
          sources.push({
            url: uri,
            title: sanitizeText(title, 120) || new URL(uri).hostname,
          });
        }
        if (sources.length >= 8) break;
      }

      const payload: MarketNewsResponse = {
        topic,
        updatedAtIso: new Date().toISOString(),
        summary: parsed.summary,
        items: parsed.items,
        sources,
        cached: false,
      };

      newsCache.set(topic, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        payload,
      });

      res.json(payload);
    } catch (error) {
      console.error('Market news live fetch failed:', error);
      res.status(502).json({
        error:
          'Не удалось загрузить свежие новости из сети прямо сейчас. Ниже остаётся проверенная базовая сводка.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`YADRO RTL Roadmap server listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
