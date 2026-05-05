# ReelPlan Studio

Instagram sayfaları için gerçek AI ile 30 günlük Reels içerik takvimi üreten tek sayfalık araç.

## Ne yapar?

- Niş, hesap tonu, hedef kitle, içerik amacı ve ana konu alır.
- Backend üzerinden AI'a gider.
- 30 günlük tablo üretir: hook, ekran yazısı, caption, story ve video fikri.
- Nokta/boş/anlamsız konu girilirse plan üretmez.
- Tabloyu kopyalatır ve CSV indirir.

## Gerekli dosyalar

- `index.html`
- `styles.css`
- `app.js`
- `api/generate.js`

## Vercel kurulumu

Vercel projesinde `Settings > Environment Variables` bölümüne bunlardan birini ekle:

- `GEMINI_API_KEY`
- veya `OPENAI_API_KEY`

Gemini kullanırsan endpoint otomatik olarak `gemini-2.5-flash` ile çalışır. OpenAI kullanırsan varsayılan model `gpt-5.4-mini`; istersen ayrıca `OPENAI_MODEL` ekleyebilirsin.

Yerelde `file://` ile açarsan AI çalışmaz; çünkü `/api/generate` endpoint'i için Vercel gibi backend ortamı gerekir.
