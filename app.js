const form = document.querySelector("#plannerForm");
const sampleButton = document.querySelector("#sampleButton");
const resetButton = document.querySelector("#resetButton");
const copyButton = document.querySelector("#copyButton");
const downloadButton = document.querySelector("#downloadButton");
const generateButton = document.querySelector(".primary-button");
const loadingState = document.querySelector("#loadingState");
const loadingText = document.querySelector("#loadingText");

const fields = {
  pageName: document.querySelector("#pageName"),
  niche: document.querySelector("#niche"),
  tone: document.querySelector("#tone"),
  audience: document.querySelector("#audience"),
  goal: document.querySelector("#goal"),
  brief: document.querySelector("#brief"),
  avoid: document.querySelector("#avoid")
};

const output = {
  planTitle: document.querySelector("#planTitle"),
  planSummary: document.querySelector("#planSummary"),
  focusMetric: document.querySelector("#focusMetric"),
  hookMetric: document.querySelector("#hookMetric"),
  storyMetric: document.querySelector("#storyMetric"),
  planBody: document.querySelector("#planBody")
};

const options = {
  niche: [
    ["motivation", "Disiplin / Motivasyon"],
    ["philosophy", "Felsefe / Yalnızlık"],
    ["islamic", "İslami Huzur"],
    ["fitness", "Fitness / Dönüşüm"],
    ["beauty", "Güzellik / Bakım"],
    ["realEstate", "Emlak / Gayrimenkul"],
    ["ecommerce", "E-ticaret / Ürün"],
    ["personalBrand", "Kişisel Marka"]
  ],
  tone: [
    ["premium", "Premium / Net"],
    ["calm", "Sakin / Olgun"],
    ["sharp", "Sert / Direkt"],
    ["dark", "Karanlık / Sinematik"],
    ["warm", "Samimi / Yakın"]
  ],
  audience: [
    ["young", "Gençler"],
    ["students", "Öğrenciler"],
    ["entrepreneurs", "Girişimciler"],
    ["women", "Kadın kitle"],
    ["men", "Erkek kitle"],
    ["localBusiness", "Küçük işletmeler"],
    ["general", "Genel kitle"]
  ],
  goal: [
    ["followers", "Takipçi kazanmak"],
    ["comments", "Yorum almak"],
    ["trust", "Güven oluşturmak"],
    ["sales", "Satışa hazırlamak"],
    ["revive", "Sayfayı canlandırmak"]
  ]
};

let currentPlan = [];
let loadingTimer = null;

function addOptions(select, items, placeholder) {
  select.innerHTML = "";
  const first = document.createElement("option");
  first.value = "";
  first.textContent = placeholder;
  select.appendChild(first);

  items.forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
  });
}

function populateSelects() {
  addOptions(fields.niche, options.niche, "Niş seç");
  addOptions(fields.tone, options.tone, "Ton seç");
  addOptions(fields.audience, options.audience, "Hedef kitle seç");
  addOptions(fields.goal, options.goal, "Amaç seç");

  fields.niche.value = "philosophy";
  fields.tone.value = "premium";
  fields.audience.value = "general";
  fields.goal.value = "followers";
}

function collectInput() {
  return {
    pageName: fields.pageName.value.trim(),
    niche: labelFor("niche", fields.niche.value),
    tone: labelFor("tone", fields.tone.value),
    audience: labelFor("audience", fields.audience.value),
    goal: labelFor("goal", fields.goal.value),
    brief: fields.brief.value.trim(),
    avoid: fields.avoid.value.trim()
  };
}

function labelFor(group, value) {
  return options[group].find(([key]) => key === value)?.[1] || value;
}

function isMeaningfulBrief(value) {
  const text = String(value || "").trim();
  const letters = text.match(/[\p{L}\p{N}]/gu) || [];
  const words = text.match(/[\p{L}\p{N}]{3,}/gu) || [];
  return letters.length >= 8 && words.length >= 2;
}

async function requestPlan(input) {
  setLoading(true, "AI ana konuyu okuyor...");
  await wait(260);
  setLoading(true, "Niş, ton ve hedef kitleyle strateji kuruluyor...");

  let response;
  try {
    response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input)
    });
  } catch {
    throw new Error("AI endpoint'ine ulaşılamadı. Siteyi Vercel üzerinden açtığından ve deploy'un tamamlandığından emin ol.");
  }

  const raw = await response.text();
  const payload = parsePayload(raw);
  if (!response.ok) {
    throw new Error(payload.message || readableHttpError(response.status, raw));
  }

  return payload;
}

function parsePayload(raw) {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readableHttpError(status, raw) {
  if (status === 401) {
    return "AI endpoint 401 yetki hatası verdi. Vercel'de deployment protection / authentication açıksa kapat veya API route'a erişimi public yap.";
  }
  if (status === 404) {
    return "AI endpoint bulunamadı. GitHub/Vercel deploy içinde api/generate.js dosyası yok veya henüz redeploy edilmedi.";
  }
  if (status === 500) {
    return "AI endpoint sunucuda hata verdi. Vercel Logs bölümünden /api/generate hatasını kontrol et.";
  }
  if (raw && raw.trim().startsWith("<")) {
    return `AI endpoint JSON yerine HTML döndürdü. HTTP ${status}. Vercel route/deploy ayarını kontrol et.`;
  }
  return `AI plan üretimi başarısız oldu. HTTP ${status}.`;
}

function renderPlan(plan) {
  currentPlan = Array.isArray(plan.rows) ? plan.rows : [];
  output.planTitle.textContent = plan.title || "30 günlük içerik planı";
  output.planSummary.textContent = plan.summary || "AI planı hazırlandı.";
  output.focusMetric.textContent = plan.metrics?.focus || "--";
  output.hookMetric.textContent = plan.metrics?.hook || "--";
  output.storyMetric.textContent = plan.metrics?.story || "--";

  output.planBody.innerHTML = "";
  currentPlan.forEach((row, index) => {
    const tr = document.createElement("tr");
    [
      `Gün ${row.day || index + 1}`,
      row.hook,
      row.screenText,
      row.caption,
      row.story,
      row.videoIdea
    ].forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value || "";
      tr.appendChild(td);
    });
    output.planBody.appendChild(tr);
  });

  copyButton.disabled = currentPlan.length === 0;
  downloadButton.disabled = currentPlan.length === 0;
}

function renderError(message) {
  output.planTitle.textContent = "Plan üretilemedi.";
  output.planSummary.textContent = message;
  output.focusMetric.textContent = "--";
  output.hookMetric.textContent = "--";
  output.storyMetric.textContent = "--";
  output.planBody.innerHTML = `<tr><td colspan="6">${escapeHtml(message)}</td></tr>`;
  copyButton.disabled = true;
  downloadButton.disabled = true;
}

function setLoading(isLoading, text = "") {
  clearTimeout(loadingTimer);
  loadingState.hidden = !isLoading;
  loadingText.textContent = text;
  generateButton.disabled = isLoading;
  generateButton.textContent = isLoading ? "AI Plan Hazırlıyor..." : "30 İçerik Fikri Üret";

  if (isLoading) {
    loadingTimer = setTimeout(() => {
      loadingText.textContent = "Çıktı tablo formatına düzenleniyor...";
    }, 1400);
  }
}

function resetOutput() {
  currentPlan = [];
  output.planTitle.textContent = "Plan hazır değil.";
  output.planSummary.textContent = "Niş, ton ve hedef kitleyi seç; tablo tek tıkla oluşsun.";
  output.focusMetric.textContent = "--";
  output.hookMetric.textContent = "--";
  output.storyMetric.textContent = "--";
  output.planBody.innerHTML = '<tr><td colspan="6">Plan oluşturulunca 30 günlük tablo burada görünecek.</td></tr>';
  copyButton.disabled = true;
  downloadButton.disabled = true;
  setLoading(false);
}

function planToText(plan) {
  const header = ["Gün", "Hook", "Ekran Yazısı", "Caption", "Story", "Video Fikri"];
  const rows = plan.map((row, index) => [
    `Gün ${row.day || index + 1}`,
    row.hook,
    row.screenText,
    row.caption,
    row.story,
    row.videoIdea
  ]);
  return [header, ...rows].map((row) => row.join("\t")).join("\n");
}

function planToCsv(plan) {
  const header = ["Gün", "Hook", "Ekran Yazısı", "Caption", "Story", "Video Fikri"];
  const rows = plan.map((row, index) => [
    `Gün ${row.day || index + 1}`,
    row.hook,
    row.screenText,
    row.caption,
    row.story,
    row.videoIdea
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function csvCell(value) {
  return `"${String(value || "").replace(/"/g, '""')}"`;
}

function downloadCsv() {
  const blob = new Blob([`\ufeff${planToCsv(currentPlan)}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "reelplan-ai-30-gunluk-icerik-takvimi.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = collectInput();

  if (!isMeaningfulBrief(input.brief)) {
    renderError("Ana konu gerçek bir açıklama olmalı. Nokta, tek kelime veya boş karakterle plan üretilmez.");
    fields.brief.focus();
    return;
  }

  try {
    const plan = await requestPlan(input);
    renderPlan(plan);
  } catch (error) {
    renderError(error.message);
  } finally {
    setLoading(false);
  }
});

sampleButton.addEventListener("click", () => {
  fields.pageName.value = "Felsefi Zihin";
  fields.niche.value = "philosophy";
  fields.tone.value = "dark";
  fields.audience.value = "young";
  fields.goal.value = "followers";
  fields.brief.value = "gece yalnızlığı, sessizlik, kırgınlık, iç hesaplaşma ve kısa felsefi Reels sözleri";
  fields.avoid.value = "uzun caption, yapay motivasyon, aşırı süslü sözler";
});

resetButton.addEventListener("click", () => {
  form.reset();
  fields.niche.value = "philosophy";
  fields.tone.value = "premium";
  fields.audience.value = "general";
  fields.goal.value = "followers";
  resetOutput();
});

copyButton.addEventListener("click", async () => {
  if (!currentPlan.length) return;
  const text = planToText(currentPlan);
  try {
    await navigator.clipboard.writeText(text);
    copyButton.textContent = "Kopyalandı";
    setTimeout(() => {
      copyButton.textContent = "Tabloyu Kopyala";
    }, 1500);
  } catch {
    window.prompt("Tabloyu kopyala:", text);
  }
});

downloadButton.addEventListener("click", () => {
  if (currentPlan.length) downloadCsv();
});

populateSelects();
