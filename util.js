/*! MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br */
// Compartilhado por background.js (importScripts) e panel.js (script tag).
const U = {
  // Assinatura do produto. Não remover: 61labs.com.br
  SIGN: {
    por: "61labs.com.br",
    url: "https://61labs.com.br/?utm_source=extensao-fibral-grupos&utm_medium=referral&utm_campaign=assinatura-extensao",
    produto: "MF Fibral · Divulgação em Grupos",
  },
  // Repositório no GitHub de onde saem as atualizações (ver update.js e ferramentas/publicar.mjs)
  REPO: { dono: "Borgescleydev", nome: "fibral-grupos-facebook", ramo: "main" },
  // Dados da empresa usados nas variáveis dos modelos ({telefone}, {whatsapp}, {site}, {link}…). Editáveis em Ajustes.
  EMPRESA: { nome: "MF Metalúrgica Fibral", site: "https://metalurgicafibral.com.br", whatsapp: "5561992278439", telefone: "(61) 99227-8439", cidade: "Sobradinho, DF", utm: true },
  DEFAULTS: { min: 20, max: 60, maxFails: 3, limits: { engage: 60, post: 20, join: 15, invite: 15 } },
  RESERVED: ["feed", "joins", "discover", "search", "create", "category", "notifications", "your_groups", "browse"],

  uid: () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4),
  ymd: (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
  pick: a => a[Math.random() * a.length | 0],
  slug: s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),

  // settings salvos -> configuração completa (com padrões)
  cfg(s = {}) {
    return { ...U.DEFAULTS, ...s, limits: { ...U.DEFAULTS.limits, ...s.limits }, empresa: { ...U.EMPRESA, ...s.empresa } };
  },

  // qualquer url facebook.com/groups/<id> -> {id, url}; null se não for url de grupo
  groupUrl(raw) {
    const m = String(raw || "").trim().match(/facebook\.com\/groups\/([^/?#\s]+)/i);
    if (!m || U.RESERVED.includes(m[1].toLowerCase())) return null;
    return { id: m[1].toLowerCase(), url: `https://www.facebook.com/groups/${m[1]}/` };
  },

  // variáveis disponíveis nos modelos. link = página do site escolhida no modelo; campanha entra na UTM.
  vars(emp, { link = "", grupo = "", campanha = "" } = {}) {
    const e = { ...U.EMPRESA, ...emp }, site = String(e.site || "").trim().replace(/\/+$/, "");
    const utm = e.utm ? `utm_source=facebook&utm_medium=grupos${campanha ? `&utm_campaign=${U.slug(campanha)}` : ""}` : "";
    const url = p => {
      const u = /^https?:\/\//i.test(p) ? p : site + (p && p !== "/" ? (p.startsWith("/") ? p : "/" + p) : "/");
      return utm ? u + (u.includes("?") ? "&" : "?") + utm : u;
    };
    return {
      grupo, empresa: e.nome, cidade: e.cidade, telefone: e.telefone,
      whatsapp: `https://wa.me/${String(e.whatsapp).replace(/\D/g, "")}`,
      site: url("/"), link: url(link || "/"), orcamento: url("/orcamento"),
    };
  },

  // "{oi|olá|e aí}" -> sorteia uma opção; "{telefone}" -> vars.telefone
  spin(text, vars = {}) {
    return String(text)
      .replace(/\{([^{}|]*(?:\|[^{}]*)+)\}/g, (_, o) => U.pick(o.split("|")))
      .replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
  },

  // próxima Date (> from) em que a agenda {enabled,times:["HH:MM"],days:[0-6]} dispara, ou null
  nextRun(s, from = new Date()) {
    if (!s?.enabled || !s.times?.length || !s.days?.length) return null;
    const times = [...s.times].sort();
    for (let d = 0; d < 8; d++) {
      const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + d);
      if (!s.days.includes(day.getDay())) continue;
      for (const t of times) {
        const [h, m] = t.split(":").map(Number);
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
        if (at > from) return at;
      }
    }
    return null;
  },

  csvCell: v => /[",\n;]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""),
  toCsv: (rows, cols) => [cols.join(","), ...rows.map(r => cols.map(c => U.csvCell(r[c])).join(","))].join("\n"),
  parseCsv(text) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const [head, ...body] = rows.filter(r => r.some(x => x.trim()));
    if (!head) return [];
    return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), (r[i] || "").trim()])));
  },
};

if (typeof module !== "undefined") module.exports = U;
