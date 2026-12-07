import { CONFIG } from "../config.js";
import { gerarBrCodePix, renderizarQrCode } from "./pix.js";
import {
  carregarEstadoConvidado,
  ensureGuestAuth,
  enviarRecado,
  isFirebaseConfigured,
  registrarPagamento,
  reservarItemFisico,
  subscribePublicData
} from "./firebase.js";

const ITENS_POR_PAGINA = 24;

const state = {
  categorias: [],
  itens: [],
  carregando: true,
  erroCatalogo: "",
  busca: "",
  categoriaAtiva: "todas",
  faixaPreco: "todos",
  limiteVisivel: ITENS_POR_PAGINA,
  itensFiltrados: [],
  reservasPublicas: {},
  progresso: {},
  minhasReservas: new Set(),
  minhasReservasNomes: {},
  enderecoLiberado: "",
  recadosAprovados: [],
  pixLivreValor: null,
  pixLivreModo: null,
  modalReservaItem: null,
  modalPresente: {
    tipo: "",
    item: null,
    cotas: 1,
    valor: 0,
    valorFixo: false,
    nome: "",
    metodo: "pix",
    payloadPix: ""
  }
};

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

const els = {
  heroCasal: document.getElementById("hero-casal"),
  heroData: document.getElementById("hero-data"),
  heroHorario: document.getElementById("hero-horario"),
  heroMensagem: document.getElementById("hero-mensagem"),
  countdown: document.getElementById("countdown"),
  countdownToday: document.getElementById("countdown-today"),
  cdDias: document.getElementById("cd-dias"),
  cdHoras: document.getElementById("cd-horas"),
  cdMinutos: document.getElementById("cd-minutos"),
  btnToggleTema: document.getElementById("btn-toggle-tema"),
  infoVoltagem: document.getElementById("info-voltagem"),
  infoCores: document.getElementById("info-cores"),
  controlsRow: document.getElementById("controls-row"),
  busca: document.getElementById("busca-presentes"),
  filtroPrecoWrap: document.getElementById("filtro-preco-wrap"),
  filtroPreco: document.getElementById("filtro-preco"),
  chipsContainer: document.getElementById("category-chips"),
  catalogCount: document.getElementById("catalog-count"),
  pixLivreCard: document.getElementById("pix-livre-card"),
  btnPixOutroChip: document.getElementById("btn-pix-outro-chip"),
  pixOutroWrap: document.getElementById("pix-outro-wrap"),
  pixOutroInput: document.getElementById("pix-outro-input"),
  btnEnviarPixLivre: document.getElementById("btn-enviar-pix-livre"),
  giftGrid: document.getElementById("gift-grid"),
  catalogEmpty: document.getElementById("catalog-empty"),
  btnLimparFiltros: document.getElementById("btn-limpar-filtros"),
  catalogSentinel: document.getElementById("catalog-sentinel"),
  muralGrid: document.getElementById("mural-grid"),
  muralEmpty: document.getElementById("mural-empty"),
  btnAbrirRecado: document.getElementById("btn-abrir-recado"),

  // Modal Recado Direto
  modalRecado: document.getElementById("modal-recado"),
  formRecadoDireto: document.getElementById("form-recado-direto"),
  recadoDiretoNome: document.getElementById("recado-direto-nome"),
  recadoDiretoNomeErro: document.getElementById("recado-direto-nome-erro"),
  recadoDiretoTexto: document.getElementById("recado-direto-texto"),
  recadoDiretoContador: document.getElementById("recado-direto-contador"),
  recadoDiretoTextoErro: document.getElementById("recado-direto-texto-erro"),
  recadoDiretoErro: document.getElementById("recado-direto-erro"),
  btnEnviarRecadoDireto: document.getElementById("btn-enviar-recado-direto"),
  recadoDiretoSucesso: document.getElementById("recado-direto-sucesso"),

  // Modal Reserva
  modalReserva: document.getElementById("modal-reserva"),
  formReserva: document.getElementById("form-reserva"),
  reservaItemNome: document.getElementById("reserva-item-nome"),
  reservaNome: document.getElementById("reserva-nome"),
  reservaNomeErro: document.getElementById("reserva-nome-erro"),
  reservaWhatsapp: document.getElementById("reserva-whatsapp"),
  reservaWhatsappErro: document.getElementById("reserva-whatsapp-erro"),
  reservaErro: document.getElementById("reserva-erro"),
  reservaFormAcoes: document.getElementById("reserva-form-acoes"),
  btnConfirmarReserva: document.getElementById("btn-confirmar-reserva"),
  btnReservarPix: document.getElementById("btn-reservar-pix"),
  reservaSucesso: document.getElementById("reserva-sucesso"),
  reservaSucessoTitulo: document.getElementById("reserva-sucesso-titulo"),
  reservaEnderecoTexto: document.getElementById("reserva-endereco-texto"),
  btnCopiarEnderecoModal: document.getElementById("btn-copiar-endereco-modal"),
  reservaLinkGoogle: document.getElementById("reserva-link-google"),
  reservaLinkProduto: document.getElementById("reserva-link-produto"),
  reservaConflito: document.getElementById("reserva-conflito"),

  // Modal Presente
  modalPresente: document.getElementById("modal-presente"),
  modalPresenteTitulo: document.getElementById("modal-presente-titulo"),
  presenteSubtitulo: document.getElementById("presente-item-subtitulo"),
  step1: document.getElementById("presente-step-1"),
  step2: document.getElementById("presente-step-2"),
  step3: document.getElementById("presente-step-3"),
  grupoCotas: document.getElementById("grupo-cotas"),
  btnCotaMenos: document.getElementById("btn-cota-menos"),
  btnCotaMais: document.getElementById("btn-cota-mais"),
  cotaQtdDisplay: document.getElementById("cota-qtd-display"),
  cotaResumoValor: document.getElementById("cota-resumo-valor"),
  grupoValorLivre: document.getElementById("grupo-valor-livre"),
  presenteValorInput: document.getElementById("presente-valor-input"),
  grupoValorFixo: document.getElementById("grupo-valor-fixo"),
  presenteValorFixoTexto: document.getElementById("presente-valor-fixo-texto"),
  presenteNomeInput: document.getElementById("presente-nome-input"),
  step1Erro: document.getElementById("step-1-erro"),
  pixAtivoArea: document.getElementById("pix-ativo-area"),
  pixDesativadoArea: document.getElementById("pix-desativado-area"),
  pixResumoValor: document.getElementById("pix-resumo-valor"),
  pixQrContainer: document.getElementById("pix-qr-container"),
  pixCopiaCola: document.getElementById("pix-copia-cola"),
  btnCopiarPix: document.getElementById("btn-copiar-pix"),
  pixCopyFeedback: document.getElementById("pix-copy-feedback"),
  step2ErroPix: document.getElementById("step-2-erro-pix"),
  btnVoltarStep1Pix: document.getElementById("btn-voltar-step-1-pix"),
  btnJaFizPix: document.getElementById("btn-ja-fiz-pix"),
  recadoTexto: document.getElementById("recado-texto"),
  recadoContador: document.getElementById("recado-contador"),
  step3Erro: document.getElementById("step-3-erro"),
  btnAgoraNaoRecado: document.getElementById("btn-agora-nao-recado"),
  btnEnviarRecado: document.getElementById("btn-enviar-recado")
};

function normalizarTexto(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatarMoeda(valor) {
  return brl.format(Number(valor));
}

function getFormatoEfetivo(item) {
  if (item.tipo === "cota") {
    const temCotaValida =
      Number(item.valorCota) > 0 && Number(item.totalCotas) > 0;
    return temCotaValida ? "cota" : "fisico";
  }
  return item.tipo || "fisico";
}

function getValorReferencia(item) {
  const formato = getFormatoEfetivo(item);
  if (formato === "cota") return Number(item.valorCota);
  return item.preco !== null && item.preco !== undefined ? Number(item.preco) : null;
}

function montarUrlGoogle(item) {
  const termo = encodeURIComponent(item.buscaGoogle?.trim() || item.nome);
  if (CONFIG.googleModo === "shopping") {
    return `https://www.google.com/search?tbm=shop&q=${termo}`;
  }
  return `https://www.google.com/search?q=${termo}`;
}

function isUrlHttpsSegura(url) {
  return typeof url === "string" && url.trim().startsWith("https://");
}

function escapeHtml(texto) {
  const div = document.createElement("div");
  div.textContent = String(texto ?? "");
  return div.innerHTML;
}

/* ============================================================================
 * Capa e Contagem Regressiva
 * ========================================================================== */

function aplicarConfigCapa() {
  if (CONFIG.casal) els.heroCasal.textContent = CONFIG.casal;
  if (CONFIG.mensagemBoasVindas) els.heroMensagem.textContent = CONFIG.mensagemBoasVindas;
  if (CONFIG.info?.voltagem) els.infoVoltagem.textContent = CONFIG.info.voltagem;
  if (CONFIG.info?.cores) els.infoCores.textContent = CONFIG.info.cores;
}

function atualizarContagemRegressiva() {
  const alvo = new Date(CONFIG.dataCerimonia).getTime();
  const agora = Date.now();
  const diff = alvo - agora;

  if (diff <= 0) {
    els.countdown.hidden = true;
    els.countdownToday.hidden = false;
    els.countdown.setAttribute("aria-label", "Hoje é o grande dia!");
    return;
  }

  els.countdown.hidden = false;
  els.countdownToday.hidden = true;

  const dias = Math.floor(diff / (1000 * 60 * 60 * 24));
  const horas = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutos = Math.floor((diff / (1000 * 60)) % 60);

  els.cdDias.textContent = String(dias);
  els.cdHoras.textContent = String(horas);
  els.cdMinutos.textContent = String(minutos);

  const labelDias = dias === 1 ? "dia" : "dias";
  const labelHoras = horas === 1 ? "hora" : "horas";
  const labelMinutos = minutos === 1 ? "minuto" : "minutos";
  els.countdown.setAttribute(
    "aria-label",
    `Faltam ${dias} ${labelDias}, ${horas} ${labelHoras} e ${minutos} ${labelMinutos}`
  );
}

function sincronizarBotaoTema() {
  if (!els.btnToggleTema) return;
  const escuroAtivo = document.documentElement.dataset.theme === "dark";
  els.btnToggleTema.setAttribute("aria-pressed", String(escuroAtivo));
  els.btnToggleTema.textContent = escuroAtivo ? "Tema claro" : "Tema escuro";
}

els.btnToggleTema?.addEventListener("click", () => {
  const proximoEscuro = document.documentElement.dataset.theme !== "dark";
  if (proximoEscuro) {
    document.documentElement.dataset.theme = "dark";
  } else {
    delete document.documentElement.dataset.theme;
  }
  try {
    localStorage.setItem("tema-lista-casamento", proximoEscuro ? "dark" : "light");
  } catch {
    // Sem acesso ao storage
  }
  sincronizarBotaoTema();
});

/* ============================================================================
 * Renderização dos Chips, Catálogo e Mural
 * ========================================================================== */

const EXTERNAL_LINK_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
`;

const CATEGORIA_ICONES = {
  cozinha: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13h18v5a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5v-5Z"/><path d="M3 13h22"/><path d="M11 8v2"/><path d="M14 6v4"/><path d="M17 8v2"/></svg>`,
  "mesa-posta": `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="14" r="7.5"/><circle cx="14" cy="14" r="4"/><path d="M4 7v14"/><path d="M24 7v14"/></svg>`,
  eletros: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4v5"/><path d="M18 4v5"/><path d="M7 9h14v4a7 7 0 0 1-14 0V9Z"/><path d="M14 20v4"/></svg>`,
  quarto: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 17h20"/><path d="M7 11V8a2 2 0 0 1 2-2h4v5"/><path d="M15 11V6h4a2 2 0 0 1 2 2v3"/></svg>`,
  sala: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M4 12h20v6H4v-6Z"/><path d="M6 18v3"/><path d="M22 18v3"/></svg>`,
  "banho-lavanderia": `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4s6 6.8 6 11.2a6 6 0 1 1-12 0C8 10.8 14 4 14 4Z"/><path d="M11.5 16.5a2.8 2.8 0 0 0 2.5 2.5"/></svg>`,
  "bar-utilidades": `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5h12l-1.5 7.5a4.5 4.5 0 0 1-9 0L8 5Z"/><path d="M14 17v6"/><path d="M10 23h8"/></svg>`,
  "lua-de-mel": `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M23 5 12 16"/><path d="M23 5 16 23l-4-7-7-4 18-7Z"/></svg>`,
  divertidos: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4 16.5 10.5 23 13l-6.5 2.5L14 22l-2.5-6.5L5 13l6.5-2.5L14 4Z"/></svg>`
};

function renderizarChips() {
  const chips = [
    { id: "todas", nome: "Todos" },
    { id: "faca-parte", nome: "Faça parte" },
    ...state.categorias
  ];

  els.chipsContainer.innerHTML = "";
  chips.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.textContent = cat.nome;
    btn.setAttribute("aria-pressed", String(state.categoriaAtiva === cat.id));
    btn.addEventListener("click", () => {
      state.categoriaAtiva = cat.id;
      state.limiteVisivel = ITENS_POR_PAGINA;
      renderizarChips();
      renderizarCatalogo();
    });
    els.chipsContainer.appendChild(btn);
  });
}

function atualizarVisibilidadeFiltroPreco() {
  const comPreco = state.itens.filter(
    (item) => item.preco !== null && item.preco !== undefined && Number(item.preco) > 0
  ).length;
  const mostrar = comPreco >= 10;
  els.filtroPrecoWrap.hidden = !mostrar;
  els.controlsRow.classList.toggle("controls-row--single", !mostrar);
  if (!mostrar) {
    state.faixaPreco = "todos";
    els.filtroPreco.value = "todos";
  }
}

function intercalarPorCategoria(itens) {
  const ordemPreferida = [
    "eletros",
    "mesa-posta",
    "cozinha",
    "quarto",
    "sala",
    "banho-lavanderia",
    "bar-utilidades",
    "lua-de-mel",
    "divertidos"
  ];
  const filas = new Map();
  ordemPreferida.forEach((cat) => filas.set(cat, []));

  itens.forEach((item) => {
    if (!filas.has(item.categoria)) filas.set(item.categoria, []);
    filas.get(item.categoria).push(item);
  });

  const resultado = [];
  let adicionou = true;
  while (adicionou) {
    adicionou = false;
    for (const lista of filas.values()) {
      if (lista.length > 0) {
        resultado.push(lista.shift());
        adicionou = true;
      }
    }
  }
  return resultado;
}

function ordenarPorConversao(itens) {
  const cotasFinais = [];
  const cotasCompletas = [];
  const simbolicos = [];
  const fisicosComLink = [];
  const fisicosComPreco = [];
  const fisicosRestantes = [];
  const reservadosPorMim = [];
  const reservadosPorOutros = [];

  itens.forEach((item) => {
    const formato = getFormatoEfetivo(item);

    if (formato === "cota") {
      const preenchidas = Number(state.progresso[item.id]?.cotasPreenchidas || 0);
      const total = Number(item.totalCotas || 0);
      if (total > 0 && preenchidas >= total) {
        cotasCompletas.push(item);
      } else if (item.categoria === "lua-de-mel") {
        cotasFinais.push(item);
      } else {
        fisicosComPreco.push(item);
      }
      return;
    }

    if (formato === "simbolico") {
      simbolicos.push(item);
      return;
    }

    const reservado = Boolean(state.reservasPublicas[item.id]?.reservado);
    const meu = state.minhasReservas.has(item.id);
    if (meu) {
      reservadosPorMim.push(item);
      return;
    }
    if (reservado) {
      reservadosPorOutros.push(item);
      return;
    }

    const temLink = isUrlHttpsSegura(item.linkProduto);
    const temPreco = item.preco !== null && item.preco !== undefined && Number(item.preco) > 0;
    if (temLink) {
      fisicosComLink.push(item);
    } else if (temPreco) {
      fisicosComPreco.push(item);
    } else {
      fisicosRestantes.push(item);
    }
  });

  cotasFinais.sort((a, b) => {
    const pa = Number(state.progresso[a.id]?.cotasPreenchidas || 0) / Number(a.totalCotas || 1);
    const pb = Number(state.progresso[b.id]?.cotasPreenchidas || 0) / Number(b.totalCotas || 1);
    if ((pa > 0) !== (pb > 0)) return pb > 0 ? 1 : -1;
    if (pa !== pb) return pb - pa;
    return Number(a.valorCota || 0) - Number(b.valorCota || 0);
  });

  simbolicos.sort((a, b) => Number(a.preco || 0) - Number(b.preco || 0));

  fisicosComLink.sort((a, b) => {
    const pa = a.preco !== null && Number(a.preco) > 0 ? Number(a.preco) : Infinity;
    const pb = b.preco !== null && Number(b.preco) > 0 ? Number(b.preco) : Infinity;
    return pa - pb;
  });

  fisicosComPreco.sort((a, b) => {
    const va = Number(getValorReferencia(a) || 0);
    const vb = Number(getValorReferencia(b) || 0);
    if (va !== vb) return va - vb;
    const fa = getFormatoEfetivo(a) === "cota" ? 1 : 0;
    const fb = getFormatoEfetivo(b) === "cota" ? 1 : 0;
    return fb - fa;
  });

  return [
    ...fisicosComLink,
    ...fisicosComPreco,
    ...intercalarPorCategoria(fisicosRestantes),
    ...cotasFinais,
    ...simbolicos,
    ...cotasCompletas,
    ...reservadosPorMim,
    ...reservadosPorOutros
  ];
}

function filtrarItens() {
  const termo = normalizarTexto(state.busca);

  const filtrados = state.itens.filter((item) => {
    if (state.categoriaAtiva === "faca-parte") {
      if (getFormatoEfetivo(item) !== "cota") return false;
    } else if (state.categoriaAtiva !== "todas" && item.categoria !== state.categoriaAtiva) {
      return false;
    }

    if (termo) {
      const alvo = normalizarTexto(`${item.nome} ${item.descricao || ""}`);
      if (!alvo.includes(termo)) return false;
    }

    const val = getValorReferencia(item);
    switch (state.faixaPreco) {
      case "ate-100":
        return val !== null && val <= 100;
      case "100-500":
        return val !== null && val > 100 && val <= 500;
      case "acima-500":
        return val !== null && val > 500;
      case "sem-valor":
        return val === null;
      default:
        return true;
    }
  });

  return ordenarPorConversao(filtrados);
}

function getNomeCategoria(catId) {
  return state.categorias.find((c) => c.id === catId)?.nome || catId;
}

function criarLinksSecundarios(item) {
  const row = document.createElement("div");
  row.className = "gift-links-row";

  const linkGoogle = document.createElement("a");
  linkGoogle.className = "gift-ext-link";
  linkGoogle.href = montarUrlGoogle(item);
  linkGoogle.target = "_blank";
  linkGoogle.rel = "noopener noreferrer";
  linkGoogle.innerHTML = `<span>Ver no Google</span>${EXTERNAL_LINK_ICON}`;
  row.appendChild(linkGoogle);

  if (isUrlHttpsSegura(item.linkProduto)) {
    const linkProduto = document.createElement("a");
    linkProduto.className = "gift-ext-link";
    linkProduto.href = item.linkProduto.trim();
    linkProduto.target = "_blank";
    linkProduto.rel = "noopener noreferrer";
    linkProduto.innerHTML = `<span>Ver produto escolhido</span>${EXTERNAL_LINK_ICON}`;
    row.appendChild(linkProduto);
  }

  return row;
}

function criarCardItem(item) {
  const formato = getFormatoEfetivo(item);
  const reservado = Boolean(state.reservasPublicas[item.id]?.reservado);
  const reservadoPorMim = state.minhasReservas.has(item.id);
  const reservadoPorOutro = formato === "fisico" && reservado && !reservadoPorMim;
  const categoriaNome = getNomeCategoria(item.categoria);
  const temImagem = typeof item.imagem === "string" && item.imagem.trim() !== "";

  const card = document.createElement("article");
  card.className = `gift-card${reservadoPorOutro ? " is-reserved-other" : ""}${
    reservadoPorMim ? " is-reserved-mine" : ""
  }`;

  let topoMidiaOuIcone = "";
  if (temImagem) {
    topoMidiaOuIcone = `
      <div class="gift-card-media">
        <img src="${escapeHtml(item.imagem.trim())}" alt="${escapeHtml(item.nome)}" loading="lazy" />
      </div>
    `;
  }

  let statusHtml = "";
  if (reservadoPorMim) {
    statusHtml = `<span class="gift-status-mine">Reservado por você</span>`;
  } else if (reservadoPorOutro) {
    statusHtml = `<span class="gift-status-text">Já reservado</span>`;
  }

  let iconeHtml = "";
  if (!temImagem && state.categoriaAtiva === "todas") {
    const svgIcon = CATEGORIA_ICONES[item.categoria] || CATEGORIA_ICONES.cozinha;
    iconeHtml = `
      <span class="gift-category-icon" title="${escapeHtml(categoriaNome)}" aria-hidden="true">
        ${svgIcon}
      </span>
    `;
  }

  const metaRowHtml =
    iconeHtml || statusHtml
      ? `<div class="gift-meta-row">${iconeHtml}${statusHtml}</div>`
      : "";

  let corpoEspecifico = "";
  if (formato === "cota") {
    const preenchidas = Math.min(
      Number(item.totalCotas),
      Number(state.progresso[item.id]?.cotasPreenchidas || 0)
    );
    const pct = Math.min(100, Math.round((preenchidas / Number(item.totalCotas)) * 100));
    corpoEspecifico = `
      ${item.descricao ? `<p class="gift-desc">${escapeHtml(item.descricao)}</p>` : ""}
      <p class="gift-price">${formatarMoeda(item.valorCota)} por cota</p>
      <div class="cota-progress">
        <div class="cota-track" role="progressbar" aria-valuenow="${preenchidas}" aria-valuemin="0" aria-valuemax="${item.totalCotas}" aria-label="Cotas preenchidas">
          <div class="cota-fill" style="width: ${pct}%"></div>
        </div>
        <div class="cota-stats">
          <span>${preenchidas} de ${item.totalCotas} cotas</span>
          <span>${pct}%</span>
        </div>
      </div>
    `;
  } else if (formato === "simbolico") {
    const precoValido = item.preco !== null && item.preco !== undefined && Number(item.preco) > 0;
    corpoEspecifico = `
      ${item.descricao ? `<p class="gift-desc">${escapeHtml(item.descricao)}</p>` : ""}
      ${precoValido ? `<p class="gift-price">${formatarMoeda(item.preco)}</p>` : ""}
    `;
  } else {
    const precoValido = item.preco !== null && item.preco !== undefined && Number(item.preco) > 0;
    corpoEspecifico = precoValido ? `<p class="gift-price">${formatarMoeda(item.preco)}</p>` : "";
  }

  card.innerHTML = `
    <div class="gift-card-top">
      ${topoMidiaOuIcone}
      ${metaRowHtml}
      <h3 class="gift-title">${escapeHtml(item.nome)}</h3>
      ${corpoEspecifico}
    </div>
    <div class="gift-actions"></div>
  `;

  const actionsEl = card.querySelector(".gift-actions");

  if (formato === "cota") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Dar uma cota";
    btn.addEventListener("click", () => abrirModalPresente({ tipo: "cota", item }));
    actionsEl.appendChild(btn);
  } else if (formato === "simbolico") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Presentear";
    btn.addEventListener("click", () => abrirModalPresente({ tipo: "simbolico", item }));
    actionsEl.appendChild(btn);
  } else if (reservadoPorMim) {
    const btnEndereco = document.createElement("button");
    btnEndereco.type = "button";
    btnEndereco.className = "btn btn-secondary";
    btnEndereco.textContent = "Ver endereço";
    btnEndereco.addEventListener("click", () => abrirEnderecoReserva(item));
    actionsEl.appendChild(btnEndereco);
    actionsEl.appendChild(criarLinksSecundarios(item));
  } else if (reservadoPorOutro) {
    const nota = document.createElement("p");
    nota.className = "gift-reserved-note";
    nota.textContent = "Já reservado";
    actionsEl.appendChild(nota);
  } else {
    const btnReserva = document.createElement("button");
    btnReserva.type = "button";
    btnReserva.className = "btn btn-primary";
    btnReserva.textContent = "Reservar";
    btnReserva.addEventListener("click", () => abrirModalReserva(item));
    actionsEl.appendChild(btnReserva);
    actionsEl.appendChild(criarLinksSecundarios(item));
  }

  return card;
}

function renderizarCatalogo() {
  if (state.carregando) return;

  if (state.erroCatalogo) {
    els.giftGrid.innerHTML = "";
    els.catalogEmpty.hidden = false;
    els.catalogEmpty.querySelector("p").textContent = state.erroCatalogo;
    els.catalogSentinel.hidden = true;
    return;
  }

  els.pixLivreCard.hidden = false;

  const filtrados = filtrarItens();
  state.itensFiltrados = filtrados;
  const visiveis = filtrados.slice(0, state.limiteVisivel);

  els.giftGrid.innerHTML = "";
  const frag = document.createDocumentFragment();
  visiveis.forEach((item) => {
    frag.appendChild(criarCardItem(item));
  });
  els.giftGrid.appendChild(frag);

  if (filtrados.length === 0) {
    els.catalogEmpty.hidden = false;
    els.catalogEmpty.querySelector("p").textContent =
      "Nenhum presente encontrado. Tente outra palavra.";
    els.catalogCount.textContent = "0 presentes";
    els.catalogSentinel.hidden = true;
  } else {
    els.catalogEmpty.hidden = true;
    els.catalogCount.textContent = `${filtrados.length} ${
      filtrados.length === 1 ? "presente" : "presentes"
    }`;
    els.catalogSentinel.hidden = visiveis.length >= filtrados.length;
  }
}

function carregarMaisPresentes() {
  if (state.carregando) return;
  const inicio = state.limiteVisivel;
  const total = state.itensFiltrados.length;
  if (inicio >= total) {
    els.catalogSentinel.hidden = true;
    return;
  }

  const fim = Math.min(total, inicio + ITENS_POR_PAGINA);
  const proximos = state.itensFiltrados.slice(inicio, fim);
  state.limiteVisivel = fim;

  const frag = document.createDocumentFragment();
  proximos.forEach((item) => {
    frag.appendChild(criarCardItem(item));
  });
  els.giftGrid.appendChild(frag);

  if (fim >= total) {
    els.catalogSentinel.hidden = true;
  } else {
    requestAnimationFrame(() => {
      const rect = els.catalogSentinel.getBoundingClientRect();
      if (!els.catalogSentinel.hidden && rect.top <= window.innerHeight + 450) {
        carregarMaisPresentes();
      }
    });
  }
}

function configurarScrollInfinito() {
  if (!els.catalogSentinel) return;
  if (!("IntersectionObserver" in window)) {
    state.limiteVisivel = Infinity;
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        carregarMaisPresentes();
      }
    },
    { rootMargin: "0px 0px 450px 0px", threshold: 0 }
  );
  observer.observe(els.catalogSentinel);
}

function abrirEnderecoReserva(item) {
  state.modalReservaItem = item;
  const nome = state.minhasReservasNomes[item.id] || "";
  const primeiroNome = nome.trim().split(/\s+/)[0];
  els.reservaSucessoTitulo.textContent = primeiroNome
    ? `Reservado! Obrigado, ${primeiroNome}.`
    : "Reservado!";
  els.reservaEnderecoTexto.textContent =
    state.enderecoLiberado || "Os noivos ainda vão cadastrar o endereço.";
  els.btnCopiarEnderecoModal.textContent = "Copiar endereço";

  els.reservaLinkGoogle.href = montarUrlGoogle(item);
  if (isUrlHttpsSegura(item.linkProduto)) {
    els.reservaLinkProduto.href = item.linkProduto.trim();
    els.reservaLinkProduto.hidden = false;
  } else {
    els.reservaLinkProduto.href = "#";
    els.reservaLinkProduto.hidden = true;
  }

  mostrarTelaReserva("sucesso");
  abrirModalEl(els.modalReserva, els.btnCopiarEnderecoModal);
}

function renderizarMural() {
  els.muralGrid.innerHTML = "";
  if (!state.recadosAprovados || state.recadosAprovados.length === 0) {
    els.muralEmpty.hidden = false;
    return;
  }
  els.muralEmpty.hidden = true;
  state.recadosAprovados.forEach((rec) => {
    const card = document.createElement("article");
    card.className = "recado-card";
    card.innerHTML = `
      <p class="recado-texto">“${escapeHtml(rec.texto)}”</p>
      <p class="recado-autor">${escapeHtml(rec.nome)}</p>
    `;
    els.muralGrid.appendChild(card);
  });
}

/* ============================================================================
 * Controle Acessível de Modais
 * ========================================================================== */

let ultimoFocoAntesModal = null;

function abrirModalEl(modalEl, focoInicialEl) {
  ultimoFocoAntesModal = document.activeElement;
  modalEl.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => {
    modalEl.classList.add("is-open");
    focoInicialEl?.focus();
  });
}

function fecharModalEl(modalEl) {
  modalEl.classList.remove("is-open");
  document.body.style.overflow = "";
  window.setTimeout(() => {
    if (!modalEl.classList.contains("is-open")) {
      modalEl.hidden = true;
      ultimoFocoAntesModal?.focus?.();
    }
  }, 240);
}

/* ============================================================================
 * Fluxo 1: Modal de Reserva Física (Tela 1 -> Tela 2 ou Tela 3)
 * ========================================================================== */

function extrairDigitosWhatsapp(valor) {
  let digitos = String(valor || "").replace(/\D/g, "");
  if (digitos.length > 11 && digitos.startsWith("55")) {
    digitos = digitos.slice(2);
  }
  return digitos.slice(0, 11);
}

function formatarMascaraWhatsapp(valor) {
  const digitos = extrairDigitosWhatsapp(valor);
  if (digitos.length === 0) return "";
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

function limparErrosReserva() {
  els.reservaNomeErro.hidden = true;
  els.reservaNomeErro.textContent = "";
  els.reservaWhatsappErro.hidden = true;
  els.reservaWhatsappErro.textContent = "";
  els.reservaErro.hidden = true;
  els.reservaErro.textContent = "";
}

function mostrarTelaReserva(tela) {
  els.formReserva.hidden = tela !== "form";
  els.reservaSucesso.hidden = tela !== "sucesso";
  els.reservaConflito.hidden = tela !== "conflito";
}

function abrirModalReserva(item) {
  state.modalReservaItem = item;
  els.reservaItemNome.textContent = item.nome;
  els.reservaItemNome.title = item.nome;
  els.formReserva.reset();
  limparErrosReserva();
  els.btnCopiarEnderecoModal.textContent = "Copiar endereço";
  els.btnConfirmarReserva.disabled = false;
  els.btnConfirmarReserva.textContent = "Reservar";

  const precoNum = Number(item.preco);
  const temPreco = item.preco !== null && item.preco !== undefined && Number.isFinite(precoNum) && precoNum >= 1;
  if (temPreco) {
    els.btnReservarPix.hidden = false;
    els.btnReservarPix.textContent = `Fazer Pix · ${formatarMoeda(precoNum)}`;
    els.reservaFormAcoes.classList.remove("is-single");
  } else {
    els.btnReservarPix.hidden = true;
    els.reservaFormAcoes.classList.add("is-single");
  }

  mostrarTelaReserva("form");
  abrirModalEl(els.modalReserva, els.reservaNome);
}

els.btnReservarPix.addEventListener("click", () => {
  const item = state.modalReservaItem;
  if (!item) return;
  const precoNum = Number(item.preco);
  if (!Number.isFinite(precoNum) || precoNum < 1) return;

  const nomeDigitado = els.reservaNome.value.trim();
  if (nomeDigitado && !els.presenteNomeInput.value.trim()) {
    els.presenteNomeInput.value = nomeDigitado;
  }

  els.modalReserva.classList.remove("is-open");
  els.modalReserva.hidden = true;
  abrirModalPresente({
    tipo: "fisico-pix",
    item,
    valorInicial: precoNum,
    valorFixo: true
  });
});

els.reservaNome.addEventListener("input", () => {
  if (!els.reservaNomeErro.hidden) {
    els.reservaNomeErro.hidden = true;
  }
});

els.reservaWhatsapp.addEventListener("input", () => {
  els.reservaWhatsapp.value = formatarMascaraWhatsapp(els.reservaWhatsapp.value);
  if (!els.reservaWhatsappErro.hidden) {
    els.reservaWhatsappErro.hidden = true;
  }
});

els.formReserva.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.modalReservaItem) return;

  limparErrosReserva();

  const nome = els.reservaNome.value.trim();
  const digitosWhatsapp = extrairDigitosWhatsapp(els.reservaWhatsapp.value);

  if (nome.length < 2 || nome.length > 60) {
    els.reservaNomeErro.textContent = "Digite seu nome";
    els.reservaNomeErro.hidden = false;
    els.reservaNome.focus();
    return;
  }

  if (digitosWhatsapp.length < 10 || digitosWhatsapp.length > 11) {
    els.reservaWhatsappErro.textContent = "Confira o número com DDD";
    els.reservaWhatsappErro.hidden = false;
    els.reservaWhatsapp.focus();
    return;
  }

  els.btnConfirmarReserva.disabled = true;
  els.btnConfirmarReserva.textContent = "Reservando...";

  try {
    const item = state.modalReservaItem;
    const res = await reservarItemFisico({
      itemId: item.id,
      itemNome: item.nome,
      nome,
      whatsapp: digitosWhatsapp
    });

    state.minhasReservas.add(item.id);
    state.minhasReservasNomes[item.id] = nome;
    if (res.endereco) state.enderecoLiberado = res.endereco;

    const primeiroNome = nome.split(/\s+/)[0] || nome;
    els.reservaSucessoTitulo.textContent = `Reservado! Obrigado, ${primeiroNome}.`;
    els.reservaEnderecoTexto.textContent =
      res.endereco || "Os noivos ainda vão cadastrar o endereço.";
    els.btnCopiarEnderecoModal.textContent = "Copiar endereço";

    els.reservaLinkGoogle.href = montarUrlGoogle(item);
    if (isUrlHttpsSegura(item.linkProduto)) {
      els.reservaLinkProduto.href = item.linkProduto.trim();
      els.reservaLinkProduto.hidden = false;
    } else {
      els.reservaLinkProduto.href = "#";
      els.reservaLinkProduto.hidden = true;
    }

    mostrarTelaReserva("sucesso");
    renderizarCatalogo();
  } catch (err) {
    if (err?.code === "already-reserved") {
      mostrarTelaReserva("conflito");
      renderizarCatalogo();
      return;
    }
    els.reservaErro.textContent = "Não foi possível concluir agora. Tente novamente.";
    els.reservaErro.hidden = false;
    els.btnConfirmarReserva.disabled = false;
    els.btnConfirmarReserva.textContent = "Reservar";
  }
});

/* ============================================================================
 * Fluxo 2: Modal Unificado de 3 Passos (Cota, Simbólico, Pix Livre)
 * ========================================================================== */

function definirPassoPresente(passo) {
  els.step1.hidden = passo !== 1;
  els.step2.hidden = passo !== 2;
  els.step3.hidden = passo !== 3;
  els.modalPresente.querySelectorAll("[data-step-dot]").forEach((dot) => {
    const num = Number(dot.dataset.stepDot);
    dot.classList.toggle("is-active", num <= passo);
  });
}

function atualizarCalculoCota() {
  const { item, cotas } = state.modalPresente;
  if (!item) return;
  const total = cotas * Number(item.valorCota);
  state.modalPresente.valor = total;
  els.cotaQtdDisplay.textContent = String(cotas);
  els.cotaResumoValor.textContent = `${cotas} ${cotas === 1 ? "cota" : "cotas"} · Total: ${formatarMoeda(total)}`;
}

function abrirModalPresente({ tipo, item = null, valorInicial = 100, valorFixo = false }) {
  const isValorFixo =
    tipo === "simbolico" || tipo === "fisico-pix" || (tipo === "pix-livre" && Boolean(valorFixo));
  state.modalPresente = {
    tipo,
    item,
    cotas: 1,
    valor:
      tipo === "cota"
        ? Number(item.valorCota)
        : tipo === "simbolico" || tipo === "fisico-pix"
          ? Number(item.preco)
          : Number(valorInicial),
    valorFixo: isValorFixo,
    nome: els.presenteNomeInput.value || "",
    metodo: "pix",
    payloadPix: ""
  };

  els.step1Erro.hidden = true;
  els.step2ErroPix.hidden = true;
  els.step3Erro.hidden = true;
  els.pixCopyFeedback.textContent = "";
  els.recadoTexto.value = "";
  els.recadoContador.textContent = "0 / 300 caracteres";

  if (tipo === "cota") {
    els.modalPresenteTitulo.textContent = "Dar uma cota";
    els.presenteSubtitulo.textContent = item.nome;
    els.grupoCotas.hidden = false;
    els.grupoValorLivre.hidden = true;
    els.grupoValorFixo.hidden = true;
    atualizarCalculoCota();
  } else if (tipo === "simbolico" || tipo === "fisico-pix") {
    els.modalPresenteTitulo.textContent = tipo === "fisico-pix" ? "Presentear via Pix" : "Presentear";
    els.presenteSubtitulo.textContent = item.nome;
    els.grupoCotas.hidden = true;
    els.grupoValorLivre.hidden = true;
    els.grupoValorFixo.hidden = false;
    els.presenteValorFixoTexto.textContent = formatarMoeda(item.preco);
  } else {
    els.modalPresenteTitulo.textContent = "Pix livre";
    els.grupoCotas.hidden = true;
    if (isValorFixo) {
      els.presenteSubtitulo.textContent = "Valor selecionado";
      els.grupoValorLivre.hidden = true;
      els.grupoValorFixo.hidden = false;
      els.presenteValorFixoTexto.textContent = formatarMoeda(valorInicial);
    } else {
      els.presenteSubtitulo.textContent = "Presente com valor à sua escolha";
      els.grupoValorLivre.hidden = false;
      els.grupoValorFixo.hidden = true;
      els.presenteValorInput.value = valorInicial ? String(valorInicial) : "";
    }
  }

  definirPassoPresente(1);
  abrirModalEl(els.modalPresente, tipo === "pix-livre" && !isValorFixo && !valorInicial ? els.presenteValorInput : els.presenteNomeInput);
}

els.btnCotaMenos.addEventListener("click", () => {
  if (state.modalPresente.cotas > 1) {
    state.modalPresente.cotas -= 1;
    atualizarCalculoCota();
  }
});

els.btnCotaMais.addEventListener("click", () => {
  if (state.modalPresente.cotas < 50) {
    state.modalPresente.cotas += 1;
    atualizarCalculoCota();
  }
});

els.step1.addEventListener("submit", (e) => {
  e.preventDefault();
  els.step1Erro.hidden = true;

  const nome = els.presenteNomeInput.value.trim();
  if (nome.length < 2 || nome.length > 60) {
    els.step1Erro.textContent = "Informe seu nome (entre 2 e 60 caracteres).";
    els.step1Erro.hidden = false;
    els.presenteNomeInput.focus();
    return;
  }

  let valor = state.modalPresente.valor;
  if (state.modalPresente.tipo === "pix-livre" && !state.modalPresente.valorFixo) {
    valor = Number(String(els.presenteValorInput.value).replace(",", "."));
  }

  if (!Number.isFinite(valor) || valor < 1 || valor > 20000) {
    els.step1Erro.textContent = "Informe um valor entre R$ 1,00 e R$ 20.000,00.";
    els.step1Erro.hidden = false;
    if (!state.modalPresente.valorFixo) els.presenteValorInput.focus();
    return;
  }

  state.modalPresente.nome = nome;
  state.modalPresente.valor = Number(valor.toFixed(2));

  // Prepara aba Pix
  const payload = gerarBrCodePix({
    chave: CONFIG.pix?.chave,
    nome: CONFIG.pix?.nome,
    cidade: CONFIG.pix?.cidade,
    valor: state.modalPresente.valor,
    codigosFixos: CONFIG.pix?.codigosFixos
  });
  state.modalPresente.payloadPix = payload;

  if (payload) {
    els.pixAtivoArea.hidden = false;
    els.pixDesativadoArea.hidden = true;
    els.btnJaFizPix.disabled = false;
    els.pixResumoValor.textContent = `Valor do Pix: ${formatarMoeda(state.modalPresente.valor)}`;
    els.pixCopiaCola.textContent = payload;
    renderizarQrCode(
      els.pixQrContainer,
      payload,
      `QR Code Pix no valor de ${formatarMoeda(state.modalPresente.valor)}`
    );
  } else {
    els.pixAtivoArea.hidden = true;
    els.pixDesativadoArea.hidden = false;
    els.btnJaFizPix.disabled = true;
  }

  definirPassoPresente(2);
});

els.btnVoltarStep1Pix.addEventListener("click", () => definirPassoPresente(1));

async function confirmarPagamentoPasso2() {
  const erroEl = els.step2ErroPix;
  const btnEl = els.btnJaFizPix;
  const textoOriginal = btnEl.textContent;

  erroEl.hidden = true;
  btnEl.disabled = true;
  btnEl.textContent = "Registrando...";

  try {
    const itemId =
      state.modalPresente.tipo === "pix-livre"
        ? "pix-livre"
        : state.modalPresente.item.id;
    const itemNome =
      state.modalPresente.tipo === "pix-livre"
        ? "Pix livre"
        : state.modalPresente.item.nome;

    const reservarItem = state.modalPresente.tipo === "fisico-pix";

    await registrarPagamento({
      itemId,
      itemNome,
      valor: state.modalPresente.valor,
      cotas: state.modalPresente.tipo === "cota" ? state.modalPresente.cotas : 1,
      nome: state.modalPresente.nome,
      metodo: "pix",
      reservarItem
    });

    if (reservarItem) {
      state.reservasPublicas[itemId] = { reservado: true };
      renderizarCatalogo();
    }

    definirPassoPresente(3);
    els.recadoTexto.focus();
  } catch (err) {
    if (err?.code === "already-reserved") {
      renderizarCatalogo();
    }
    erroEl.textContent = err.message || "Não foi possível registrar seu pagamento.";
    erroEl.hidden = false;
  } finally {
    btnEl.disabled = false;
    btnEl.textContent = textoOriginal;
  }
}

els.btnJaFizPix.addEventListener("click", confirmarPagamentoPasso2);

els.recadoTexto.addEventListener("input", () => {
  els.recadoContador.textContent = `${els.recadoTexto.value.length} / 300 caracteres`;
});

els.btnAgoraNaoRecado.addEventListener("click", () => {
  fecharModalEl(els.modalPresente);
});

els.step3.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.step3Erro.hidden = true;
  const texto = els.recadoTexto.value.trim();

  if (!texto) {
    fecharModalEl(els.modalPresente);
    return;
  }

  els.btnEnviarRecado.disabled = true;
  els.btnEnviarRecado.textContent = "Enviando...";

  try {
    await enviarRecado({
      nome: state.modalPresente.nome,
      texto
    });
    fecharModalEl(els.modalPresente);
  } catch (err) {
    els.step3Erro.textContent = err.message || "Não foi possível enviar seu recado.";
    els.step3Erro.hidden = false;
  } finally {
    els.btnEnviarRecado.disabled = false;
    els.btnEnviarRecado.textContent = "Enviar recado";
  }
});

/* ============================================================================
 * Área de transferência e Eventos Globais
 * ========================================================================== */

async function copiarTexto(texto, feedbackEl, labelPadrao, labelSucesso = "Copiado") {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
    } else {
      const tmp = document.createElement("textarea");
      tmp.value = texto;
      tmp.setAttribute("readonly", "");
      tmp.style.position = "fixed";
      tmp.style.opacity = "0";
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      tmp.remove();
    }
    if (feedbackEl) feedbackEl.textContent = labelSucesso;
    window.setTimeout(() => {
      if (feedbackEl && labelPadrao !== undefined) feedbackEl.textContent = labelPadrao;
    }, 2400);
  } catch {
    if (feedbackEl) feedbackEl.textContent = "Copie o texto manualmente.";
  }
}

els.btnCopiarPix.addEventListener("click", () => {
  copiarTexto(state.modalPresente.payloadPix, els.pixCopyFeedback, "", "Copiado!");
});

els.btnCopiarEnderecoModal.addEventListener("click", () => {
  copiarTexto(
    els.reservaEnderecoTexto.textContent,
    els.btnCopiarEnderecoModal,
    "Copiar endereço",
    "Copiado"
  );
});

/* ============================================================================
 * Pix Livre (Chips + Outro valor + Enviar Pix)
 * ========================================================================== */

function atualizarEstadoBotaoPixLivre() {
  const val = Number(state.pixLivreValor);
  const valido = Number.isFinite(val) && val >= 1 && val <= 20000;
  els.btnEnviarPixLivre.disabled = !valido;
}

function limparSelecaoChipsPixLivre() {
  document.querySelectorAll("[data-pix-preset]").forEach((btn) => {
    btn.setAttribute("aria-pressed", "false");
  });
}

document.querySelectorAll("[data-pix-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const jaAtivo = btn.getAttribute("aria-pressed") === "true";
    limparSelecaoChipsPixLivre();
    els.pixOutroWrap.hidden = true;
    els.btnPixOutroChip.hidden = false;
    els.btnPixOutroChip.setAttribute("aria-pressed", "false");
    els.pixOutroInput.value = "";

    if (jaAtivo) {
      state.pixLivreValor = null;
      state.pixLivreModo = null;
    } else {
      btn.setAttribute("aria-pressed", "true");
      state.pixLivreValor = Number(btn.dataset.pixPreset);
      state.pixLivreModo = "preset";
    }
    atualizarEstadoBotaoPixLivre();
  });
});

els.btnPixOutroChip.addEventListener("click", () => {
  limparSelecaoChipsPixLivre();
  els.btnPixOutroChip.hidden = true;
  els.pixOutroWrap.hidden = false;
  state.pixLivreValor = null;
  state.pixLivreModo = "outro";
  atualizarEstadoBotaoPixLivre();
  els.pixOutroInput.focus();
});

els.pixOutroInput.addEventListener("input", () => {
  const num = Number(String(els.pixOutroInput.value).replace(",", "."));
  state.pixLivreValor = Number.isFinite(num) && num >= 1 ? num : null;
  state.pixLivreModo = "outro";
  atualizarEstadoBotaoPixLivre();
});

els.pixOutroInput.addEventListener("blur", () => {
  if (!els.pixOutroInput.value.trim()) {
    els.pixOutroWrap.hidden = true;
    els.btnPixOutroChip.hidden = false;
    els.btnPixOutroChip.setAttribute("aria-pressed", "false");
    state.pixLivreValor = null;
    state.pixLivreModo = null;
    atualizarEstadoBotaoPixLivre();
  }
});

els.btnEnviarPixLivre.addEventListener("click", () => {
  if (!Number.isFinite(state.pixLivreValor) || state.pixLivreValor < 1) return;
  abrirModalPresente({
    tipo: "pix-livre",
    valorInicial: Number(state.pixLivreValor),
    valorFixo: state.pixLivreModo === "preset"
  });
});

/* ============================================================================
 * Mural de Recados (Modal Direto)
 * ========================================================================== */

function abrirModalRecadoDireto() {
  els.formRecadoDireto.reset();
  els.recadoDiretoContador.textContent = "0 / 300 caracteres";
  els.recadoDiretoNomeErro.hidden = true;
  els.recadoDiretoTextoErro.hidden = true;
  els.recadoDiretoErro.hidden = true;
  els.formRecadoDireto.hidden = false;
  els.recadoDiretoSucesso.hidden = true;
  els.btnEnviarRecadoDireto.disabled = false;
  els.btnEnviarRecadoDireto.textContent = "Enviar recado";
  abrirModalEl(els.modalRecado, els.recadoDiretoNome);
}

els.btnAbrirRecado.addEventListener("click", abrirModalRecadoDireto);

els.recadoDiretoNome.addEventListener("input", () => {
  if (!els.recadoDiretoNomeErro.hidden) els.recadoDiretoNomeErro.hidden = true;
});

els.recadoDiretoTexto.addEventListener("input", () => {
  els.recadoDiretoContador.textContent = `${els.recadoDiretoTexto.value.length} / 300 caracteres`;
  if (!els.recadoDiretoTextoErro.hidden) els.recadoDiretoTextoErro.hidden = true;
});

els.formRecadoDireto.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.recadoDiretoNomeErro.hidden = true;
  els.recadoDiretoTextoErro.hidden = true;
  els.recadoDiretoErro.hidden = true;

  const nome = els.recadoDiretoNome.value.trim();
  const texto = els.recadoDiretoTexto.value.trim();

  if (nome.length < 2 || nome.length > 60) {
    els.recadoDiretoNomeErro.textContent = "Digite seu nome";
    els.recadoDiretoNomeErro.hidden = false;
    els.recadoDiretoNome.focus();
    return;
  }

  if (texto.length < 1 || texto.length > 300) {
    els.recadoDiretoTextoErro.textContent = "Escreva seu recado";
    els.recadoDiretoTextoErro.hidden = false;
    els.recadoDiretoTexto.focus();
    return;
  }

  els.btnEnviarRecadoDireto.disabled = true;
  els.btnEnviarRecadoDireto.textContent = "Enviando...";

  try {
    await enviarRecado({ nome, texto });
    els.formRecadoDireto.hidden = true;
    els.recadoDiretoSucesso.hidden = false;
  } catch (err) {
    els.recadoDiretoErro.textContent = err.message || "Não foi possível enviar seu recado.";
    els.recadoDiretoErro.hidden = false;
    els.btnEnviarRecadoDireto.disabled = false;
    els.btnEnviarRecadoDireto.textContent = "Enviar recado";
  }
});

els.busca.addEventListener("input", () => {
  state.busca = els.busca.value;
  state.limiteVisivel = ITENS_POR_PAGINA;
  renderizarCatalogo();
});

els.filtroPreco.addEventListener("change", () => {
  state.faixaPreco = els.filtroPreco.value;
  state.limiteVisivel = ITENS_POR_PAGINA;
  renderizarCatalogo();
});

els.btnLimparFiltros.addEventListener("click", () => {
  state.busca = "";
  state.categoriaAtiva = "todas";
  state.faixaPreco = "todos";
  state.limiteVisivel = ITENS_POR_PAGINA;
  els.busca.value = "";
  els.filtroPreco.value = "todos";
  renderizarChips();
  renderizarCatalogo();
});

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const modal = document.getElementById(btn.dataset.closeModal);
    if (modal) fecharModalEl(modal);
  });
});

[els.modalReserva, els.modalPresente, els.modalRecado].forEach((backdrop) => {
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) fecharModalEl(backdrop);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (els.modalReserva.classList.contains("is-open")) fecharModalEl(els.modalReserva);
  if (els.modalPresente.classList.contains("is-open")) fecharModalEl(els.modalPresente);
  if (els.modalRecado.classList.contains("is-open")) fecharModalEl(els.modalRecado);
});

/* ============================================================================
 * Inicialização
 * ========================================================================== */

async function iniciar() {
  sincronizarBotaoTema();
  aplicarConfigCapa();
  atualizarContagemRegressiva();
  window.setInterval(atualizarContagemRegressiva, 30000);
  configurarScrollInfinito();

  try {
    const resp = await fetch("./data/presentes.json?v=20261206", { cache: "no-store" });
    if (!resp.ok) throw new Error("Falha ao carregar presentes.json");
    const data = await resp.json();
    state.categorias = data.categorias || [];
    state.itens = data.itens || [];
    state.carregando = false;
    atualizarVisibilidadeFiltroPreco();
    renderizarChips();
    renderizarCatalogo();
  } catch (err) {
    state.carregando = false;
    state.erroCatalogo = "Não foi possível carregar a lista de presentes agora. Atualize a página.";
    console.error(err);
    renderizarCatalogo();
  }

  ensureGuestAuth().catch((err) => console.warn("[Auth anônimo]", err));

  await subscribePublicData({
    onReservas: async (reservas) => {
      state.reservasPublicas = reservas || {};
      const estadoConvidado = await carregarEstadoConvidado(state.reservasPublicas);
      state.minhasReservas = estadoConvidado.minhasReservas;
      state.minhasReservasNomes = estadoConvidado.minhasReservasNomes || {};
      state.enderecoLiberado = estadoConvidado.endereco;
      renderizarCatalogo();
    },
    onProgresso: (progresso) => {
      state.progresso = progresso || {};
      renderizarCatalogo();
    },
    onRecados: (recados) => {
      state.recadosAprovados = recados || [];
      renderizarMural();
    },
    onError: (err) => {
      console.error("[Firestore público]", err);
    }
  });
}

iniciar();
