// ─────────────────────────────────────────────────────────────────────────────
// LÓGICA DE EXPORTAÇÃO PARA PDF
// ─────────────────────────────────────────────────────────────────────────────
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const COLUNAS = {
  0: { cellWidth: 88 },
  1: { cellWidth: 26, halign: 'center' },
  2: { cellWidth: 36, halign: 'center' },
  3: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
};

const linhasDeTabela = (itens) =>
  itens.map(item => [item.desc, `${item.largura} mm`, item.area.toFixed(2), item.bobinas]);

export const exportarParaPDF = (materiaisAgrupados, naoReconhecidos, tipoRelatorio) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const dataAtual = new Date().toLocaleDateString('pt-BR');
  const larguraPagina = doc.internal.pageSize.getWidth();

  const cabecalho = (data) => {
    // Evita redesenhar o cabeçalho na primeira página (já foi desenhado antes)
    if (data && data.pageNumber === 1) return;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(80);
    doc.text('Calculadora de Bobinas', 14, 9);
    doc.text(dataAtual, larguraPagina - 14, 9, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(130);
    doc.text(tipoRelatorio, 14, 15);
    doc.setDrawColor(210);
    doc.line(14, 18, larguraPagina - 14, 18);
  };

  const tituloCategoria = (nome, y, cor = [30, 41, 59], corLinha = [59, 130, 246]) => {
    doc.setFontSize(12);
    doc.setTextColor(...cor);
    doc.setFont('helvetica', 'bold');
    doc.text(nome, 14, y);
    doc.setDrawColor(...corLinha);
    doc.setLineWidth(0.7);
    doc.line(14, y + 5, 40, y + 5);
    doc.setLineWidth(0.2);
  };

  cabecalho();
  let y = 25;

  // Categorias reconhecidas
  Object.entries(materiaisAgrupados).forEach(([categoria, itens]) => {
    if (y > 255) { doc.addPage(); cabecalho(); y = 25; }
    tituloCategoria(categoria, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      head: [['Material', 'Largura', 'Área Faltante (m²)', 'Bobinas (1000m)']],
      body: linhasDeTabela(itens),
      styles: { fontSize: 8.5, textColor: [17, 24, 39], cellPadding: 3.5 },
      headStyles: { fillColor: [226, 232, 240], textColor: [30, 41, 59], fontStyle: 'bold', fontSize: 7.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: COLUNAS,
      margin: { left: 14, right: 14 },
      didDrawPage: cabecalho,
    });

    y = doc.lastAutoTable.finalY + 10;
  });

  // Não reconhecidos
  if (naoReconhecidos.length > 0) {
    if (y > 240) { doc.addPage(); cabecalho(); y = 25; }
    tituloCategoria(`Nao reconhecidos (${naoReconhecidos.length})`, y, [146, 64, 14], [245, 158, 11]);
    y += 10;

    autoTable(doc, {
      startY: y,
      head: [['Material', 'Largura', 'Area Faltante (m2)', 'Bobinas (1000m)']],
      body: linhasDeTabela(naoReconhecidos),
      styles: { fontSize: 8.5, textColor: [17, 24, 39], cellPadding: 3.5 },
      headStyles: { fillColor: [254, 243, 199], textColor: [120, 53, 15], fontStyle: 'bold', fontSize: 7.5 },
      alternateRowStyles: { fillColor: [255, 251, 235] },
      columnStyles: COLUNAS,
      margin: { left: 14, right: 14 },
      didDrawPage: cabecalho,
    });
  }

  doc.save(`bobinas-${dataAtual.replace(/\//g, '-')}.pdf`);
};