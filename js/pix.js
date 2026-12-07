import qrcode from "./vendor/qrcode.js";

/**
 * Remove acentos e caracteres fora do padrão EMV/BCB para nomes e cidades.
 */
export function sanitizarTextoEmv(texto, maxLen) {
  const limpo = String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 $%*+\-./:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return limpo.slice(0, maxLen);
}

/**
 * Formata um campo EMV no padrão TLV: ID (2) + Tamanho (2) + Valor.
 */
function tlv(id, valor) {
  const str = String(valor ?? "");
  const len = String(str.length).padStart(2, "0");
  return `${id}${len}${str}`;
}

/**
 * Calcula CRC16-CCITT (polinômio 0x1021, inicial 0xFFFF) segundo especificação BCB.
 */
export function crc16CCITT(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Gera o texto BR Code (Pix Copia e Cola) no padrão EMV QRCPS.
 * Retorna string vazia e registra aviso no console se `chave` estiver ausente.
 */
export function gerarBrCodePix({ chave, nome, cidade, valor, txid = "***", codigosFixos = null }) {
  const valorNumero = Number(valor);
  if (!Number.isFinite(valorNumero) || valorNumero <= 0) {
    throw new Error("Informe um valor válido maior que zero para gerar o Pix.");
  }

  const valorFormatado = valorNumero.toFixed(2);
  const codigoFixo = codigosFixos?.[valorFormatado];
  if (typeof codigoFixo === "string" && codigoFixo.trim()) {
    return codigoFixo.trim();
  }

  const chaveLimpa = String(chave || "").trim();
  if (!chaveLimpa) {
    console.warn("[Pix] CONFIG.pix.chave está vazia. Pagamento via Pix desativado até o casal preencher.");
    return "";
  }

  const nomeRecebedor = sanitizarTextoEmv(nome || "NOIVOS", 25) || "NOIVOS";
  const cidadeRecebedor = sanitizarTextoEmv(cidade || "BRASIL", 15) || "BRASIL";
  const txidLimpo = sanitizarTextoEmv(txid, 25) || "***";

  const merchantAccountInfo = tlv("00", "BR.GOV.BCB.PIX") + tlv("01", chaveLimpa);
  const additionalData = tlv("05", txidLimpo);

  const semCrc =
    tlv("00", "01") +
    tlv("26", merchantAccountInfo) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", valorFormatado) +
    tlv("58", "BR") +
    tlv("59", nomeRecebedor) +
    tlv("60", cidadeRecebedor) +
    tlv("62", additionalData) +
    "6304";

  return semCrc + crc16CCITT(semCrc);
}

/**
 * Renderiza o QR Code de um payload Pix em SVG nítido e acessível dentro de `container`.
 */
export function renderizarQrCode(container, payload, labelAcessivel = "QR Code Pix") {
  if (!container) return;
  container.innerHTML = "";
  if (!payload) return;

  const qr = qrcode(0, "M");
  qr.addData(payload, "Byte");
  qr.make();

  const svgString = qr.createSvgTag({ cellSize: 5, margin: 3, scalable: true });
  container.innerHTML = svgString;
  const svg = container.querySelector("svg");
  if (svg) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", labelAcessivel);
    svg.removeAttribute("width");
    svg.removeAttribute("height");
  }
}
