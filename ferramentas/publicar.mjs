#!/usr/bin/env node
// MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br
// Publica uma versão nova no GitHub. As extensões instaladas avisam "nova versão" e atualizam com um clique.
//
//   node ferramentas/publicar.mjs 1.1.0 "Filtro de tipo de entrada na busca" "Correção no agendamento"
//   node ferramentas/publicar.mjs 1.1.0 "..." --sem-push     (só prepara os arquivos e o commit, não envia)
//
// O que faz: grava a versão no manifest.json, registra as novidades em NOVIDADES.md, gera atualizacao.json
// (lista de arquivos com sha256), cria o commit e a tag vX.Y.Z e envia para o GitHub.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2), push = !args.includes("--sem-push");
const [versao, ...novidades] = args.filter(a => !a.startsWith("--"));
const sair = m => { console.error("Erro: " + m); process.exit(1); };
const git = (...a) => execFileSync("git", a, { cwd: RAIZ, encoding: "utf8" }).trim();
if (!/^\d+\.\d+\.\d+$/.test(versao || "")) sair('informe a versão, ex.: node ferramentas/publicar.mjs 1.1.0 "o que mudou"');
if (!novidades.length) sair("descreva pelo menos uma novidade (é o texto que aparece para quem vai atualizar)");

const manifest = JSON.parse(readFileSync(join(RAIZ, "manifest.json"), "utf8"));
const num = v => v.split(".").map(Number).reduce((a, n) => a * 1000 + n, 0);
if (num(versao) < num(manifest.version)) sair(`a versão ${versao} é menor que a atual (${manifest.version})`);
if (git("tag", "-l", `v${versao}`)) sair(`a tag v${versao} já existe`);

// só o que a extensão usa vai para a lista (ferramentas/ e documentação ficam de fora)
const PASTAS = ["fontes", "icones", "midia"], SOLTOS = /^(manifest\.json|panel\.html|panel\.css|[\w-]+\.js)$/;
const andar = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? andar(p) : [p]; });
const lista = [...readdirSync(RAIZ).filter(n => SOLTOS.test(n)).map(n => join(RAIZ, n)), ...PASTAS.flatMap(p => existsSync(join(RAIZ, p)) ? andar(join(RAIZ, p)) : [])];

manifest.version = versao;
writeFileSync(join(RAIZ, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
const data = new Date().toISOString().slice(0, 10);
const hist = existsSync(join(RAIZ, "NOVIDADES.md")) ? readFileSync(join(RAIZ, "NOVIDADES.md"), "utf8").replace(/^# .*\n+/, "") : "";
writeFileSync(join(RAIZ, "NOVIDADES.md"), `# Novidades\n\n## ${versao} · ${data}\n\n${novidades.map(n => `- ${n}`).join("\n")}\n\n${hist}`.trimEnd() + "\n");

const arquivos = lista.map(p => { const b = readFileSync(p); return { caminho: relative(RAIZ, p).split("\\").join("/"), sha256: createHash("sha256").update(b).digest("hex"), bytes: b.length }; })
  .sort((a, b) => a.caminho.localeCompare(b.caminho));
writeFileSync(join(RAIZ, "atualizacao.json"), JSON.stringify({ assinatura: "61labs.com.br", versao, ref: `v${versao}`, data, novidades, arquivos }, null, 2) + "\n");

git("add", "-A");
git("commit", "-m", `v${versao}\n\n${novidades.map(n => `- ${n}`).join("\n")}`);
git("tag", `v${versao}`);
console.log(`Versão ${versao} preparada: ${arquivos.length} arquivos, tag v${versao}.`);
if (push) { git("push", "origin", "HEAD", `v${versao}`); console.log("Enviado para o GitHub. As extensões instaladas avisam a nova versão em até 6 horas (ou em Ajustes › Verificar agora)."); }
else console.log(`Nada foi enviado. Para publicar: git push origin HEAD v${versao}`);
