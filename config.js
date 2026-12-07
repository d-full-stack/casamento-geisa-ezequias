/**
 * Configurações editáveis da Lista de Presentes — Ezequias e Geisa.
 *
 * Tudo o que o casal precisa personalizar fica neste arquivo.
 * ATENÇÃO: nunca coloque o endereço de entrega aqui, pois este arquivo
 * fica público no GitHub Pages. O endereço fica protegido no Firestore
 * (coleção `config/endereco`) e pode ser editado pelo painel admin.html.
 */
export const CONFIG = {
  casal: "Ezequias e Geisa",
  dataCerimonia: "2027-04-16T16:30:00-03:00",
  localTexto: "16 de abril de 2027 · 16h30",
  mensagemBoasVindas:
    "Estamos começando um novo capítulo e ter você por perto já é o nosso maior presente. Se quiser nos abraçar também por aqui, preparamos esta lista com muito carinho.",

  pix: {
    chave: "244ec754-e678-4814-bbb5-7724270dd73d", // Chave aleatória oficial
    nome: "GEISA DE OLIVEIRA MELO",
    cidade: "HIDROLANDIA",
    codigosFixos: {
      "25.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d520400005303986540525.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***6304369C",
      "30.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d520400005303986540530.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***63044E16",
      "45.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d520400005303986540545.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***6304432C",
      "50.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d520400005303986540550.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***63043BA6",
      "60.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d520400005303986540560.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***6304017E",
      "100.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d5204000053039865406100.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***6304B38F",
      "200.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d5204000053039865406200.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***6304FC96",
      "500.00": "00020126580014BR.GOV.BCB.PIX0136244ec754-e678-4814-bbb5-7724270dd73d5204000053039865406500.005802BR5922GEISA DE OLIVEIRA MELO6011HIDROLANDIA62070503***63045853"
    }
  },

  googleModo: "busca", // "busca" ou "shopping"

  info: {
    voltagem: "220V",
    cores: "Inox, preto e nude (casa branca)"
  },

  /**
   * Lista de e-mails (ex.: Gmail) autorizados a acessar o painel admin.html.
   * Deve conter o mesmo e-mail configurado na regra `isAdmin()` do firestore.rules.
   */
  adminEmails: [
    "ogeisa605@icloud.com",
    "ezequiasflor11@gmail.com",
    "djofeson@gmail.com"
  ],

  /**
   * Cole aqui o objeto `firebaseConfig` obtido no Console do Firebase
   * (Configurações do projeto -> Seus aplicativos -> Web).
   * Enquanto `apiKey` estiver vazio, o site funciona em modo demonstração local.
   */
  firebase: {
    apiKey: "AIzaSyDeIdAkNAKq9oYQkLaFYhwkHuOK8ckMkok",
    authDomain: "casamento-geisa.firebaseapp.com",
    projectId: "casamento-geisa",
    storageBucket: "casamento-geisa.firebasestorage.app",
    messagingSenderId: "342013280233",
    appId: "1:342013280233:web:a6e959ac0dfc1037f9d578",
    measurementId: "G-TBC8GTDBFP"
  }
};
