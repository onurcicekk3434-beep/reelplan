export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.status(405).json({ message: "Method not allowed" });
    return;
  }

  const input = typeof request.body === "string" ? JSON.parse(request.body || "{}") : request.body || {};
  const validation = validateInput(input);
  if (!validation.ok) {
    response.status(400).json({ message: validation.message });
    return;
  }

  try {
    const prompt = buildPrompt(input);
    const plan = process.env.GEMINI_API_KEY
      ? await generateWithGemini(prompt)
      : await generateWithOpenAI(prompt);

    response.status(200).json(normalizePlan(plan));
  } catch (error) {
    response.status(error.status || 500).json({
      message: error.message || "AI plan üretimi başarısız oldu."
    });
  }
}

function validateInput(input) {
  const brief = String(input.brief || "").trim();
  const letters = brief.match(/[\p{L}\p{N}]/gu) || [];
  const words = brief.match(/[\p{L}\p{N}]{3,}/gu) || [];

  if (letters.length < 8 || words.length < 2) {
    return {
      ok: false,
      message: "Ana konu gerçek bir açıklama olmalı. Nokta, tek kelime veya boş karakterle plan üretilmez."
    };
  }

  return { ok: true };
}

async function generateWithGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw configuredError();

  const apiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }]
        }
      ],
      generationConfig: {
        temperature: 0.75,
        responseMimeType: "application/json"
      }
    })
  });

  const data = await apiResponse.json().catch(() => ({}));
  if (!apiResponse.ok) {
    throw apiError(apiResponse.status, data?.error?.message || "Gemini API hata verdi.");
  }

  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
  return parseJson(text);
}

async function generateWithOpenAI(prompt) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw configuredError();

  const apiResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${key}`
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-5.4-mini",
      input: prompt,
      text: {
        format: {
          type: "json_schema",
          name: "reel_plan",
          schema: planSchema(),
          strict: true
        }
      }
    })
  });

  const data = await apiResponse.json().catch(() => ({}));
  if (!apiResponse.ok) {
    throw apiError(apiResponse.status, data?.error?.message || "OpenAI API hata verdi.");
  }

  const text = data.output_text
    || data.output?.flatMap((item) => item.content || []).map((item) => item.text || "").join("")
    || "";

  return parseJson(text);
}

function buildPrompt(input) {
  return `
Sen profesyonel Türkçe Instagram Reels stratejistisin.

Kullanıcının girdisi:
- Sayfa adı: ${safe(input.pageName) || "Belirtilmedi"}
- Niş: ${safe(input.niche)}
- Hesap tonu: ${safe(input.tone)}
- Hedef kitle: ${safe(input.audience)}
- İçerik amacı: ${safe(input.goal)}
- Ana konu: ${safe(input.brief)}
- İstemediği tarz: ${safe(input.avoid) || "Belirtilmedi"}

Çok önemli kurallar:
1. Planı hazır şablon gibi yazma; ana konuya gerçekten bağlı üret.
2. Niş ile ana konu çelişirse ana konuyu merkeze al, nişi sadece format/üslup referansı yap.
3. Nokta, boşluk, rastgele karakter veya anlamsız girdi görürsen plan üretme.
4. Türkçe doğal olsun. Cringe, aşırı süslü, genel motivasyon cümleleri olmasın.
5. Her satır Instagram Reels'te gerçekten kullanılabilecek kadar somut olsun.
6. "Ekran Yazısı" videonun üstünde görünecek 3-8 kelimelik kısa metindir.
7. Hook ilk 2 saniyede izleyiciyi tutacak cümledir.
8. Caption en fazla 2 cümle olsun.
9. Story önerisi somut olsun: anket, soru kutusu, DM, iki seçenek gibi.
10. Video fikri somut çekim önerisi olsun; ana konu dışında alakasız obje/mekan yazma.

Sadece geçerli JSON döndür. Markdown, açıklama veya kod bloğu yazma.
JSON yapısı:
{
  "title": "string",
  "summary": "string",
  "metrics": {
    "focus": "string",
    "hook": "string",
    "story": "string"
  },
  "rows": [
    {
      "day": 1,
      "hook": "string",
      "screenText": "string",
      "caption": "string",
      "story": "string",
      "videoIdea": "string"
    }
  ]
}

Tam 30 satır üret. Günler 1'den 30'a kadar sıralı olsun.
`.trim();
}

function normalizePlan(plan) {
  if (!plan || !Array.isArray(plan.rows)) {
    throw apiError(502, "AI geçerli tablo döndürmedi.");
  }

  const rows = plan.rows.slice(0, 30).map((row, index) => ({
    day: Number(row.day || index + 1),
    hook: clean(row.hook),
    screenText: clean(row.screenText),
    caption: clean(row.caption),
    story: clean(row.story),
    videoIdea: clean(row.videoIdea)
  }));

  if (rows.length !== 30 || rows.some((row) => !row.hook || !row.screenText || !row.caption || !row.story || !row.videoIdea)) {
    throw apiError(502, "AI eksik tablo döndürdü. Tekrar dene.");
  }

  return {
    title: clean(plan.title) || "30 günlük içerik planı",
    summary: clean(plan.summary) || "AI planı hazırlandı.",
    metrics: {
      focus: clean(plan.metrics?.focus) || "İçerik ritmi",
      hook: clean(plan.metrics?.hook) || "İlk 2 saniye",
      story: clean(plan.metrics?.story) || "Story etkileşimi"
    },
    rows
  };
}

function planSchema() {
  return {
    type: "object",
    additionalProperties: false,
    required: ["title", "summary", "metrics", "rows"],
    properties: {
      title: { type: "string" },
      summary: { type: "string" },
      metrics: {
        type: "object",
        additionalProperties: false,
        required: ["focus", "hook", "story"],
        properties: {
          focus: { type: "string" },
          hook: { type: "string" },
          story: { type: "string" }
        }
      },
      rows: {
        type: "array",
        minItems: 30,
        maxItems: 30,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["day", "hook", "screenText", "caption", "story", "videoIdea"],
          properties: {
            day: { type: "number" },
            hook: { type: "string" },
            screenText: { type: "string" },
            caption: { type: "string" },
            story: { type: "string" },
            videoIdea: { type: "string" }
          }
        }
      }
    }
  };
}

function parseJson(text) {
  const raw = String(text || "").trim();
  if (!raw) throw apiError(502, "AI boş cevap döndürdü.");

  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  return JSON.parse(cleaned);
}

function safe(value) {
  return String(value || "").replace(/[<>]/g, "").slice(0, 1000);
}

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function configuredError() {
  return apiError(501, "AI bağlantısı yok. Vercel Environment Variables içine GEMINI_API_KEY veya OPENAI_API_KEY eklemen gerekiyor.");
}

function apiError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
