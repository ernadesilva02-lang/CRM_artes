/**
 * ArtFlow - Forpack | Calculator.js
 * Lógica da calculadora de clichê e Gateway Financeiro (Aprovação de custos).
 */

const CALCULATOR_UI = {
  activeJobId: null,

  open(jobId) {
    const job = AF_DATA.getJobById(jobId);
    if (!job) return;

    this.activeJobId = jobId;
    const user = APP.currentUser;
    const editavel = APP.can(user.perfil, 'definir_custo') && !job.custoAprovado;

    // Área do clichê = (Largura bobina / 10) * (Passo / 10) * Qtd de cores
    const area = (job.larguraMm / 10) * (job.passoMm / 10) * job.qtdCores;
    const valorCm2Sugerido = job.valorCm2 || 0.85; // default R$ 0,85/cm2
    const totalSugerido = area * valorCm2Sugerido;

    const content = `
      <div class="modal-header">
        <h2 class="modal-title">Cotação & Gateway Financeiro</h2>
        <button class="modal-close" onclick="closeModal(); JOB_UI.openJob('${jobId}')">${icon('x')}</button>
      </div>
      <div class="modal-body">
        <div class="financial-gateway">
          <div class="gateway-title">💰 Responsabilidade Financeira</div>
          
          <div class="custo-toggle">
            <div class="custo-option ${job.responsavelCusto === 'cliente' || !job.responsavelCusto ? 'selected-cliente' : ''}" 
                 id="cost-opt-cliente" data-val="cliente" style="${!editavel ? 'pointer-events:none;' : ''}">
              <div class="custo-option-icon">🏢</div>
              <div class="custo-option-label">Pago pelo Cliente</div>
              <div class="custo-option-desc">Cobrado no faturamento do pedido.</div>
            </div>
            
            <div class="custo-option ${job.responsavelCusto === 'fabrica' ? 'selected-fabrica' : ''}" 
                 id="cost-opt-fabrica" data-val="fabrica" style="${!editavel ? 'pointer-events:none;' : ''}">
              <div class="custo-option-icon">⚙️</div>
              <div class="custo-option-label">Pago pela Fábrica</div>
              <div class="custo-option-desc">Erro, teste ou acordo comercial.</div>
            </div>
          </div>

          <!-- Campos extras se for pago pela fábrica -->
          <div id="fabrica-extra-fields" style="display: ${job.responsavelCusto === 'fabrica' ? 'block' : 'none'}; margin-top:14px; padding:12px; background:var(--bg-glass-light); border-radius:var(--radius-md); border:1px solid var(--border);">
            <div class="form-group" style="margin-bottom:10px;">
              <label class="form-label">Motivo da Fábrica assumir o custo <span class="required">*</span></label>
              <select class="form-control" id="cost-motivo-fabrica" ${!editavel ? 'disabled' : ''}>
                <option value="">-- Selecionar --</option>
                ${AF_DATA.MOTIVOS_FABRICA.map(m => `<option value="${m}" ${job.motivoFabrica === m ? 'selected' : ''}>${m}</option>`).join('')}
              </select>
            </div>
            
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:14px;">
              <div>
                <div style="font-weight:700; font-size:0.8rem;">Assinatura da Gerência</div>
                <div style="font-size:0.7rem; color:var(--text-muted);" id="gerencia-sig-status">
                  ${job.assinaturaGerenciaId ? `✅ Assinado por <strong>${job.assinaturaGerenciaNome}</strong>` : '⚠️ Assinatura Eletrônica Necessária'}
                </div>
              </div>
              
              ${!job.assinaturaGerenciaId && user.perfil === 'gerencia' ? `
                <button class="btn btn-warning btn-sm" id="sign-gerencia-btn">Assinar Liberação</button>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- Calculadora de Clichê -->
        <div class="calculadora">
          <div class="calc-header">${icon('chart')} Calculadora de Área & Custos</div>
          <div class="calc-body">
            <div class="calc-row">
              <span class="calc-label">Largura do Filme (Bobina)</span>
              <span class="calc-value">${job.larguraMm} mm</span>
            </div>
            <div class="calc-row">
              <span class="calc-label">Passo / Repetição do Cilindro</span>
              <span class="calc-value">${job.passoMm} mm</span>
            </div>
            <div class="calc-row">
              <span class="calc-label">Quantidade de Cores (Clichês)</span>
              <span class="calc-value">${job.qtdCores}</span>
            </div>
            <div class="calc-row">
              <span class="calc-label">Área total calculada</span>
              <span class="calc-value" id="calc-area-text">${area.toFixed(2)} cm²</span>
            </div>
            <div class="calc-row" style="padding:10px 0;">
              <span class="calc-label" style="color:var(--text-primary); font-weight:600;">Valor por cm² (R$)</span>
              <div style="width:120px;">
                <input type="number" class="form-control form-control-sm" id="calc-val-cm2" step="0.01" min="0.05" value="${valorCm2Sugerido}" ${!editavel ? 'disabled' : ''} style="text-align:right; font-family:var(--font-mono)">
              </div>
            </div>
          </div>
          <div class="calc-total-row">
            <span class="calc-total-label">CUSTO TOTAL ESTIMADO</span>
            <span class="calc-total-value" id="calc-total-text">R$ ${totalSugerido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        <!-- Status de Aprovação de custo -->
        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; background:var(--bg-elevated); border:1px solid var(--border); border-radius:var(--radius-md);">
          <div>
            <div style="font-weight:700; font-size:0.83rem;">Status da Cotação</div>
            <div style="font-size:0.72rem; color:var(--text-muted)">
              ${job.custoAprovado ? 
                `🟢 Custo aprovado por <strong>${job.custoAprovadoPor?.nome}</strong> em ${AF_DATA.formatarData(job.custoAprovadoPor?.timestamp)}` : 
                '🔴 Aguardando Aprovação do Financeiro/Gerência'
              }
            </div>
          </div>
          
          ${editavel ? `
            <button class="btn btn-success" id="approve-costs-btn">${icon('check')} Aprovar Cotação</button>
          ` : ''}
        </div>
      </div>
    `;

    openModal(content);
    this.bindEvents(job, editavel);
  },

  bindEvents(job, editavel) {
    const calcValCm2 = document.getElementById('calc-val-cm2');
    const calcAreaText = (job.larguraMm / 10) * (job.passoMm / 10) * job.qtdCores;
    
    // Recalcular custos ao digitar valor/cm2
    if (calcValCm2) {
      calcValCm2.addEventListener('input', () => {
        const val = parseFloat(calcValCm2.value) || 0;
        const total = calcAreaText * val;
        document.getElementById('calc-total-text').textContent = `R$ ${total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
      });
    }

    // Toggle de responsabilidade de custos
    if (editavel) {
      const optCliente = document.getElementById('cost-opt-cliente');
      const optFabrica = document.getElementById('cost-opt-fabrica');
      const extraFields = document.getElementById('fabrica-extra-fields');

      optCliente.addEventListener('click', () => {
        optCliente.classList.add('selected-cliente');
        optFabrica.classList.remove('selected-fabrica');
        extraFields.style.display = 'none';
        
        AF_DATA.atualizarJob(job.id, { responsavelCusto: 'cliente' });
      });

      optFabrica.addEventListener('click', () => {
        optCliente.classList.remove('selected-cliente');
        optFabrica.classList.add('selected-fabrica');
        extraFields.style.display = 'block';
        
        AF_DATA.atualizarJob(job.id, { responsavelCusto: 'fabrica' });
      });
    }

    // Assinar liberação da gerência (Gerente logado)
    const signBtn = document.getElementById('sign-gerencia-btn');
    if (signBtn) {
      signBtn.addEventListener('click', () => {
        try {
          const user = APP.currentUser;
          AF_DATA.atualizarJob(job.id, {
            assinaturaGerenciaId: user.id,
            assinaturaGerenciaNome: user.nomeCompleto
          });
          TOAST.show('Assinatura eletrônica gravada com sucesso!', 'success');
          
          // Auditoria
          AF_DATA.registrarAuditEPersistir(job.id, 'custo_assinado_gerencia', user, `Custo "Pago pela Fábrica" assinado e autorizado pela Gerência`);

          closeModal();
          this.open(job.id);
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      });
    }

    // Aprovar orçamento total
    const approveBtn = document.getElementById('approve-costs-btn');
    if (approveBtn) {
      approveBtn.addEventListener('click', () => {
        const responsavel = document.querySelector('.custo-option.selected-cliente') ? 'cliente' : 'fabrica';
        const valorCm2 = parseFloat(document.getElementById('calc-val-cm2').value) || 0;
        const total = calcAreaText * valorCm2;

        if (responsavel === 'fabrica') {
          const motivo = document.getElementById('cost-motivo-fabrica').value;
          if (!motivo) {
            TOAST.show('Selecione o motivo da fábrica assumir o custo.', 'error');
            return;
          }
          // Validar assinatura gerencial
          const updatedJob = AF_DATA.getJobById(job.id);
          if (!updatedJob.assinaturaGerenciaId) {
            TOAST.show('Aprovação bloqueada: Exige assinatura da Gerência para custo da fábrica.', 'error');
            return;
          }

          AF_DATA.atualizarJob(job.id, { motivoFabrica: motivo });
        }

        try {
          AF_DATA.atualizarJob(job.id, {
            valorCm2: valorCm2,
            custoCalculado: total,
            custoAprovado: true,
            custoAprovadoPor: {
              nome: APP.currentUser.nomeCompleto,
              cargo: APP.currentUser.cargo,
              timestamp: new Date().toISOString()
            }
          });

          TOAST.show('Orçamento e cotação de clichês aprovados!', 'success');
          
          // Auditoria
          AF_DATA.registrarAuditEPersistir(job.id, 'custo_aprovado', APP.currentUser, `Custo de clichê R$ ${total.toFixed(2)} aprovado por ${APP.currentUser.nomeCompleto}`);

          // Se estiver na fase de cotação, avançar automaticamente
          const updated = AF_DATA.getJobById(job.id);
          if (updated.fase === 'cotacao') {
            try {
              // Validar avanço automático
              JOB_CONTROL.validarMudarFase(job.id, 'liberado', APP.currentUser);
              AF_DATA.avancarFase(job.id, 'liberado', APP.currentUser);
              
              if (typeof NOTIF_SYSTEM !== 'undefined') {
                NOTIF_SYSTEM.notifyPhaseChange(updated, 'cotacao', 'liberado');
              }
              
              TOAST.show('Job finalizado e liberado automaticamente!', 'success');
            } catch (e) {
              console.warn("Avanço automático bloqueado: " + e.message);
            }
          }

          closeModal();
          APP.navigate('kanban');
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      });
    }
  }
};
