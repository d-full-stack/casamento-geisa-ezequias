import { CONFIG } from "../config.js";

const DEMO_STORAGE_KEY = "lista_ezequias_geisa_demo_v1";
const OWN_RESERVATIONS_KEY = "lista_ezequias_geisa_minhas_reservas_v1";
const FIREBASE_SDK_BASE = "https://www.gstatic.com/firebasejs/11.6.1";

const DEFAULT_DEMO_STATE = {
  endereco: "",
  mensagemWhatsapp: "",
  reservasPublico: {},
  reservasPrivado: {},
  pagamentos: [],
  progresso: {},
  recados: [],
  adminLogado: false,
  uid: "demo-guest-local"
};

let fb = null; // Lazy-loaded Firebase modules + instances

export function isFirebaseConfigured() {
  return Boolean(
    CONFIG?.firebase?.apiKey &&
      CONFIG?.firebase?.projectId &&
      CONFIG?.firebase?.authDomain
  );
}

function readDemoState() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DEMO_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_DEMO_STATE),
      ...parsed
    };
  } catch {
    return structuredClone(DEFAULT_DEMO_STATE);
  }
}

function writeDemoState(nextState) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(nextState));
  window.dispatchEvent(new CustomEvent("demo-store-updated"));
}

function getLocalOwnedIds() {
  try {
    const raw = localStorage.getItem(OWN_RESERVATIONS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveLocalOwnedId(itemId) {
  const set = new Set(getLocalOwnedIds());
  set.add(itemId);
  localStorage.setItem(OWN_RESERVATIONS_KEY, JSON.stringify([...set]));
}

function removeLocalOwnedId(itemId) {
  const next = getLocalOwnedIds().filter((id) => id !== itemId);
  localStorage.setItem(OWN_RESERVATIONS_KEY, JSON.stringify(next));
}

async function getFirebase() {
  if (fb) return fb;

  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${FIREBASE_SDK_BASE}/firebase-app.js`),
    import(`${FIREBASE_SDK_BASE}/firebase-auth.js`),
    import(`${FIREBASE_SDK_BASE}/firebase-firestore.js`)
  ]);

  const app =
    appMod.getApps().length > 0
      ? appMod.getApp()
      : appMod.initializeApp(CONFIG.firebase);

  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);

  fb = { app, auth, db, authMod, fsMod };
  return fb;
}

/**
 * Garante autenticação anônima do convidado (invisível) antes de criar registros no Firestore.
 */
export async function ensureGuestAuth() {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    return { uid: state.uid, isDemo: true };
  }

  const { auth, authMod } = await getFirebase();
  if (auth.currentUser) return auth.currentUser;

  const cred = await authMod.signInAnonymously(auth);
  return cred.user;
}

/**
 * Escuta estado público da lista: reservas travadas, progresso das cotas e recados aprovados.
 */
export async function subscribePublicData({
  onReservas,
  onProgresso,
  onRecados,
  onError
}) {
  if (!isFirebaseConfigured()) {
    const emit = () => {
      const state = readDemoState();
      onReservas?.(state.reservasPublico || {});
      onProgresso?.(state.progresso || {});
      const aprovados = (state.recados || [])
        .filter((r) => r.aprovado)
        .sort((a, b) => (b.criadoEmMs || 0) - (a.criadoEmMs || 0));
      onRecados?.(aprovados);
    };

    emit();
    const handler = () => emit();
    window.addEventListener("demo-store-updated", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("demo-store-updated", handler);
      window.removeEventListener("storage", handler);
    };
  }

  try {
    const { db, fsMod } = await getFirebase();
    const unsubs = [];

    unsubs.push(
      fsMod.onSnapshot(
        fsMod.collection(db, "reservas_publico"),
        (snap) => {
          const map = {};
          snap.forEach((docSnap) => {
            map[docSnap.id] = docSnap.data();
          });
          onReservas?.(map);
        },
        onError
      )
    );

    unsubs.push(
      fsMod.onSnapshot(
        fsMod.collection(db, "progresso"),
        (snap) => {
          const map = {};
          snap.forEach((docSnap) => {
            map[docSnap.id] = docSnap.data();
          });
          onProgresso?.(map);
        },
        onError
      )
    );

    const recadosQuery = fsMod.query(
      fsMod.collection(db, "recados"),
      fsMod.where("aprovado", "==", true)
    );

    unsubs.push(
      fsMod.onSnapshot(
        recadosQuery,
        (snap) => {
          const list = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            list.push({
              id: docSnap.id,
              ...data,
              criadoEmMs: data.criadoEm?.toMillis ? data.criadoEm.toMillis() : 0
            });
          });
          list.sort((a, b) => b.criadoEmMs - a.criadoEmMs);
          onRecados?.(list);
        },
        onError
      )
    );

    return () => unsubs.forEach((u) => u());
  } catch (err) {
    onError?.(err);
    return () => {};
  }
}

/**
 * Verifica quais itens reservados pertencem ao convidado atual e recupera o endereço se liberado.
 */
export async function carregarEstadoConvidado(reservasPublicas = {}) {
  const localIds = getLocalOwnedIds();

  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    const minhas = localIds.filter((id) => Boolean(state.reservasPublico?.[id]));
    const nomes = {};
    minhas.forEach((id) => {
      nomes[id] = state.reservasPrivado?.[id]?.nome || "";
    });
    const endereco = minhas.length > 0 ? state.endereco : "";
    return { minhasReservas: new Set(minhas), minhasReservasNomes: nomes, endereco };
  }

  try {
    const { auth, db, fsMod } = await getFirebase();
    const user = auth.currentUser;
    if (!user) {
      return { minhasReservas: new Set(), minhasReservasNomes: {}, endereco: "" };
    }

    const minhas = new Set();
    const nomes = {};
    const candidatos = localIds.filter((id) => Boolean(reservasPublicas[id]));

    await Promise.all(
      candidatos.map(async (itemId) => {
        try {
          const snap = await fsMod.getDoc(fsMod.doc(db, "reservas_privado", itemId));
          if (snap.exists() && snap.data().uid === user.uid) {
            minhas.add(itemId);
            nomes[itemId] = snap.data().nome || "";
          }
        } catch {
          // Item reservado por outro convidado — sem permissão de leitura, esperado.
        }
      })
    );

    let endereco = "";
    if (minhas.size > 0) {
      try {
        const endSnap = await fsMod.getDoc(fsMod.doc(db, "config", "endereco"));
        if (endSnap.exists()) {
          endereco = endSnap.data().texto || "";
        }
      } catch {
        endereco = "";
      }
    }

    return { minhasReservas: minhas, minhasReservasNomes: nomes, endereco };
  } catch {
    return { minhasReservas: new Set(), minhasReservasNomes: {}, endereco: "" };
  }
}

/**
 * Reserva atômica de item físico: grava em lote reservas_publico, reservas_privado e convidados.
 */
export async function reservarItemFisico({ itemId, itemNome, nome, whatsapp }) {
  const nomeLimpo = String(nome || "").trim();
  const whatsappDigitos = String(whatsapp || "").replace(/\D/g, "");

  if (nomeLimpo.length < 2 || nomeLimpo.length > 60) {
    throw new Error("Digite seu nome");
  }
  if (whatsappDigitos.length < 10 || whatsappDigitos.length > 13) {
    throw new Error("Confira o número com DDD");
  }

  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    if (state.reservasPublico[itemId]) {
      const err = new Error("Ops, alguém acabou de reservar este presente.");
      err.code = "already-reserved";
      throw err;
    }
    const agora = Date.now();
    state.reservasPublico[itemId] = { reservado: true, criadoEmMs: agora };
    state.reservasPrivado[itemId] = {
      itemId,
      itemNome,
      nome: nomeLimpo,
      whatsapp: whatsappDigitos,
      uid: state.uid,
      criadoEmMs: agora,
      agradecido: false
    };
    saveLocalOwnedId(itemId);
    writeDemoState(state);
    return { endereco: state.endereco };
  }

  const user = await ensureGuestAuth();
  const { db, fsMod } = await getFirebase();

  const pubRef = fsMod.doc(db, "reservas_publico", itemId);
  const privRef = fsMod.doc(db, "reservas_privado", itemId);
  const guestRef = fsMod.doc(db, "convidados", user.uid);

  const batch = fsMod.writeBatch(db);
  batch.set(pubRef, {
    reservado: true,
    criadoEm: fsMod.serverTimestamp()
  });
  batch.set(privRef, {
    itemId,
    itemNome: String(itemNome).slice(0, 140),
    nome: nomeLimpo,
    whatsapp: whatsappDigitos,
    uid: user.uid,
    criadoEm: fsMod.serverTimestamp(),
    agradecido: false
  });
  batch.set(guestRef, {
    criadoEm: fsMod.serverTimestamp()
  });

  try {
    await batch.commit();
  } catch (err) {
    if (err?.code === "permission-denied" || err?.code === "already-exists") {
      const conflictErr = new Error("Ops, alguém acabou de reservar este presente.");
      conflictErr.code = "already-reserved";
      throw conflictErr;
    }
    throw err;
  }

  saveLocalOwnedId(itemId);

  let endereco = "";
  try {
    const endSnap = await fsMod.getDoc(fsMod.doc(db, "config", "endereco"));
    if (endSnap.exists()) {
      endereco = endSnap.data().texto || "";
    }
  } catch {
    endereco = "";
  }

  return { endereco };
}

/**
 * Registra pagamento informado pelo convidado via Pix com status inicial "informado".
 */
export async function registrarPagamento({ itemId, itemNome, valor, cotas, nome, metodo = "pix", reservarItem = false }) {
  const nomeLimpo = String(nome || "").trim();
  const valorNum = Number(valor);
  const cotasInt = Math.max(1, Math.min(100, Math.round(Number(cotas || 1))));

  if (nomeLimpo.length < 2 || nomeLimpo.length > 60) {
    throw new Error("Informe seu nome (entre 2 e 60 caracteres).");
  }
  if (!Number.isFinite(valorNum) || valorNum < 1 || valorNum > 20000) {
    throw new Error("O valor do presente deve ficar entre R$ 1,00 e R$ 20.000,00.");
  }
  if (metodo !== "pix") {
    throw new Error("Método de pagamento inválido.");
  }

  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    if (reservarItem) {
      if (state.reservasPublico[itemId]) {
        const conflictErr = new Error("Ops, alguém acabou de reservar este presente.");
        conflictErr.code = "already-reserved";
        throw conflictErr;
      }
      state.reservasPublico[itemId] = { reservado: true, criadoEmMs: Date.now() };
    }
    const id = `pag-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    state.pagamentos.unshift({
      id,
      itemId,
      itemNome,
      valor: Number(valorNum.toFixed(2)),
      cotas: cotasInt,
      nome: nomeLimpo,
      metodo,
      status: "informado",
      agradecido: false,
      uid: state.uid,
      criadoEmMs: Date.now()
    });
    writeDemoState(state);
    return { id };
  }

  const user = await ensureGuestAuth();
  const { db, fsMod } = await getFirebase();

  const payload = {
    itemId,
    itemNome: String(itemNome).slice(0, 140),
    valor: Number(valorNum.toFixed(2)),
    cotas: cotasInt,
    nome: nomeLimpo,
    metodo,
    status: "informado",
    agradecido: false,
    uid: user.uid,
    criadoEm: fsMod.serverTimestamp()
  };

  if (reservarItem) {
    const pagRef = fsMod.doc(fsMod.collection(db, "pagamentos"));
    const pubRef = fsMod.doc(db, "reservas_publico", itemId);
    const batch = fsMod.writeBatch(db);
    batch.set(pagRef, payload);
    batch.set(pubRef, {
      reservado: true,
      criadoEm: fsMod.serverTimestamp()
    });

    try {
      await batch.commit();
    } catch (err) {
      if (err?.code === "permission-denied" || err?.code === "already-exists") {
        const conflictErr = new Error("Ops, alguém acabou de reservar este presente.");
        conflictErr.code = "already-reserved";
        throw conflictErr;
      }
      throw err;
    }

    return { id: pagRef.id };
  }

  const ref = await fsMod.addDoc(fsMod.collection(db, "pagamentos"), payload);
  return { id: ref.id };
}

/**
 * Envia recado para moderação dos noivos (aprovado: false por padrão).
 */
export async function enviarRecado({ nome, texto }) {
  const nomeLimpo = String(nome || "").trim();
  const textoLimpo = String(texto || "").trim();

  if (nomeLimpo.length < 2 || nomeLimpo.length > 60) {
    throw new Error("Informe seu nome (entre 2 e 60 caracteres).");
  }
  if (textoLimpo.length < 1 || textoLimpo.length > 300) {
    throw new Error("O recado precisa ter entre 1 e 300 caracteres.");
  }

  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    const id = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    state.recados.unshift({
      id,
      nome: nomeLimpo,
      texto: textoLimpo,
      aprovado: false,
      uid: state.uid,
      criadoEmMs: Date.now()
    });
    writeDemoState(state);
    return { id };
  }

  const user = await ensureGuestAuth();
  const { db, fsMod } = await getFirebase();

  const ref = await fsMod.addDoc(fsMod.collection(db, "recados"), {
    nome: nomeLimpo,
    texto: textoLimpo,
    aprovado: false,
    uid: user.uid,
    criadoEm: fsMod.serverTimestamp()
  });

  return { id: ref.id };
}

/* ============================================================================
 * FUNÇÕES DO PAINEL DOS NOIVOS (admin.html)
 * ========================================================================== */

function getAuthorizedAdminEmails() {
  return Array.isArray(CONFIG?.adminEmails)
    ? CONFIG.adminEmails.map((e) => String(e || "").trim().toLowerCase()).filter(Boolean)
    : [];
}

function isAuthorizedAdminEmail(email) {
  const lista = getAuthorizedAdminEmails();
  if (lista.length === 0) return true;
  return lista.includes(String(email || "").trim().toLowerCase());
}

export async function observeAdminAuth(callback) {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    callback(state.adminLogado ? { email: "noivos@modo-demo.local", isDemo: true } : null);
    const handler = () => {
      const next = readDemoState();
      callback(next.adminLogado ? { email: "noivos@modo-demo.local", isDemo: true } : null);
    };
    window.addEventListener("demo-store-updated", handler);
    return () => window.removeEventListener("demo-store-updated", handler);
  }

  const { auth, authMod } = await getFirebase();
  try {
    const redirectCred = await authMod.getRedirectResult(auth);
    if (redirectCred?.user && !isAuthorizedAdminEmail(redirectCred.user.email)) {
      await authMod.signOut(auth);
      callback(null, "unauthorized");
    }
  } catch (err) {
    console.warn("[Admin Auth Redirect]", err);
  }

  return authMod.onAuthStateChanged(auth, async (user) => {
    if (user && !user.isAnonymous) {
      if (!isAuthorizedAdminEmail(user.email)) {
        await authMod.signOut(auth);
        callback(null, "unauthorized");
        return;
      }
      callback(user);
    } else {
      callback(null);
    }
  });
}

export async function loginAdmin(email, senha) {
  const emailLimpo = String(email || "").trim().toLowerCase();
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    state.adminLogado = true;
    writeDemoState(state);
    return { email: emailLimpo || "noivos@modo-demo.local", isDemo: true };
  }

  if (!isAuthorizedAdminEmail(emailLimpo)) {
    throw new Error("Acesso negado: este e-mail não está autorizado no painel dos noivos.");
  }

  const { auth, authMod } = await getFirebase();
  const cred = await authMod.signInWithEmailAndPassword(auth, emailLimpo, senha);
  if (!isAuthorizedAdminEmail(cred.user?.email)) {
    await authMod.signOut(auth);
    throw new Error("Acesso negado: este e-mail não está autorizado no painel dos noivos.");
  }
  return cred.user;
}

export async function cadastrarAdmin(email, senha) {
  const emailLimpo = String(email || "").trim().toLowerCase();
  if (!emailLimpo || !emailLimpo.includes("@")) {
    throw new Error("Digite um e-mail válido.");
  }
  if (!isAuthorizedAdminEmail(emailLimpo)) {
    throw new Error("Apenas os e-mails autorizados dos noivos podem fazer o primeiro cadastro.");
  }
  if (String(senha || "").length < 6) {
    throw new Error("A senha precisa ter pelo menos 6 caracteres.");
  }

  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    state.adminLogado = true;
    writeDemoState(state);
    return { email: emailLimpo, isDemo: true };
  }

  const { auth, authMod } = await getFirebase();
  const cred = await authMod.createUserWithEmailAndPassword(auth, emailLimpo, senha);
  return cred.user;
}

export async function loginAdminGoogle() {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    state.adminLogado = true;
    writeDemoState(state);
    return { email: "noivos@modo-demo.local", isDemo: true };
  }

  const { auth, authMod } = await getFirebase();
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const cred = await authMod.signInWithPopup(auth, provider);
    if (!isAuthorizedAdminEmail(cred.user?.email)) {
      await authMod.signOut(auth);
      throw new Error("Acesso negado: este Gmail não está autorizado no painel dos noivos.");
    }
    return cred.user;
  } catch (err) {
    if (
      err?.code === "auth/popup-blocked" ||
      err?.code === "auth/operation-not-supported-in-this-environment"
    ) {
      await authMod.signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function logoutAdmin() {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    state.adminLogado = false;
    writeDemoState(state);
    return;
  }

  const { auth, authMod } = await getFirebase();
  await authMod.signOut(auth);
}

export async function redefinirSenhaAdmin(email) {
  const emailLimpo = String(email || "").trim().toLowerCase();
  if (!emailLimpo || !emailLimpo.includes("@")) {
    throw new Error("Digite o seu e-mail autorizado para receber o link de senha.");
  }
  if (!isAuthorizedAdminEmail(emailLimpo)) {
    throw new Error("Este e-mail não está autorizado no painel dos noivos.");
  }
  if (!isFirebaseConfigured()) {
    throw new Error("A redefinição de senha por e-mail funciona após configurar o Firebase.");
  }

  const { auth, authMod } = await getFirebase();
  await authMod.sendPasswordResetEmail(auth, emailLimpo);
}

export async function subscribeAdminData({
  onPagamentos,
  onReservas,
  onRecados,
  onEndereco,
  onMensagemWhatsapp,
  onError
}) {
  if (!isFirebaseConfigured()) {
    const emit = () => {
      const state = readDemoState();
      onPagamentos?.([...(state.pagamentos || [])].sort((a, b) => (b.criadoEmMs || 0) - (a.criadoEmMs || 0)));
      const reservas = Object.values(state.reservasPrivado || {}).sort(
        (a, b) => (b.criadoEmMs || 0) - (a.criadoEmMs || 0)
      );
      onReservas?.(reservas);
      onRecados?.([...(state.recados || [])].sort((a, b) => (b.criadoEmMs || 0) - (a.criadoEmMs || 0)));
      onEndereco?.(state.endereco || "");
      onMensagemWhatsapp?.(state.mensagemWhatsapp || "");
    };
    emit();
    const handler = () => emit();
    window.addEventListener("demo-store-updated", handler);
    return () => window.removeEventListener("demo-store-updated", handler);
  }

  try {
    const { db, fsMod } = await getFirebase();
    const unsubs = [];

    unsubs.push(
      fsMod.onSnapshot(
        fsMod.collection(db, "pagamentos"),
        (snap) => {
          const list = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              ...d,
              criadoEmMs: d.criadoEm?.toMillis ? d.criadoEm.toMillis() : 0
            });
          });
          list.sort((a, b) => b.criadoEmMs - a.criadoEmMs);
          onPagamentos?.(list);
        },
        onError
      )
    );

    unsubs.push(
      fsMod.onSnapshot(
        fsMod.collection(db, "reservas_privado"),
        (snap) => {
          const list = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              ...d,
              criadoEmMs: d.criadoEm?.toMillis ? d.criadoEm.toMillis() : 0
            });
          });
          list.sort((a, b) => b.criadoEmMs - a.criadoEmMs);
          onReservas?.(list);
        },
        onError
      )
    );

    unsubs.push(
      fsMod.onSnapshot(
        fsMod.collection(db, "recados"),
        (snap) => {
          const list = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              ...d,
              criadoEmMs: d.criadoEm?.toMillis ? d.criadoEm.toMillis() : 0
            });
          });
          list.sort((a, b) => b.criadoEmMs - a.criadoEmMs);
          onRecados?.(list);
        },
        onError
      )
    );

    unsubs.push(
      fsMod.onSnapshot(
        fsMod.doc(db, "config", "endereco"),
        (docSnap) => {
          onEndereco?.(docSnap.exists() ? docSnap.data().texto || "" : "");
        },
        onError
      )
    );

    unsubs.push(
      fsMod.onSnapshot(
        fsMod.doc(db, "config", "mensagemWhatsapp"),
        (docSnap) => {
          onMensagemWhatsapp?.(docSnap.exists() ? docSnap.data().texto || "" : "");
        },
        onError
      )
    );

    return () => unsubs.forEach((u) => u());
  } catch (err) {
    onError?.(err);
    return () => {};
  }
}

/**
 * Alterna status de pagamento entre "informado" e "confirmado" e sincroniza progresso/{itemId}.
 */
export async function alternarStatusPagamento(pagamento, novoStatus, isCotaItem = false) {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    const target = state.pagamentos.find((p) => p.id === pagamento.id);
    if (!target) return;
    target.status = novoStatus;

    if (isCotaItem) {
      const totalCotas = state.pagamentos
        .filter((p) => p.itemId === pagamento.itemId && p.status === "confirmado")
        .reduce((acc, p) => acc + Number(p.cotas || 1), 0);
      state.progresso[pagamento.itemId] = { cotasPreenchidas: totalCotas };
    }
    writeDemoState(state);
    return;
  }

  const { db, fsMod } = await getFirebase();
  const pagRef = fsMod.doc(db, "pagamentos", pagamento.id);
  await fsMod.updateDoc(pagRef, { status: novoStatus });

  if (isCotaItem) {
    const q = fsMod.query(
      fsMod.collection(db, "pagamentos"),
      fsMod.where("itemId", "==", pagamento.itemId),
      fsMod.where("status", "==", "confirmado")
    );
    const snap = await fsMod.getDocs(q);
    let totalCotas = 0;
    snap.forEach((docSnap) => {
      totalCotas += Number(docSnap.data().cotas || 1);
    });
    await fsMod.setDoc(
      fsMod.doc(db, "progresso", pagamento.itemId),
      { cotasPreenchidas: totalCotas },
      { merge: true }
    );
  }
}

export async function liberarReservaAdmin(itemId) {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    delete state.reservasPublico[itemId];
    delete state.reservasPrivado[itemId];
    removeLocalOwnedId(itemId);
    writeDemoState(state);
    return;
  }

  const { db, fsMod } = await getFirebase();
  const batch = fsMod.writeBatch(db);
  batch.delete(fsMod.doc(db, "reservas_publico", itemId));
  batch.delete(fsMod.doc(db, "reservas_privado", itemId));
  await batch.commit();
  removeLocalOwnedId(itemId);
}

export async function atualizarRecadoAdmin(recadoId, aprovado) {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    const target = state.recados.find((r) => r.id === recadoId);
    if (target) {
      target.aprovado = Boolean(aprovado);
      writeDemoState(state);
    }
    return;
  }

  const { db, fsMod } = await getFirebase();
  await fsMod.updateDoc(fsMod.doc(db, "recados", recadoId), {
    aprovado: Boolean(aprovado)
  });
}

export async function excluirRecadoAdmin(recadoId) {
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    state.recados = state.recados.filter((r) => r.id !== recadoId);
    writeDemoState(state);
    return;
  }

  const { db, fsMod } = await getFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, "recados", recadoId));
}

export async function alternarAgradecidoAdmin({ tipo, id, valor }) {
  const colecao = tipo === "reserva" ? "reservas_privado" : "pagamentos";

  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    if (tipo === "reserva") {
      if (state.reservasPrivado[id]) {
        state.reservasPrivado[id].agradecido = Boolean(valor);
      }
    } else {
      const target = state.pagamentos.find((p) => p.id === id);
      if (target) target.agradecido = Boolean(valor);
    }
    writeDemoState(state);
    return;
  }

  const { db, fsMod } = await getFirebase();
  await fsMod.updateDoc(fsMod.doc(db, colecao, id), {
    agradecido: Boolean(valor)
  });
}

export async function salvarEnderecoAdmin(texto) {
  const limpo = String(texto || "").trim();
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    state.endereco = limpo;
    writeDemoState(state);
    return;
  }

  const { db, fsMod } = await getFirebase();
  await fsMod.setDoc(
    fsMod.doc(db, "config", "endereco"),
    {
      texto: limpo,
      atualizadoEm: fsMod.serverTimestamp()
    },
    { merge: true }
  );
}

/**
 * Salva o modelo de mensagem do WhatsApp exibido no painel dos noivos.
 */
export async function salvarMensagemWhatsappAdmin(texto) {
  const limpo = String(texto || "").trim();
  if (!isFirebaseConfigured()) {
    const state = readDemoState();
    state.mensagemWhatsapp = limpo;
    writeDemoState(state);
    return;
  }

  const { db, fsMod } = await getFirebase();
  await fsMod.setDoc(
    fsMod.doc(db, "config", "mensagemWhatsapp"),
    {
      texto: limpo,
      atualizadoEm: fsMod.serverTimestamp()
    },
    { merge: true }
  );
}
