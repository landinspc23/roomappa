import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fetch from 'node-fetch';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// ─── CORS: allow any origin (fine for a personal/public app) ─────────────────
app.use(cors());
app.use(express.json());

// ─── Serve the frontend HTML as root ─────────────────────────────────────────
app.use(express.static(join(__dirname, 'public')));

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ ok: true }));

// ─── Main AI endpoint ─────────────────────────────────────────────────────────
app.post('/analyze', upload.fields([
  { name: 'dream', maxCount: 1 },
  { name: 'current', maxCount: 1 }
]), async (req, res) => {

  const GEMINI_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_KEY) {
    return res.status(500).json({ error: 'Server is missing GEMINI_API_KEY environment variable.' });
  }

  const dreamFile   = req.files?.dream?.[0];
  const currentFile = req.files?.current?.[0];
  if (!dreamFile || !currentFile) {
    return res.status(400).json({ error: 'Both images are required.' });
  }

  const { budget = 'low', size = 'small', aesthetic = 'modern' } = req.body;

  const budgetMap = { low: '$10–$80', medium: '$80–$250', premium: '$250+' };
  const sizeMap   = {
    small:  'small room — prefer compact items under 48" wide',
    medium: 'medium room',
    large:  'large/open room'
  };
  const budgetStr = budgetMap[budget] || '$10–$80';
  const sizeStr   = sizeMap[size]     || 'small room';

  const dreamB64   = dreamFile.buffer.toString('base64');
  const currentB64 = currentFile.buffer.toString('base64');
  const dreamMime   = dreamFile.mimetype   || 'image/jpeg';
  const currentMime = currentFile.mimetype || 'image/jpeg';

  const prompt = `You are RoomAI, an expert interior design AI. The user has provided two room photos.

IMAGE 1: Their DREAM ROOM — the aesthetic, mood, and style they want to achieve.
IMAGE 2: Their CURRENT ROOM — their actual space as it looks today.

Visually analyze both rooms in detail, then recommend exactly 6 specific products that will help transform the current room to match the dream room's aesthetic.

User preferences:
- Budget per item: ${budgetStr}
- Room size: ${sizeStr}
- Target aesthetic/style: ${aesthetic}

ANALYSIS INSTRUCTIONS:
1. Dream room: identify dominant color palette, furniture style, lighting, textures, key decor, overall mood.
2. Current room: identify what is missing compared to the dream room.
3. Recommend 6 products that bridge the gap — use varied categories (rug, lamp, pillow, wall art, curtain, plant, side table, mirror, blanket, vase, shelf, candle, etc). Do NOT repeat a category.

PRODUCT RULES:
- Specific descriptive names (e.g. "Jute Braided Round Area Rug 5ft" not just "rug")
- Prices within ${budgetStr}
- Items sized for a ${sizeStr}
- Match the ${aesthetic} aesthetic
- amazonUrl: real Amazon search URL → https://www.amazon.com/s?k=specific+keywords (4-6 keywords)
- imageSearch: vivid 5-8 word visual description for finding a photo (e.g. "cozy chunky knit cream throw blanket")

Respond ONLY with this JSON — no extra text:

{
  "analysis": "2-3 sentences: what makes the dream room special and what 3-4 things the current room needs",
  "products": [
    {
      "name": "Descriptive Product Name",
      "category": "Rug / Lamp / Pillow / Art / Curtains / Plant / Table / Mirror / Shelf / Blanket / Vase / Candle",
      "price": "$XX",
      "why": "One sentence connecting this product to the visual gap between the two rooms",
      "amazonUrl": "https://www.amazon.com/s?k=keywords+here",
      "imageSearch": "vivid 5-8 word visual description",
      "emoji": "single emoji"
    }
  ]
}`;

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { inlineData: { mimeType: dreamMime,   data: dreamB64   } },
              { inlineData: { mimeType: currentMime, data: currentB64 } },
              { text: prompt }
            ]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json'
          }
        })
      }
    );

    if (!geminiRes.ok) {
      const errBody = await geminiRes.json().catch(() => ({}));
      const msg = errBody.error?.message || `Gemini error ${geminiRes.status}`;
      return res.status(502).json({ error: msg });
    }

    const geminiData = await geminiRes.json();
    const rawText = geminiData.candidates?.[0]?.content?.parts
      ?.filter(p => p.text)?.map(p => p.text)?.join('') || '';

    if (!rawText) return res.status(502).json({ error: 'Gemini returned an empty response.' });

    const clean = rawText.replace(/```json|```/gi, '').trim();
    const jsonMatch = clean.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(502).json({ error: 'Could not parse AI response.' });

    const parsed = JSON.parse(jsonMatch[0]);
    if (!parsed.products?.length) return res.status(502).json({ error: 'No products returned.' });

    res.json(parsed);

  } catch (err) {
    console.error('Analyze error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`RoomAI server running on port ${PORT}`));
