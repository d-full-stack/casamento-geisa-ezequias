# Lista de Presentes — Ezequias e Geisa

Site público, responsivo (*mobile-first*) e sem processo de build para a lista de presentes de casamento de **Ezequias e Geisa** (16/04/2027 às 16h30).

---

## Estrutura de arquivos

```text
/index.html            Página dos convidados
/admin.html            Painel protegido dos noivos
/config.js             Configurações do casal, Pix, Firebase e e-mails autorizados
/firestore.rules       Regras de segurança do Firebase Firestore
/css/style.css         Estilos em papelaria marfim, azul-marinho e serenity (+ tema escuro)
/js/app.js             Lógica da página dos convidados
/js/pix.js             Gerador de BR Code EMV (Pix Copia e Cola + CRC16)
/js/firebase.js        Integração Firebase Authentication + Firestore
/js/admin.js           Lógica do painel administrativo
/js/vendor/qrcode.js   Biblioteca local qrcode-generator (sem dependência externa)
/data/presentes.json   Catálogo com 156 itens e 9 categorias
/assets/casal.jpg      Foto do casal exibida na moldura oval da capa
```

---

## Segurança e dados sensíveis

- O **endereço de entrega** nunca fica salvo no código público. Ele é cadastrado e editado pelo painel `admin.html` na coleção protegida `config/endereco` do Firestore, visível somente para os noivos e para quem reservar um presente físico.
- O painel administrativo aceita apenas os e-mails autorizados em `CONFIG.adminEmails` (`config.js`) e na regra `isAdmin()` de `firestore.rules` (via **Entrar com Google** ou **E-mail/senha** + **Primeiro acesso**).

---

## Como publicar no GitHub Pages

1. Crie um repositório público no GitHub (ex.: `lista-ezequias-geisa`) e envie todos os arquivos desta pasta para a raiz da branch `main`.
2. No GitHub, abra **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**, selecione `main` e `/ (root)`, e salve.
4. No Console do Firebase (**Authentication → Settings → Domínios autorizados**), adicione o domínio publicado (ex.: `seu-usuario.github.io`) para que o botão **Entrar com Google** funcione no ar.

---

## Como editar presentes, preços e links pelo navegador

1. No GitHub, abra `data/presentes.json` e clique em **Edit this file**.
2. No item desejado, você pode preencher:
   - `"linkProduto": "https://..."` para exibir **Ver produto escolhido**.
   - `"preco": 249.90` para atualizar o valor estimado.
   - `"valorCota"` e `"totalCotas"` para presentes divididos em cotas.
   - **Nunca altere o campo `"id"`** depois de publicado.
3. Clique em **Commit changes** para atualizar o site em cerca de 1 minuto.
