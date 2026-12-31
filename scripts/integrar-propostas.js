// Junta propostas de gêneros e discos (JSON no formato do brief de pesquisa) aos dados do site:
//   gêneros novos            → data/generos/generos.json
//   discos "wikipedia"       → data/charts/mu/tracklore-selecao.json (com "fonte" = artigo do gênero)
//   discos "chart:<id>"      → data/charts/mu/<id>.json (chart transcrito, status "revisar")
// Não cria fichas: depois rode criar-fichas.js e o resto do pipeline.
// Uso: node scripts/integrar-propostas.js <proposta.json>... [--mostrar]
const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..");
const ARQ_GEN = path.join(RAIZ, "data", "generos", "generos.json");
const PASTA = path.join(RAIZ, "data", "charts", "mu");
const ARQ_SEL = path.join(PASTA, "tracklore-selecao.json");
const INDICE = path.join(RAIZ, "data", "charts", "mu-essential-charts.json");
const mostrar = process.argv.includes("--mostrar");
const arquivos = process.argv.slice(2).filter((a) => !a.startsWith("--"));

const ler = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const gravar = (f, d) => !mostrar && fs.writeFileSync(f, JSON.stringify(d, null, 2) + "\n");
const generos = ler(ARQ_GEN);
const ids = new Set(generos.map((g) => g.id));
const sel = ler(ARQ_SEL);
const indice = ler(INDICE);
const charts = new Map();
const tituloWiki = (url) => decodeURIComponent(url.split("/wiki/")[1]).replace(/_/g, " ");

for (const arq of arquivos) {
  const p = ler(arq);
  for (const g of p.generos || []) {
    if (ids.has(g.id)) { console.log(`= gênero já existe: ${g.id}`); continue; }
    const novo = { id: g.id, nome: g.nome, pai: g.pai, mestre: false, decada: g.decada, origens: g.origens || [] };
    if (g.pais) novo.pais = g.pais;
    novo.fontes = [g.wikiEn || g.wikiPt].filter(Boolean);
    if (!g.wikiEn && g.wikiPt) novo.resumoArtigo = `pt:${tituloWiki(g.wikiPt)}`;
    novo.similares = [];
    generos.push(novo); ids.add(g.id);
    console.log(`+ gênero ${g.id} (pai ${g.pai})`);
  }
  for (const d of p.albuns || []) {
    if (!d.id || !d.artista || !d.titulo || !d.genero) { console.log("! disco incompleto:", JSON.stringify(d)); continue; }
    if (d.metodo?.startsWith("chart:")) {
      const cid = d.metodo.slice(6);
      if (!charts.has(cid)) {
        const f = path.join(PASTA, `${cid}.json`);
        const info = (indice.charts || indice).find((c) => c.id === cid) || {};
        charts.set(cid, fs.existsSync(f) ? ler(f) : {
          id: cid, titulo: info.titulo || cid, indice: cid, generos: [d.genero],
          fonte: "https://4chanmusic.miraheze.org/wiki/Essential_Charts", imagem: info.imagemLocal || null,
          transcricao: { data: new Date().toISOString().slice(0, 10), metodo: "seleção dos discos do chart por gênero; \"pos\" é a posição no chart", status: "revisar", parcial: true },
          albuns: [],
        });
      }
      const c = charts.get(cid);
      if (c.albuns.some((x) => x.album === d.id)) continue;
      const item = { pos: String(d.pos ?? c.albuns.length + 1), artista: d.artista, titulo: d.titulo, ano: d.ano, album: d.id };
      if (!c.generos.includes(d.genero)) item.generos = [d.genero];
      c.albuns.push(item);
    } else {
      const ja = sel.albuns.find((x) => x.album === d.id);
      if (ja) { if (!ja.generos.includes(d.genero)) ja.generos.push(d.genero); continue; }
      const n = sel.albuns.filter((x) => x.pos.startsWith(`${d.genero}-`)).length + 1;
      sel.albuns.push({ pos: `${d.genero}-${n}`, generos: [d.genero], artista: d.artista, titulo: d.titulo, fonte: d.fonte, album: d.id });
    }
  }
}
const contagem = {};
for (const x of sel.albuns) for (const g of x.generos) contagem[g] = (contagem[g] || 0) + 1;
gravar(ARQ_GEN, generos);
gravar(ARQ_SEL, sel);
const ARQ_TRANS = path.join(RAIZ, "data", "charts", "mu-transcritos.json");
const transcritos = ler(ARQ_TRANS); // o site só carrega os charts listados aqui
for (const [cid, c] of charts) {
  gravar(path.join(PASTA, `${cid}.json`), c);
  if (!transcritos.includes(cid)) transcritos.push(cid);
  console.log(`chart ${cid}: ${c.albuns.length} discos`);
}
gravar(ARQ_TRANS, transcritos);
console.log(`seleção: ${sel.albuns.length} discos${mostrar ? " (nada gravado)" : ""}`);
