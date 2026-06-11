/**
 * ArtFlow - Forpack | PDF.js
 * Visualização e geração de Ordem de Gravação (PDF) com jsPDF e QR Code.
 */

const PDF_UI = {
  activeJobId: null,

  open(jobId) {
    const job = AF_DATA.getJobById(jobId);
    if (!job) return;

    this.activeJobId = jobId;

    // Gerar link do portal de aprovação para o QR Code
    const host = window.location.origin + window.location.pathname.replace('index.html', '').replace('login.html', '');
    const qrLink = job.linkAprovacaoToken ? 
      `${host}pages/approval.html?token=${job.linkAprovacaoToken}` : 
      'https://www.forpack.com.br/artflow';

    const content = `
      <div class="modal-header">
        <h2 class="modal-title">Ordem de Gravação de Clichê (OG)</h2>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-primary btn-sm" id="og-download-pdf-btn">${icon('download')} Exportar PDF</button>
          <button class="modal-close" onclick="closeModal(); JOB_UI.openJob('${jobId}')">${icon('x')}</button>
        </div>
      </div>
      <div class="modal-body" style="background:#fff; color:#1a1a1a; padding:40px; font-family:'Helvetica Neue', Helvetica, Arial, sans-serif; line-height:1.4;" id="og-pdf-printable-area">
        
        <!-- HEADER DA ORDEM -->
        <div style="display:flex; justify-content:space-between; border-bottom:3px solid #1a1a1a; padding-bottom:20px; margin-bottom:20px;">
          <div>
            <h1 style="font-size:20px; font-weight:800; text-transform:uppercase; margin:0; letter-spacing:-0.5px; color:#000;">FORPACK EMBALAGENS</h1>
            <div style="font-size:10px; color:#555; text-transform:uppercase; font-weight:600; margin-top:2px;">Divisão de Pré-Impressão & Clicheria</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px; font-weight:700; color:#555;">ORDEM DE GRAVAÇÃO (OG)</div>
            <div style="font-size:18px; font-weight:800; font-family:monospace; color:#000;">#${String(job.numero).padStart(4, '0')}</div>
          </div>
        </div>

        <!-- INFO GRID -->
        <div style="display:grid; grid-template-columns: 2fr 1fr; gap:30px; margin-bottom:20px;">
          <div>
            <h2 style="font-size:12px; font-weight:800; border-bottom:1px solid #ddd; padding-bottom:5px; margin-bottom:8px; text-transform:uppercase; color:#333;">1. Identificação do Trabalho</h2>
            <table style="width:100%; font-size:11px; border-collapse:collapse;">
              <tr>
                <td style="padding:4px 0; font-weight:700; color:#555; width:120px;">Cliente:</td>
                <td style="padding:4px 0; font-weight:600; color:#000;">${job.clienteNome}</td>
              </tr>
              <tr>
                <td style="padding:4px 0; font-weight:700; color:#555;">Produto/Arte:</td>
                <td style="padding:4px 0; font-weight:600; color:#000;">${job.produto}</td>
              </tr>
              <tr>
                <td style="padding:4px 0; font-weight:700; color:#555;">Substrato:</td>
                <td style="padding:4px 0; color:#333;">${job.tipoFilme}</td>
              </tr>
              <tr>
                <td style="padding:4px 0; font-weight:700; color:#555;">Largura Bobina:</td>
                <td style="padding:4px 0; color:#333;">${job.larguraMm} mm</td>
              </tr>
              <tr>
                <td style="padding:4px 0; font-weight:700; color:#555;">Passo/Repetição:</td>
                <td style="padding:4px 0; color:#333;">${job.passoMm} mm</td>
              </tr>
            </table>
          </div>

          <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; border:1px solid #ddd; border-radius:4px; padding:10px; background:#fafafa;">
            <div id="og-qrcode-canvas" style="margin-bottom:8px;"></div>
            <div style="font-size:8px; color:#555; text-align:center; font-weight:600; text-transform:uppercase;">Rastreabilidade Digital<br>ArtFlow Forpack</div>
          </div>
        </div>

        <!-- ESPECIFICAÇÕES TÉCNICAS -->
        <div style="margin-bottom:20px;">
          <h2 style="font-size:12px; font-weight:800; border-bottom:1px solid #ddd; padding-bottom:5px; margin-bottom:8px; text-transform:uppercase; color:#333;">2. Parâmetros da Clicheria</h2>
          <table style="width:100%; font-size:11px; border-collapse:collapse;">
            <tr>
              <td style="padding:4px 0; font-weight:700; color:#555; width:120px;">Cilindro / Porta:</td>
              <td style="padding:4px 0; color:#333;">${job.diametroCilindro || 'Não informado'}</td>
              <td style="padding:4px 0; font-weight:700; color:#555; width:120px;">Desbobinamento:</td>
              <td style="padding:4px 0; color:#333;">${job.sentidoDesbobinamento || 'Não informado'}</td>
            </tr>
            <tr>
              <td style="padding:4px 0; font-weight:700; color:#555;">Total de Cores:</td>
              <td style="padding:4px 0; font-weight:700; color:#000;">${job.qtdCores} cores</td>
              <td style="padding:4px 0; font-weight:700; color:#555;">Emitido em:</td>
              <td style="padding:4px 0; color:#333;">${AF_DATA.formatarDataHora(new Date().toISOString())}</td>
            </tr>
          </table>
        </div>

        <!-- ESCALA DE CORES -->
        <div style="margin-bottom:20px;">
          <h2 style="font-size:12px; font-weight:800; border-bottom:1px solid #ddd; padding-bottom:5px; margin-bottom:8px; text-transform:uppercase; color:#333;">3. Escala de Cores & Sequência Anilox</h2>
          <table style="width:100%; font-size:10px; border-collapse:collapse; text-align:left;">
            <thead>
              <tr style="background:#f0f0f0; border-bottom:1px solid #1a1a1a;">
                <th style="padding:6px; font-weight:700; width:40px;">Seq</th>
                <th style="padding:6px; font-weight:700;">Nome da Cor</th>
                <th style="padding:6px; font-weight:700; width:100px;">Cód. Pantone</th>
                <th style="padding:6px; font-weight:700; width:120px;">Tipo de Tinta</th>
                <th style="padding:6px; font-weight:700;">Obs. Gravação</th>
              </tr>
            </thead>
            <tbody>
              ${job.cores && job.cores.length > 0 ? job.cores.map(c => `
                <tr style="border-bottom:1px solid #eee;">
                  <td style="padding:6px; font-weight:700;">${c.sequencia}</td>
                  <td style="padding:6px; color:#000; font-weight:600;">${c.nome}</td>
                  <td style="padding:6px;">${c.codigo || 'Spot'}</td>
                  <td style="padding:6px;">${c.tipo}</td>
                  <td style="padding:6px; color:#666; font-style:italic;">${c.obs || '—'}</td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="5" style="padding:10px; text-align:center; color:#999;">Nenhuma cor cadastrada nesta ficha.</td>
                </tr>
              `}
            </tbody>
          </table>
        </div>

        <!-- FINANCEIRO & APROVAÇÃO -->
        <div style="margin-bottom:30px;">
          <h2 style="font-size:12px; font-weight:800; border-bottom:1px solid #ddd; padding-bottom:5px; margin-bottom:8px; text-transform:uppercase; color:#333;">4. Aprovações & Financeiro</h2>
          <table style="width:100%; font-size:10px; border-collapse:collapse;">
            <tr>
              <td style="padding:4px 0; font-weight:700; color:#555; width:120px;">Faturamento Clichê:</td>
              <td style="padding:4px 0; color:#000; font-weight:600;">
                ${job.responsavelCusto === 'cliente' ? 'Pago pelo Cliente' : `Pago pela Fábrica (Motivo: ${job.motivoFabrica || 'Acordo Comercial'})`}
              </td>
            </tr>
            <tr>
              <td style="padding:4px 0; font-weight:700; color:#555;">Aprovador Financeiro:</td>
              <td style="padding:4px 0; color:#333;">${job.custoAprovadoPor ? `${job.custoAprovadoPor.nome} (${job.custoAprovadoPor.cargo})` : '—'}</td>
            </tr>
            <tr>
              <td style="padding:4px 0; font-weight:700; color:#555;">Custo Oficial Clichê:</td>
              <td style="padding:4px 0; color:#000; font-weight:700; font-size:12px;">R$ ${job.custoCalculado ? job.custoCalculado.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</td>
            </tr>
          </table>
        </div>

        <!-- ASSINATURAS -->
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:40px; margin-top:40px; font-size:10px; text-align:center;">
          <div style="border-top:1px solid #999; padding-top:8px;">
            <strong>${APP.currentUser.nomeCompleto}</strong><br>
            Emitente PCP — Operador Responsável
          </div>
          <div style="border-top:1px solid #999; padding-top:8px;">
            <strong>${job.custoAprovadoPor?.nome || 'Financeiro Forpack'}</strong><br>
            Aprovador de Liberação / Clicheria
          </div>
        </div>

      </div>
    `;

    // Renderizar QR code
    setTimeout(() => {
      if (typeof QRCode !== 'undefined') {
        new QRCode(document.getElementById('og-qrcode-canvas'), {
          text: qrLink,
          width: 80,
          height: 80,
          colorDark: '#000000',
          colorLight: '#fafafa',
          correctLevel: QRCode.CorrectLevel.H
        });
      } else {
        // Fallback QR code mock se não carregar
        document.getElementById('og-qrcode-canvas').innerHTML = `
          <div style="width:80px; height:80px; background:#ddd; border:1px solid #bbb; display:flex; align-items:center; justify-content:center; font-size:8px; text-align:center;">
            QR Code<br>Simulado
          </div>
        `;
      }
    }, 50);

    // Bind salvar PDF
    setTimeout(() => {
      const pdfBtn = document.getElementById('og-download-pdf-btn');
      if (pdfBtn) {
        pdfBtn.addEventListener('click', () => this.generatePDF(job));
      }
    }, 100);
  },

  generatePDF(job) {
    if (typeof jspdf === 'undefined' && typeof window.jspdf === 'undefined') {
      TOAST.show('Carregando biblioteca PDF... Tente novamente em 2 segundos.', 'warning');
      return;
    }

    const { jsPDF } = window.jspdf || jspdf;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    // Auditoria de emissão de Ordem de Gravação
    try {
      AF_DATA.atualizarJob(job.id, {
        ordemGravacaoEmitida: true,
        ordemGravacaoEmitidaPor: APP.currentUser.nomeCompleto,
        ordemGravacaoEmitidaEm: new Date().toISOString()
      });

      AF_DATA.registrarAuditEPersistir(job.id, 'ordem_gravacao_emitida', APP.currentUser, `Ordem de Gravação #${String(job.numero).padStart(4,'0')} emitida.`);
    } catch (err) {
      console.error(err);
    }

    // Criar design do PDF via jsPDF programaticamente
    doc.setFillColor(245, 247, 250);
    doc.rect(0, 0, 210, 297, 'F');

    // Header
    doc.setFillColor(13, 27, 46);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('FORPACK EMBALAGENS', 15, 14);
    doc.setFontSize(8);
    doc.setFont('Helvetica', 'normal');
    doc.text('DIVISÃO DE PRÉ-IMPRESSÃO & CLICHERIA', 15, 20);

    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('ORDEM DE GRAVAÇÃO (OG)', 150, 14);
    doc.setFontSize(16);
    doc.text(`#${String(job.numero).padStart(4, '0')}`, 150, 22);

    // Corpo
    doc.setTextColor(26, 38, 57);
    doc.setFontSize(12);
    doc.setFont('Helvetica', 'bold');
    doc.text('1. IDENTIFICAÇÃO DO TRABALHO', 15, 45);
    doc.setDrawColor(200, 200, 200);
    doc.line(15, 47, 195, 47);

    doc.setFontSize(9);
    doc.setFont('Helvetica', 'normal');
    doc.text(`Cliente:`, 15, 54);
    doc.setFont('Helvetica', 'bold');
    doc.text(job.clienteNome, 45, 54);

    doc.setFont('Helvetica', 'normal');
    doc.text(`Produto/Arte:`, 15, 60);
    doc.setFont('Helvetica', 'bold');
    doc.text(job.produto, 45, 60);

    doc.setFont('Helvetica', 'normal');
    doc.text(`Filme/Substrato:`, 15, 66);
    doc.text(job.tipoFilme, 45, 66);

    doc.text(`Largura da Bobina:`, 15, 72);
    doc.text(`${job.larguraMm} mm`, 45, 72);

    doc.text(`Passo/Repetição:`, 15, 78);
    doc.text(`${job.passoMm} mm`, 45, 78);

    // Parametros técnicos
    doc.setFontSize(12);
    doc.setFont('Helvetica', 'bold');
    doc.text('2. PARÂMETROS DA CLICHERIA', 15, 90);
    doc.line(15, 92, 195, 92);

    doc.setFontSize(9);
    doc.setFont('Helvetica', 'normal');
    doc.text(`Cilindro / Porta:`, 15, 98);
    doc.text(job.diametroCilindro || 'Não informado', 45, 98);

    doc.text(`Desbobinamento:`, 15, 104);
    doc.text(job.sentidoDesbobinamento || 'Não informado', 45, 104);

    doc.text(`Qtd. de Cores:`, 15, 110);
    doc.text(`${job.qtdCores} cores`, 45, 110);

    doc.text(`Emissão da OG:`, 15, 116);
    doc.text(AF_DATA.formatarDataHora(new Date().toISOString()), 45, 116);

    // Escala de cores
    doc.setFontSize(12);
    doc.setFont('Helvetica', 'bold');
    doc.text('3. ESCALA DE CORES & ANILOX', 15, 128);
    doc.line(15, 130, 195, 130);

    // Tabela header
    doc.setFillColor(220, 224, 230);
    doc.rect(15, 134, 180, 7, 'F');
    doc.setFontSize(8);
    doc.text('Seq', 17, 139);
    doc.text('Nome da Cor', 30, 139);
    doc.text('Cód. Pantone', 80, 139);
    doc.text('Tipo de Pigmento', 120, 139);
    doc.text('Obs. Gravação', 160, 139);

    let y = 146;
    if (job.cores && job.cores.length > 0) {
      job.cores.forEach(c => {
        doc.text(String(c.sequencia), 17, y);
        doc.setFont('Helvetica', 'bold');
        doc.text(c.nome, 30, y);
        doc.setFont('Helvetica', 'normal');
        doc.text(c.codigo || 'Spot', 80, y);
        doc.text(c.tipo, 120, y);
        doc.text(c.obs || '—', 160, y);
        doc.line(15, y + 2, 195, y + 2);
        y += 7;
      });
    }

    // Financeiro
    y += 5;
    doc.setFontSize(12);
    doc.setFont('Helvetica', 'bold');
    doc.text('4. FINANCEIRO & APROVAÇÕES', 15, y);
    doc.line(15, y + 2, 195, y + 2);

    y += 8;
    doc.setFontSize(9);
    doc.setFont('Helvetica', 'normal');
    doc.text('Faturamento Clichê:', 15, y);
    doc.text(job.responsavelCusto === 'cliente' ? 'Pago pelo Cliente' : `Pago pela Fábrica (Motivo: ${job.motivoFabrica || 'Acordo Comercial'})`, 55, y);

    y += 6;
    doc.text('Aprovador de Custo:', 15, y);
    doc.text(job.custoAprovadoPor ? `${job.custoAprovadoPor.nome} (${job.custoAprovadoPor.cargo})` : '—', 55, y);

    y += 6;
    doc.text('Valor Total Homologado:', 15, y);
    doc.setFont('Helvetica', 'bold');
    doc.text(`R$ ${job.custoCalculado ? job.custoCalculado.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}`, 55, y);

    // Assinaturas
    y += 25;
    doc.line(15, y, 90, y);
    doc.line(120, y, 195, y);
    
    doc.setFontSize(8);
    doc.setFont('Helvetica', 'bold');
    doc.text(APP.currentUser.nomeCompleto, 52, y + 4, { align: 'center' });
    doc.setFont('Helvetica', 'normal');
    doc.text('Emitente PCP — Operador', 52, y + 8, { align: 'center' });

    doc.setFont('Helvetica', 'bold');
    doc.text(job.custoAprovadoPor?.nome || 'Diretoria Forpack', 157, y + 4, { align: 'center' });
    doc.setFont('Helvetica', 'normal');
    doc.text('Aprovador Homologado', 157, y + 8, { align: 'center' });

    // Salvar arquivo
    doc.save(`Ordem_de_Gravacao_Forpack_Job_${job.numero}.pdf`);
    TOAST.show('PDF da Ordem de Gravação exportado!', 'success');
  }
};
