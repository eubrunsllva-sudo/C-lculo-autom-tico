// ─────────────────────────────────────────────────────────────────────────────
// LÓGICA DE LEITURA E PROCESSAMENTO DO PDF
// ─────────────────────────────────────────────────────────────────────────────
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { buscarNoCatalogo } from './catalogo.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const converterNumeroBr = (valor) => {
  if (!valor) return 0;
  const limpo = valor.replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.');
  return parseFloat(limpo) || 0;
};

// Remove texto sobreposto gerado pelo sistema (Beneficiamento/Crise intercalados)
const limparDescricao = (desc) => {
  desc = desc.trim();
  desc = desc.replace(/^(Crise|Beneficiamento|Filme|Digital)\s+/i, '');
  desc = desc.replace(/^Beneficia([A-Z])/, '$1');
  desc = desc.replace(/^Benefici([A-Z])/, '$1');

  const palavras = desc.split(' ');
  const limpas = palavras.map(palavra => {
    let transicoes = 0;
    for (let i = 0; i < palavra.length - 1; i++) {
      const a = palavra[i], b = palavra[i + 1];
      if (a === a.toLowerCase() && a !== a.toUpperCase() &&
          b === b.toUpperCase() && b !== b.toLowerCase()) {
        transicoes++;
      }
    }
    if (transicoes >= 2) return palavra.replace(/[a-z]/g, '');
    if (/^[a-z][A-Z]/.test(palavra)) return palavra.replace(/^[a-z]+/, '');
    return palavra;
  });

  return limpas.filter(Boolean).join(' ').trim();
};

// Processa o arquivo PDF e retorna { tipoRelatorio, agrupados, naoReconhecidos }
export const processarPDF = async (arquivo) => {
  const buffer = await arquivo.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;

  let todasPalavras = [];
  let eEst02 = false;
  let eEst04 = false;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1 });

    for (const item of content.items) {
      const x0 = item.transform[4];
      const top = viewport.height - item.transform[5];
      const texto = item.str.trim();

      // Detecta qual é o relatório
      if (texto.includes('Abaixo do P.P.')) eEst02 = true;
      if (texto.toLowerCase().includes('balanco por material') || texto.toLowerCase().includes('balanço por material')) {
        eEst04 = true;
      }

      if (texto) {
        todasPalavras.push({ text: texto, x0, top, pagina: i });
      }
    }
  }

  let tipoRelatorio = 'EST01 — Estoque - Empenho';
  if (eEst02) tipoRelatorio = 'EST02 — Ponto de Pedir';
  if (eEst04) tipoRelatorio = 'EST04 — Balanço de Estoque';

  // Agrupa palavras por linha (página + posição vertical)
  const linhaMap = {};
  for (const w of todasPalavras) {
    const chave = `${w.pagina}_${Math.round(w.top)}`;
    if (!linhaMap[chave]) linhaMap[chave] = [];
    linhaMap[chave].push(w);
  }

  const agrupados = {};
  const naoReconhecidos = [];

  for (const chave of Object.keys(linhaMap)) {
    const linha = linhaMap[chave].sort((a, b) => a.x0 - b.x0);

    // Linha de item: começa com código 5 dígitos em x0 <= 15
    const primeiro = linha[0];
    if (!primeiro || !/^\d{5}$/.test(primeiro.text) || primeiro.x0 > 15) continue;

    // Descrição: palavras entre x0=44 e x0=235
    const descWords = linha.filter(w => w.x0 >= 44 && w.x0 <= 235).map(w => w.text);
    const descTexto = limparDescricao(descWords.join(' '));
    if (!descTexto) continue;

    let areaFaltante = 0;

    // Lógica condicional de extração baseada no tipo de relatório
    if (eEst04) {
      // No EST04 (Balanço), o valor alvo é a "Qtd.estoque" (número positivo após a descrição)
      const numerosDepoisDesc = linha.filter(w => w.x0 > 235 && /^[\d.,]+$/.test(w.text));
      if (numerosDepoisDesc.length > 0) {
        areaFaltante = Math.abs(converterNumeroBr(numerosDepoisDesc[0].text));
      }
    } else {
      // No EST01/EST02, o valor alvo é o último déficit (número negativo)
      const negativo = linha.find(w => /^-[\d.,]+$/.test(w.text));
      if (negativo) {
        areaFaltante = Math.abs(converterNumeroBr(negativo.text));
      }
    }

    if (areaFaltante <= 0) continue;

    // Largura em mm
    const mmMatch = descTexto.match(/(\d+)\s*[mM][mM]/);
    const larguraMm = mmMatch ? parseFloat(mmMatch[1]) : 0;
    if (larguraMm <= 0) continue;

    const bobinas = Math.ceil((areaFaltante / (larguraMm / 1000)) / 1000);
    const item = { desc: descTexto, largura: larguraMm, area: areaFaltante, bobinas };

    const encontrado = buscarNoCatalogo(descTexto);
    if (!encontrado) {
      naoReconhecidos.push(item);
      continue;
    }

    const { categoria } = encontrado;
    if (!agrupados[categoria]) agrupados[categoria] = [];
    agrupados[categoria].push(item);
  }

  // Ordena categorias alfabeticamente e itens por largura
  const ordenado = {};
  Object.keys(agrupados).sort().forEach(cat => {
    ordenado[cat] = agrupados[cat].sort((a, b) => a.largura - b.largura);
  });

  return { tipoRelatorio, agrupados: ordenado, naoReconhecidos };
};