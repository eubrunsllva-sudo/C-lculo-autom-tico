// ─────────────────────────────────────────────────────────────────────────────
// App.jsx — Componente principal (apenas interface e estado)
// Lógica de PDF: pdfParser.js | Exportação: pdfExport.js | Catálogo: catalogo.js
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { processarPDF } from './pdfParser.js';
import { exportarParaPDF } from './pdfExport.js';
import './App.css';

function App() {
  const [ficheiro, setFicheiro]               = useState(null);
  const [materiaisAgrupados, setAgrupados]    = useState({});
  const [naoReconhecidos, setNaoReconhecidos] = useState([]);
  const [tipoRelatorio, setTipoRelatorio]     = useState('');
  const [processando, setProcessando]         = useState(false);
  const [exportando, setExportando]           = useState(false);

  const temResultados = Object.keys(materiaisAgrupados).length > 0;

  const handleUpload = (e) => setFicheiro(e.target.files[0]);

  const handleCalcular = async () => {
    if (!ficheiro) return alert('Escolha um arquivo PDF!');
    setProcessando(true);
    setAgrupados({});
    setNaoReconhecidos([]);
    try {
      const resultado = await processarPDF(ficheiro);
      setTipoRelatorio(resultado.tipoRelatorio);
      setAgrupados(resultado.agrupados);
      setNaoReconhecidos(resultado.naoReconhecidos);
    } catch (err) {
      alert('Erro ao processar o arquivo. Verifique se é um PDF válido.');
      console.error(err);
    }
    setProcessando(false);
  };

  const handleExportar = () => {
    setExportando(true);
    try {
      exportarParaPDF(materiaisAgrupados, naoReconhecidos, tipoRelatorio);
    } catch (err) {
      alert('Erro ao exportar PDF.');
      console.error(err);
    }
    setExportando(false);
  };

  return (
    <div className="container">
      <h1>Calculadora de Bobinas 🧮</h1>

      {/* Upload e botões */}
      <div className="upload-card">
        <input type="file" accept=".pdf" onChange={handleUpload} />
        <div className="botoes-acao">
          <button className="btn-calculate" onClick={handleCalcular} disabled={processando}>
            {processando ? 'Processando...' : '▶ CALCULAR BOBINAS'}
          </button>
          {temResultados && (
            <button className="btn-export" onClick={handleExportar} disabled={exportando}>
              {exportando ? 'Exportando...' : '📄 EXPORTAR PDF'}
            </button>
          )}
        </div>
      </div>

      {/* Tipo do relatório */}
      {tipoRelatorio && (
        <div className="status-box">
          <strong>Relatório:</strong> {tipoRelatorio}
        </div>
      )}

      {/* Tabelas por categoria */}
      {temResultados && Object.entries(materiaisAgrupados).map(([cat, itens]) => (
        <div key={cat} className="categoria-secao">
          <h2>📁 {cat}</h2>
          <TabelaMateriais itens={itens} />
        </div>
      ))}

      {/* Não reconhecidos */}
      {naoReconhecidos.length > 0 && (
        <div className="categoria-secao nao-reconhecidos">
          <h2>⚠️ Não reconhecidos ({naoReconhecidos.length})</h2>
          <p className="aviso-nao-reconhecidos">
            Estes itens não constam no catálogo mas o cálculo foi feito normalmente.
          </p>
          <TabelaMateriais itens={naoReconhecidos} />
        </div>
      )}
    </div>
  );
}

// Componente de tabela reutilizável
function TabelaMateriais({ itens }) {
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th style={{ width: '45%' }}>Material</th>
          <th>Largura</th>
          <th>Área Faltante</th>
          <th>Bobinas (1000m)</th>
        </tr>
      </thead>
      <tbody>
        {itens.map((item, i) => (
          <tr key={i}>
            <td>{item.desc}</td>
            <td>{item.largura} mm</td>
            <td>{item.area.toFixed(2)} m²</td>
            <td className="res-col">{item.bobinas}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default App;
