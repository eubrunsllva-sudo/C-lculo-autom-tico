import React, { useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import './App.css'; // Importando o CSS

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

function App() {
  const [ficheiro, setFicheiro] = useState(null);
  const [materiaisProcessados, setMateriaisProcessados] = useState([]);
  const [processando, setProcessando] = useState(false);
  const [tipoRelatorio, setTipoRelatorio] = useState('');

  const lidarComUpload = (e) => setFicheiro(e.target.files[0]);

  const converterNumeroBr = (valor) => {
    if (!valor) return 0;
    let limpo = valor.replace(/[^\d.,-]/g, '');
    limpo = limpo.replace(/\./g, '').replace(',', '.');
    return parseFloat(limpo) || 0;
  };

  const processarArquivo = async () => {
    if (!ficheiro) return alert('Escolha um arquivo!');
    setProcessando(true);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(e.target.result) }).promise;
      let textoCompleto = '';
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const p = await pdf.getPage(i);
        const c = await p.getTextContent();
        textoCompleto += c.items.map(it => it.str).join(' ') + ' ';
      }

      const eEst02 = textoCompleto.includes('Abaixo do P.P.');
      setTipoRelatorio(eEst02 ? 'EST02 (Ponto de Pedir)' : 'EST01 (Estoque - Empenho)');

      const regexGlobal = /([a-zA-Z0-9\sÀ-ÿ-]+\s+(\d+)\s*(?:mm|MM)).*?(-[\d.,]+)/gs;
      
      const resultados = [];
      const grupos = ['adesivo', 'nylon', 'cartão', 'cartao', 'cetin', 'cetim', 'bcd', 'filme', 'térmico', 'termico'];
      
      let match;
      while ((match = regexGlobal.exec(textoCompleto)) !== null) {
        const descricao = match[1].trim();
        const larguraMm = parseFloat(match[2]);
        const valorBruto = match[3];

        if (eEst02 && !grupos.some(g => descricao.toLowerCase().includes(g))) continue;

        const areaFaltante = Math.abs(converterNumeroBr(valorBruto));
        
        if (areaFaltante > 0 && larguraMm > 0) {
          const metrosLineares = areaFaltante / (larguraMm / 1000);
          resultados.push({
            desc: descricao,
            largura: larguraMm,
            area: areaFaltante,
            bobinas: Math.ceil(metrosLineares / 1000)
          });
        }
      }
      setMateriaisProcessados(resultados);
      setProcessando(false);
    };
    reader.readAsArrayBuffer(ficheiro);
  };

  return (
    <div className="container">
      <h1>Calculadora de Bobinas 🧮</h1>
      
      <div className="upload-card">
        <h3 className="step-title">Passo 1: Selecione o arquivo PDF</h3>
        <input type="file" onChange={lidarComUpload} />
        
        <h3 className="step-title">Passo 2: Processar cálculos</h3>
        <button className="btn-calculate" onClick={processarArquivo} disabled={processando}>
          {processando ? 'Processando...' : '▶ CALCULAR BOBINAS'}
        </button>
      </div>

      {tipoRelatorio && <div className="status-box"><strong>Arquivo:</strong> {tipoRelatorio}</div>}

      {materiaisProcessados.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              <th>Material</th>
              <th>Largura</th>
              <th>Área Faltante</th>
              <th>Bobinas (1000m)</th>
            </tr>
          </thead>
          <tbody>
            {materiaisProcessados.map((item, i) => (
              <tr key={i}>
                <td>{item.desc}</td>
                <td>{item.largura} mm</td>
                <td>{item.area.toFixed(2)} m²</td>
                <td className="res-col">{item.bobinas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default App;