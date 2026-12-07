import {
  alternarAgradecidoAdmin,
  alternarStatusPagamento,
  atualizarRecadoAdmin,
  cadastrarAdmin,
  excluirRecadoAdmin,
  isFirebaseConfigured,
  liberarReservaAdmin,
  loginAdmin,
  loginAdminGoogle,
  logoutAdmin,
  observeAdminAuth,
  redefinirSenhaAdmin,
  salvarEnderecoAdmin,
  salvarMensagemWhatsappAdmin,
  subscribeAdminData
} from "./firebase.js";

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

const DEFAULT_MENSAGEM_WHATSAPP =
  'Olá, {nome}! Aqui é Ezequias e Geisa. Passando para agradecer pelo carinho com o presente "{presente}" da nossa lista de casamento!';

const adminState = {
  user: null,
  unsubData: null,
  cotaItemIds: new Set(),
  pagamentos: [],
  reservas: [],
  recados: [],
  endereco: "",
  mensagemWhatsapp: DEFAULT_MENSAGEM_WHATSAPP,
  abaAtiva: "pagamentos",
  modoLogin: "login",
  apenasPendentesAgradecimento: false
};

const els = {
  loginView: document.getElementById("admin-login-view"),
  dashboardView: document.getElementById("admin-dashboard-view"),
  btnLogout: document.getElementById("btn-logout"),
  demoLoginAviso: document.getElementById("demo-login-aviso"),
  demoDashboardAviso: document.getElementById("demo-dashboard-aviso"),
  formLogin: document.getElementById("form-admin-login"),
  tabAdminEntrar: document.getElementById("tab-admin-entrar"),
  tabAdminCadastro: document.getElementById("tab-admin-cadastro"),
  hintPrimeiroAcesso: document.getElementById("hint-primeiro-acesso"),
  btnLoginGoogle: document.getElementById("btn-login-google"),
  emailInput: document.getElementById("admin-email"),
  senhaInput: document.getElementById("admin-senha"),
  campoConfirmarSenha: document.getElementById("campo-confirmar-senha"),
  senhaConfirmarInput: document.getElementById("admin-senha-confirmar"),
  loginFeedback: document.getElementById("login-feedback"),
  loginErro: document.getElementById("login-erro"),
  btnLoginSubmit: document.getElementById("btn-login-submit"),
  btnEsqueciSenha: document.getElementById("btn-esqueci-senha"),

  statConfirmado: document.getElementById("stat-confirmado"),
  statInformado: document.getElementById("stat-informado"),
  statCotas: document.getElementById("stat-cotas"),
  statReservas: document.getElementById("stat-reservas"),

  listaPagamentos: document.getElementById("lista-pagamentos"),
  emptyPagamentos: document.getElementById("empty-pagamentos"),
  listaReservas: document.getElementById("lista-reservas"),
  emptyReservas: document.getElementById("empty-reservas"),
  listaRecados: document.getElementById("lista-recados"),
  emptyRecados: document.getElementById("empty-recados"),
  listaAgradecimentos: document.getElementById("lista-agradecimentos"),
  emptyAgradecimentos: document.getElementById("empty-agradecimentos"),
  filtroPendentes: document.getElementById("filtro-agradecimentos-pendentes"),
  btnExportarCsv: document.getElementById("btn-exportar-csv"),

  formEndereco: document.getElementById("form-endereco"),
  inputEndereco: document.getElementById("input-endereco"),
  enderecoFeedback: document.getElementById("endereco-feedback"),
  enderecoErro: document.getElementById("endereco-erro"),
  btnSalvarEndereco: document.getElementById("btn-salvar-endereco"),

  formWhatsapp: document.getElementById("form-whatsapp"),
  inputMensagemWhatsapp: document.getElementById("input-mensagem-whatsapp"),
  whatsappPreview: document.getElementById("whatsapp-preview"),
  whatsappFeedback: document.getElementById("whatsapp-feedback"),
  whatsappErro: document.getElementById("whatsapp-erro"),
  btnRestaurarWhatsapp: document.getElementById("btn-restaurar-whatsapp"),
  btnSalvarWhatsapp: document.getElementById("btn-salvar-whatsapp")
};

function escapeHtml(texto) {
  const div = document.createElement("div");
  div.textContent = String(texto ?? "");
  return div.innerHTML;
}

function formatarDataHora(ms) {
  if (!ms) return "Agora";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(ms));
}

function formatarWhatsapp(digitos) {
  const limpo = String(digitos || "").replace(/\D/g, "");
  if (limpo.length === 11) {
    return `(${limpo.slice(0, 2)}) ${limpo.slice(2, 7)}-${limpo.slice(7)}`;
  }
  if (limpo.length === 10) {
    return `(${limpo.slice(0, 2)}) ${limpo.slice(2, 6)}-${limpo.slice(6)}`;
  }
  return limpo;
}

function formatarMensagemWhatsapp(template, nomeConvidado, itemNome) {
  const base = String(template || "").trim() || DEFAULT_MENSAGEM_WHATSAPP;
  const nomeCompleto = String(nomeConvidado || "convidado(a)").trim() || "convidado(a)";
  const primeiroNome = nomeCompleto.split(/\s+/)[0] || nomeCompleto;
  const presente = String(itemNome || "da lista").trim() || "da lista";

  return base
    .replace(/\{nomeCompleto\}/gi, () => nomeCompleto)
    .replace(/\{nome\}/gi, () => primeiroNome)
    .replace(/\{presente\}/gi, () => presente);
}

function atualizarPreviewWhatsapp(texto) {
  if (!els.whatsappPreview) return;
  const modelo = texto !== undefined ? texto : els.inputMensagemWhatsapp.value;
  els.whatsappPreview.textContent = formatarMensagemWhatsapp(
    modelo,
    "Ana Clara",
    "Jogo de Taças de Cristal"
  );
}

function linkWhatsapp(digitos, nomeConvidado, itemNome) {
  const limpo = String(digitos || "").replace(/\D/g, "");
  const comDdi = limpo.startsWith("55") ? limpo : `55${limpo}`;
  const msg = encodeURIComponent(
    formatarMensagemWhatsapp(adminState.mensagemWhatsapp, nomeConvidado, itemNome)
  );
  return `https://wa.me/${comDdi}?text=${msg}`;
}

async function carregarCatalogoCotas() {
  try {
    const resp = await fetch("./data/presentes.json?v=20261206", { cache: "no-store" });
    if (!resp.ok) return;
    const data = await resp.json();
    const ids = (data.itens || [])
      .filter((item) => item.tipo === "cota" && Number(item.valorCota) > 0 && Number(item.totalCotas) > 0)
      .map((item) => item.id);
    adminState.cotaItemIds = new Set(ids);
  } catch {
    adminState.cotaItemIds = new Set();
  }
}

function renderizarResumo() {
  const confirmados = adminState.pagamentos.filter((p) => p.status === "confirmado");
  const informados = adminState.pagamentos.filter((p) => p.status !== "confirmado");

  const totalConfirmado = confirmados.reduce((acc, p) => acc + Number(p.valor || 0), 0);
  const totalInformado = informados.reduce((acc, p) => acc + Number(p.valor || 0), 0);
  const totalCotas = confirmados
    .filter((p) => adminState.cotaItemIds.has(p.itemId))
    .reduce((acc, p) => acc + Number(p.cotas || 1), 0);

  els.statConfirmado.textContent = brl.format(totalConfirmado);
  els.statInformado.textContent = brl.format(totalInformado);
  els.statCotas.textContent = String(totalCotas);
  els.statReservas.textContent = String(adminState.reservas.length);
}

function renderizarPagamentos() {
  els.listaPagamentos.innerHTML = "";
  if (adminState.pagamentos.length === 0) {
    els.emptyPagamentos.hidden = false;
    return;
  }
  els.emptyPagamentos.hidden = true;

  adminState.pagamentos.forEach((pag) => {
    const confirmado = pag.status === "confirmado";
    const row = document.createElement("article");
    row.className = "admin-row";
    row.innerHTML = `
      <div class="admin-row-main">
        <p class="admin-row-title">${escapeHtml(pag.nome)} · ${brl.format(Number(pag.valor || 0))}</p>
        <p class="admin-row-meta">
          ${escapeHtml(pag.itemNome || pag.itemId)}
          ${Number(pag.cotas) > 1 ? `(${pag.cotas} cotas)` : ""} ·
          Método: Pix ·
          Status: <strong>${confirmado ? "Confirmado" : "Informado"}</strong> ·
          ${formatarDataHora(pag.criadoEmMs)}
        </p>
      </div>
      <div class="admin-row-actions"></div>
    `;

    const actions = row.querySelector(".admin-row-actions");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = confirmado ? "btn btn-ghost" : "btn btn-primary";
    btn.textContent = confirmado ? "Desfazer" : "Confirmar";
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        await alternarStatusPagamento(
          pag,
          confirmado ? "informado" : "confirmado",
          adminState.cotaItemIds.has(pag.itemId)
        );
      } finally {
        btn.disabled = false;
      }
    });
    actions.appendChild(btn);
    els.listaPagamentos.appendChild(row);
  });
}

function renderizarReservas() {
  els.listaReservas.innerHTML = "";
  if (adminState.reservas.length === 0) {
    els.emptyReservas.hidden = false;
    return;
  }
  els.emptyReservas.hidden = true;

  adminState.reservas.forEach((res) => {
    const row = document.createElement("article");
    row.className = "admin-row";
    row.innerHTML = `
      <div class="admin-row-main">
        <p class="admin-row-title">${escapeHtml(res.itemNome || res.itemId)}</p>
        <p class="admin-row-meta">
          Reservado por <strong>${escapeHtml(res.nome)}</strong> ·
          WhatsApp: ${escapeHtml(formatarWhatsapp(res.whatsapp))} ·
          ${formatarDataHora(res.criadoEmMs)}
        </p>
      </div>
      <div class="admin-row-actions">
        <a class="btn btn-secondary" href="${linkWhatsapp(res.whatsapp, res.nome, res.itemNome || res.itemId)}" target="_blank" rel="noopener noreferrer">
          Abrir WhatsApp
        </a>
      </div>
    `;

    const actions = row.querySelector(".admin-row-actions");
    const btnLiberar = document.createElement("button");
    btnLiberar.type = "button";
    btnLiberar.className = "btn btn-danger";
    btnLiberar.textContent = "Liberar reserva";
    btnLiberar.addEventListener("click", async () => {
      if (!window.confirm(`Liberar a reserva de "${res.itemNome || res.itemId}" feita por ${res.nome}?`)) {
        return;
      }
      btnLiberar.disabled = true;
      try {
        await liberarReservaAdmin(res.itemId || res.id);
      } finally {
        btnLiberar.disabled = false;
      }
    });
    actions.appendChild(btnLiberar);
    els.listaReservas.appendChild(row);
  });
}

function renderizarRecados() {
  els.listaRecados.innerHTML = "";
  if (adminState.recados.length === 0) {
    els.emptyRecados.hidden = false;
    return;
  }
  els.emptyRecados.hidden = true;

  adminState.recados.forEach((rec) => {
    const row = document.createElement("article");
    row.className = "admin-row";
    row.innerHTML = `
      <div class="admin-row-main">
        <p class="admin-row-title">${escapeHtml(rec.nome)} · ${rec.aprovado ? "Visível no mural" : "Aguardando aprovação"}</p>
        <p class="admin-row-meta">“${escapeHtml(rec.texto)}”</p>
      </div>
      <div class="admin-row-actions"></div>
    `;

    const actions = row.querySelector(".admin-row-actions");

    const btnToggle = document.createElement("button");
    btnToggle.type = "button";
    btnToggle.className = rec.aprovado ? "btn btn-ghost" : "btn btn-primary";
    btnToggle.textContent = rec.aprovado ? "Ocultar" : "Aprovar";
    btnToggle.addEventListener("click", async () => {
      btnToggle.disabled = true;
      try {
        await atualizarRecadoAdmin(rec.id, !rec.aprovado);
      } finally {
        btnToggle.disabled = false;
      }
    });

    const btnExcluir = document.createElement("button");
    btnExcluir.type = "button";
    btnExcluir.className = "btn btn-danger";
    btnExcluir.textContent = "Excluir";
    btnExcluir.addEventListener("click", async () => {
      if (!window.confirm(`Excluir o recado de ${rec.nome}?`)) return;
      btnExcluir.disabled = true;
      try {
        await excluirRecadoAdmin(rec.id);
      } finally {
        btnExcluir.disabled = false;
      }
    });

    actions.append(btnToggle, btnExcluir);
    els.listaRecados.appendChild(row);
  });
}

function montarListaAgradecimentos() {
  const pagamentos = adminState.pagamentos.map((p) => ({
    tipo: "pagamento",
    id: p.id,
    nome: p.nome,
    item: p.itemNome || p.itemId,
    detalhe: `${brl.format(Number(p.valor || 0))} (Pix · ${p.status})`,
    contato: "",
    agradecido: Boolean(p.agradecido),
    criadoEmMs: p.criadoEmMs || 0
  }));

  const reservas = adminState.reservas.map((r) => ({
    tipo: "reserva",
    id: r.itemId || r.id,
    nome: r.nome,
    item: r.itemNome || r.itemId,
    detalhe: `Reserva física · WhatsApp ${formatarWhatsapp(r.whatsapp)}`,
    contato: r.whatsapp,
    agradecido: Boolean(r.agradecido),
    criadoEmMs: r.criadoEmMs || 0
  }));

  return [...pagamentos, ...reservas].sort((a, b) => b.criadoEmMs - a.criadoEmMs);
}

function renderizarAgradecimentos() {
  const todos = montarListaAgradecimentos();
  const filtrados = adminState.apenasPendentesAgradecimento
    ? todos.filter((item) => !item.agradecido)
    : todos;

  els.listaAgradecimentos.innerHTML = "";
  if (filtrados.length === 0) {
    els.emptyAgradecimentos.hidden = false;
    return;
  }
  els.emptyAgradecimentos.hidden = true;

  filtrados.forEach((entry) => {
    const row = document.createElement("article");
    row.className = "admin-row";
    row.innerHTML = `
      <div class="admin-row-main">
        <p class="admin-row-title">${escapeHtml(entry.nome)} — ${escapeHtml(entry.item)}</p>
        <p class="admin-row-meta">${escapeHtml(entry.detalhe)}</p>
      </div>
      <div class="admin-row-actions">
        <label class="check-label">
          <input type="checkbox" ${entry.agradecido ? "checked" : ""} />
          <span>Marcar como agradecido</span>
        </label>
      </div>
    `;

    const checkbox = row.querySelector("input[type='checkbox']");
    checkbox.addEventListener("change", async () => {
      checkbox.disabled = true;
      try {
        await alternarAgradecidoAdmin({
          tipo: entry.tipo,
          id: entry.id,
          valor: checkbox.checked
        });
      } finally {
        checkbox.disabled = false;
      }
    });

    els.listaAgradecimentos.appendChild(row);
  });
}

function exportarCsvAgradecimentos() {
  const linhas = montarListaAgradecimentos();
  const cabecalho = ["Tipo", "Convidado", "Presente", "Detalhe", "WhatsApp", "Agradecido", "Data"];
  const escaparCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  const csvRows = [
    cabecalho.map(escaparCsv).join(";"),
    ...linhas.map((l) =>
      [
        l.tipo === "reserva" ? "Reserva física" : "Pagamento",
        l.nome,
        l.item,
        l.detalhe,
        l.contato || "",
        l.agradecido ? "Sim" : "Não",
        formatarDataHora(l.criadoEmMs)
      ]
        .map(escaparCsv)
        .join(";")
    )
  ];

  const blob = new Blob(["\uFEFF" + csvRows.join("\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "agradecimentos-ezequias-e-geisa.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function renderizarTudo() {
  renderizarResumo();
  renderizarPagamentos();
  renderizarReservas();
  renderizarRecados();
  renderizarAgradecimentos();
}

function trocarAbaAdmin(aba) {
  adminState.abaAtiva = aba;
  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.adminTab === aba));
  });
  ["pagamentos", "reservas", "recados", "agradecimentos", "endereco", "whatsapp"].forEach((id) => {
    const sec = document.getElementById(`sec-${id}`);
    if (sec) sec.hidden = id !== aba;
  });
}

document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
  btn.addEventListener("click", () => trocarAbaAdmin(btn.dataset.adminTab));
});

els.filtroPendentes.addEventListener("change", () => {
  adminState.apenasPendentesAgradecimento = els.filtroPendentes.checked;
  renderizarAgradecimentos();
});

els.btnExportarCsv.addEventListener("click", exportarCsvAgradecimentos);

els.formEndereco.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.enderecoFeedback.hidden = true;
  els.enderecoErro.hidden = true;
  els.btnSalvarEndereco.disabled = true;
  els.btnSalvarEndereco.textContent = "Salvando...";

  try {
    await salvarEnderecoAdmin(els.inputEndereco.value);
    els.enderecoFeedback.textContent = "Endereço atualizado com sucesso.";
    els.enderecoFeedback.hidden = false;
  } catch (err) {
    els.enderecoErro.textContent = err.message || "Erro ao salvar o endereço.";
    els.enderecoErro.hidden = false;
  } finally {
    els.btnSalvarEndereco.disabled = false;
    els.btnSalvarEndereco.textContent = "Salvar endereço";
  }
});

els.inputMensagemWhatsapp.addEventListener("input", () => {
  atualizarPreviewWhatsapp();
});

els.btnRestaurarWhatsapp.addEventListener("click", () => {
  els.whatsappFeedback.hidden = true;
  els.whatsappErro.hidden = true;
  els.inputMensagemWhatsapp.value = DEFAULT_MENSAGEM_WHATSAPP;
  atualizarPreviewWhatsapp(DEFAULT_MENSAGEM_WHATSAPP);
});

els.formWhatsapp.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.whatsappFeedback.hidden = true;
  els.whatsappErro.hidden = true;

  const texto = els.inputMensagemWhatsapp.value.trim();
  if (!texto) {
    els.whatsappErro.textContent = "Digite uma mensagem ou clique em Restaurar padrão.";
    els.whatsappErro.hidden = false;
    return;
  }

  els.btnSalvarWhatsapp.disabled = true;
  els.btnSalvarWhatsapp.textContent = "Salvando...";

  try {
    await salvarMensagemWhatsappAdmin(texto);
    els.whatsappFeedback.textContent = "Mensagem padrão do WhatsApp atualizada com sucesso.";
    els.whatsappFeedback.hidden = false;
  } catch (err) {
    els.whatsappErro.textContent = err.message || "Erro ao salvar a mensagem.";
    els.whatsappErro.hidden = false;
  } finally {
    els.btnSalvarWhatsapp.disabled = false;
    els.btnSalvarWhatsapp.textContent = "Salvar mensagem";
  }
});

function definirModoLogin(modo) {
  adminState.modoLogin = modo === "cadastro" ? "cadastro" : "login";
  const isCadastro = adminState.modoLogin === "cadastro";

  els.tabAdminEntrar.setAttribute("aria-selected", String(!isCadastro));
  els.tabAdminCadastro.setAttribute("aria-selected", String(isCadastro));
  els.hintPrimeiroAcesso.hidden = !isCadastro;
  els.campoConfirmarSenha.hidden = !isCadastro;
  els.senhaConfirmarInput.required = isCadastro;
  els.btnEsqueciSenha.hidden = isCadastro;
  els.senhaInput.autocomplete = isCadastro ? "new-password" : "current-password";
  els.loginFeedback.hidden = true;
  els.loginErro.hidden = true;

  if (!isFirebaseConfigured()) {
    els.btnLoginSubmit.textContent = isCadastro ? "Criar acesso demo" : "Entrar no modo demonstração";
  } else {
    els.btnLoginSubmit.textContent = isCadastro ? "Cadastrar e entrar" : "Entrar";
  }
}

els.tabAdminEntrar.addEventListener("click", () => definirModoLogin("login"));
els.tabAdminCadastro.addEventListener("click", () => definirModoLogin("cadastro"));

els.btnLoginGoogle.addEventListener("click", async () => {
  els.loginFeedback.hidden = true;
  els.loginErro.hidden = true;
  els.btnLoginGoogle.disabled = true;
  const labelSpan = els.btnLoginGoogle.querySelector("span");
  if (labelSpan) labelSpan.textContent = "Conectando com Google...";

  try {
    await loginAdminGoogle();
  } catch (err) {
    if (err?.code === "auth/popup-closed-by-user") {
      els.loginErro.textContent = "Login com Google cancelado.";
    } else {
      els.loginErro.textContent = err.message || "Não foi possível entrar com Google.";
    }
    els.loginErro.hidden = false;
  } finally {
    els.btnLoginGoogle.disabled = false;
    if (labelSpan) labelSpan.textContent = "Entrar com Google";
  }
});

els.btnEsqueciSenha.addEventListener("click", async () => {
  els.loginFeedback.hidden = true;
  els.loginErro.hidden = true;
  const email = els.emailInput.value.trim();

  if (!email) {
    els.loginErro.textContent =
      "Digite seu e-mail autorizado acima para receber o link de criar ou redefinir sua senha.";
    els.loginErro.hidden = false;
    els.emailInput.focus();
    return;
  }

  els.btnEsqueciSenha.disabled = true;
  els.btnEsqueciSenha.textContent = "Enviando e-mail...";

  try {
    await redefinirSenhaAdmin(email);
    els.loginFeedback.textContent =
      "Pronto! Se este e-mail estiver cadastrado no Firebase Authentication, você receberá um link para criar ou redefinir sua senha (confira também o spam).";
    els.loginFeedback.hidden = false;
  } catch (err) {
    els.loginErro.textContent = err.message || "Não foi possível enviar o e-mail de redefinição.";
    els.loginErro.hidden = false;
  } finally {
    els.btnEsqueciSenha.disabled = false;
    els.btnEsqueciSenha.textContent = "Esqueci minha senha";
  }
});

els.formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.loginFeedback.hidden = true;
  els.loginErro.hidden = true;

  const email = els.emailInput.value.trim();
  const senha = els.senhaInput.value;
  const isCadastro = adminState.modoLogin === "cadastro";

  if (isCadastro) {
    if (senha.length < 6) {
      els.loginErro.textContent = "A senha precisa ter pelo menos 6 caracteres.";
      els.loginErro.hidden = false;
      els.senhaInput.focus();
      return;
    }
    if (senha !== els.senhaConfirmarInput.value) {
      els.loginErro.textContent = "As duas senhas digitadas não conferem.";
      els.loginErro.hidden = false;
      els.senhaConfirmarInput.focus();
      return;
    }
  }

  els.btnLoginSubmit.disabled = true;
  els.btnLoginSubmit.textContent = isCadastro ? "Cadastrando..." : "Entrando...";

  try {
    if (isCadastro) {
      await cadastrarAdmin(email, senha);
    } else {
      await loginAdmin(email, senha);
    }
  } catch (err) {
    if (isCadastro && err?.code === "auth/email-already-in-use") {
      definirModoLogin("login");
      els.emailInput.value = email;
      els.loginErro.textContent =
        "Este e-mail já foi cadastrado antes. Digite sua senha abaixo para entrar (ou clique em Esqueci minha senha).";
    } else if (
      err?.code === "auth/invalid-credential" ||
      err?.code === "auth/wrong-password" ||
      err?.code === "auth/user-not-found"
    ) {
      els.loginErro.textContent =
        "E-mail ou senha incorretos. Se ainda não criou sua senha, use a aba Primeiro acesso acima.";
    } else if (err?.code === "auth/weak-password") {
      els.loginErro.textContent = "Escolha uma senha mais forte com pelo menos 6 caracteres.";
    } else {
      els.loginErro.textContent = err.message || "Não foi possível entrar no painel.";
    }
    els.loginErro.hidden = false;
  } finally {
    els.btnLoginSubmit.disabled = false;
    els.btnLoginSubmit.textContent = !isFirebaseConfigured()
      ? adminState.modoLogin === "cadastro"
        ? "Criar acesso demo"
        : "Entrar no modo demonstração"
      : adminState.modoLogin === "cadastro"
        ? "Cadastrar e entrar"
        : "Entrar";
  }
});

els.btnLogout.addEventListener("click", async () => {
  await logoutAdmin();
});

async function iniciar() {
  const isDemo = !isFirebaseConfigured();
  els.demoLoginAviso.hidden = !isDemo;
  els.demoDashboardAviso.hidden = !isDemo;

  if (isDemo) {
    els.emailInput.required = false;
    els.senhaInput.required = false;
    els.emailInput.value = "noivos@modo-demo.local";
    els.btnLoginSubmit.textContent = "Entrar no modo demonstração";
  }

  await carregarCatalogoCotas();

  await observeAdminAuth(async (user, motivo) => {
    adminState.user = user;
    if (adminState.unsubData) {
      adminState.unsubData();
      adminState.unsubData = null;
    }

    if (!user) {
      els.loginView.hidden = false;
      els.dashboardView.hidden = true;
      els.btnLogout.hidden = true;
      if (motivo === "unauthorized") {
        els.loginErro.textContent =
          "Acesso negado: este Gmail não está autorizado no painel dos noivos.";
        els.loginErro.hidden = false;
      }
      return;
    }

    els.loginView.hidden = true;
    els.dashboardView.hidden = false;
    els.btnLogout.hidden = false;

    adminState.unsubData = await subscribeAdminData({
      onPagamentos: (lista) => {
        adminState.pagamentos = lista;
        renderizarTudo();
      },
      onReservas: (lista) => {
        adminState.reservas = lista;
        renderizarTudo();
      },
      onRecados: (lista) => {
        adminState.recados = lista;
        renderizarTudo();
      },
      onEndereco: (texto) => {
        adminState.endereco = texto;
        if (document.activeElement !== els.inputEndereco) {
          els.inputEndereco.value = texto;
        }
      },
      onMensagemWhatsapp: (texto) => {
        adminState.mensagemWhatsapp = texto || DEFAULT_MENSAGEM_WHATSAPP;
        if (document.activeElement !== els.inputMensagemWhatsapp) {
          els.inputMensagemWhatsapp.value = adminState.mensagemWhatsapp;
        }
        atualizarPreviewWhatsapp(adminState.mensagemWhatsapp);
        renderizarReservas();
      },
      onError: (err) => {
        console.error("[Admin Firestore]", err);
      }
    });
  });
}

iniciar();
