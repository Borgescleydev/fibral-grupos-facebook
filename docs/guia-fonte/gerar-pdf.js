// Regera o PDF do guia. Uso:
//   PW=<caminho de node_modules/playwright-core> node gerar-pdf.js [saida.pdf] [pasta-para-pngs]
// Opcional: CHROME=<executável do Chromium/Chrome>. Os PNGs de conferência usam o pdftoppm (poppler-utils).
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const { chromium } = require(process.env.PW || "playwright-core");
const html = path.join(__dirname, "guia.html");
const saida = path.resolve(process.argv[2] || path.join(__dirname, "..", "guia-de-instalacao.pdf"));
const pngs = process.argv[3] && path.resolve(process.argv[3]);
(async () => {
  const exe = process.env.CHROME || process.env.HOME + "/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome";
  const b = await chromium.launch({ executablePath: fs.existsSync(exe) ? exe : undefined, args: ["--no-sandbox", "--allow-file-access-from-files"] });
  const p = await b.newPage({ viewport: { width: 794, height: 1123 } });
  await p.goto("file://" + html); await p.emulateMedia({ media: "print" });
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => 0))));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({
    // folga = distância entre o fim do conteúdo e o topo do rodapé (ou o fim da página, na capa)
    folga: [...document.querySelectorAll(".pg")].map((s, i) => { const pe = s.querySelector(".pe");
      const lim = pe ? pe.getBoundingClientRect().top : s.getBoundingClientRect().bottom;
      const fim = Math.max(...[...s.querySelectorAll("*")].filter(e => !e.closest(".pe")).map(e => e.getBoundingClientRect().bottom));
      return [i + 1, Math.round(lim - fim)]; }),
    fontes: [...document.fonts].map(f => f.family + " " + f.weight + ": " + f.status),
    imgsQuebradas: [...document.images].filter(i => !i.naturalWidth).map(i => i.src) }));
  console.log("folga inferior por página (px):", JSON.stringify(r.folga));
  console.log("fontes:", r.fontes.join(" | ")); console.log("imagens quebradas:", JSON.stringify(r.imgsQuebradas));
  await p.pdf({ path: saida, printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log("PDF:", saida);
  if (pngs) { fs.mkdirSync(pngs, { recursive: true }); execFileSync("pdftoppm", ["-png", "-r", "110", saida, path.join(pngs, "pg")]); console.log("PNGs em", pngs); }
  if (r.folga.some(f => f[1] < 0) || r.imgsQuebradas.length) { console.error("ATENÇÃO: há página estourando ou imagem quebrada."); process.exit(2); }
})().catch(e => { console.error("FALHOU", e.message); process.exit(1); });
