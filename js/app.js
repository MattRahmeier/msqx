// Roteamento por hash entre as quatro áreas (especificacao.md). Cada área é um módulo em js/vistas/
// que exporta `render(elemento, parametros)`.
import { capasReveladas } from "./componentes/card-album.js";

const ROTAS = {
  inicio: () => import("./vistas/inicio.js"),
  trackmap: () => import("./vistas/cerebro.js"),
  curadoria: () => import("./vistas/curadoria.js"),
  recomendados: () => import("./vistas/recomendados.js"),
  busca: () => import("./vistas/busca.js"),
  roleta: () => import("./vistas/roleta.js"),
};
const PADRAO = "inicio";

const conteudo = document.getElementById("conteudo");
// Esqueleto exibido enquanto a vista carrega: título, subtítulo e uma grade de capas. As vistas trocam o innerHTML e ele some.
const ESQUELETO = `<div class="esqueleto" role="status"><span class="visualmente-oculto">Carregando…</span><div class="esq esq-titulo"></div><div class="esq esq-linha"></div><div class="esq esq-linha curta"></div><div class="grade-albuns">${"<div><div class=\"esq esq-capa\"></div><div class=\"esq esq-linha\"></div><div class=\"esq esq-linha curta\"></div></div>".repeat(8)}</div></div>`;

async function navegar() {
  // #/trackmap/heavy-metal → rota "trackmap", parâmetros ["heavy-metal"]
  const [rota, ...parametros] = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  // Endereços antigos do TrackMap (#/cerebro/…) continuam funcionando.
  if (rota === "cerebro") return void location.replace(`#/${["trackmap", ...parametros].join("/")}`);
  if (!ROTAS[rota]) return void (location.hash = `#/${PADRAO}`);

  for (const a of document.querySelectorAll("[data-rota]")) {
    if (a.dataset.rota === rota) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }

  // Cada navegação desenha num nó próprio: se a pessoa trocar de rota antes de a anterior terminar
  // de carregar, a antiga escreve num nó solto em vez de sobrescrever a nova.
  const minha = ++navegacao;
  const alvo = document.createElement("div");
  alvo.innerHTML = ESQUELETO;
  conteudo.replaceChildren(alvo);
  try {
    const vista = await ROTAS[rota]();
    await vista.render(alvo, parametros.map(decodeURIComponent)); // as vistas trocam o innerHTML, e o aviso some
  } catch (e) {
    alvo.innerHTML = `<p class="aviso">Não foi possível carregar esta área. <button type="button" onclick="location.reload()">Tentar de novo</button></p>`;
    console.error(e);
  }
  if (minha !== navegacao) return;
  conteudo.focus({ preventScroll: true });
  // Voltar a uma página já vista (ex.: da página de um gênero para a lista do Guia de Gêneros)
  // devolve a rolagem de onde a pessoa saiu; pelo menu da barra, a página abre do começo.
  window.scrollTo(0, viaMenu ? 0 : rolagem.get(location.hash) || 0);
  viaMenu = false;
}

// Rolagem de cada endereço no momento em que a pessoa saiu dele. O navegador não guarda isso
// sozinho porque a página inteira é redesenhada a cada troca de rota.
history.scrollRestoration = "manual";
const rolagem = new Map();
let viaMenu = false;
let navegacao = 0;
document.addEventListener("click", (e) => { if (e.target.closest("[data-rota], .marca, .marca-linha")) viaMenu = true; }, true);

// Regra do site: todo link para fora (streaming, YouTube, Discogs, Wikipédia…) abre em outra aba,
// mesmo que o HTML que o criou tenha esquecido o target.
// Links "intent:" para abrir o app no Android foram testados e removidos: navegadores como o Brave
// mostram uma página de erro (ERR_UNKNOWN_URL_SCHEME). O sistema ainda pode levar o link normal ao app.
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || !/^https?:$/.test(a.protocol) || a.origin === location.origin) return;
  a.target = "_blank";
  a.rel = "noopener";
}, true);

// Capa explícita borrada (capaHtml em card-album.js): o primeiro toque só revela — não abre a ficha
// nem segue o link — e revela as outras cópias da mesma capa na página.
document.addEventListener("click", (e) => {
  const capa = e.target.closest("[data-revelar]");
  if (!capa) return;
  e.preventDefault();
  e.stopPropagation();
  capasReveladas.add(capa.dataset.revelar);
  for (const c of document.querySelectorAll(`[data-revelar="${CSS.escape(capa.dataset.revelar)}"]`)) {
    c.querySelector(".capa-aviso")?.remove();
    c.classList.add("revelada");
    c.removeAttribute("data-revelar");
  }
}, true);

// Caixas de informação ("i", .info-dica) fecham ao tocar fora delas.
document.addEventListener("click", (e) => {
  for (const d of document.querySelectorAll(".info-dica[open]")) if (!d.contains(e.target)) d.open = false;
});

window.addEventListener("hashchange", (e) => {
  rolagem.set(new URL(e.oldURL).hash, window.scrollY);
  navegar();
});
navegar();
