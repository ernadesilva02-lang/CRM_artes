/**
 * ArtFlow - Forpack | Job.js
 * Controller principal de Jobs: Regras de negócio, validações, criação e modal detalhado.
 */

const JOB_CONTROL = {
  // Validações rigorosas antes de mover fases (Travas de Negócio / Gates)
  validarMudarFase(jobId, targetFase, usuarioAtual) {
    const job = AF_DATA.getJobById(jobId);
    if (!job) throw new Error('Job não encontrado.');

    // Não permitir mover de/para cancelado livremente por drag and drop
    if (targetFase === 'cancelado') return; // Cancelar exige ação expressa no modal

    const perfil = usuarioAtual.perfil;

    // Regra 1: Triagem -> Clicheria
    if (targetFase === 'clicheria') {
      if (job.fase === 'liberado' || job.fase === 'cotacao') return; // Permitir voltar
      
      // Deve ter viabilidade técnica aprovada
      if (!job.viabilidadeAprovada) {
        throw new Error('Bloqueado: É necessário aprovar a Viabilidade Técnica do PCP primeiro.');
      }
      // Checklist completo
      const checklistItens = AF_DATA.PREFLIGHT_ITEMS;
      const concluido = checklistItens.every(item => job.preflightChecklist[item.key] === true);
      if (!concluido) {
        throw new Error('Bloqueado: Complete todos os itens do Checklist de Pré-voo (Preflight) antes.');
      }
    }

    // Regra 2: Clicheria -> Aprovação Cliente
    if (targetFase === 'aprovacao') {
      if (job.fase === 'liberado' || job.fase === 'cotacao') return; // Permitir voltar
      
      // Deve possuir pelo menos uma versão de arte (prova clicheria)
      if (job.versoes.length === 0) {
        throw new Error('Bloqueado: Faça o upload de pelo menos uma Prova de Arte antes de enviar para aprovação.');
      }
    }

    // Regra 3: Aprovação Cliente -> Cotação
    if (targetFase === 'cotacao') {
      if (job.fase === 'liberado') return; // Permitir voltar

      // A arte da última versão deve estar aprovada pelo cliente
      if (job.linkAprovacaoStatus !== 'aprovado') {
        throw new Error('Bloqueado: A arte ainda não foi aprovada pelo cliente no portal externo.');
      }
    }

    // Regra 4: Cotação -> Liberado
    if (targetFase === 'liberado') {
      // Deve ter custo definido e aprovado
      if (!job.custoAprovado) {
        throw new Error('Bloqueado: O custo do clichê precisa estar aprovado pelo Financeiro/Gerência.');
      }

      // Se for "Pago pela Fábrica", exige assinatura da gerência
      if (job.responsavelCusto === 'fabrica') {
        if (!job.assinaturaGerenciaId) {
          throw new Error('Bloqueado: A liberação "Pago pela Fábrica" exige a assinatura eletrônica da Gerência Geral.');
        }
      }
    }
  }
};

const JOB_UI = {
  activeTab: 'briefing',

  // Abre modal de criação de novo job
  openNewJobModal() {
    const user = APP.currentUser;
    const dateToday = new Date().toISOString().split('T')[0];
    
    // Sugestão de repetição de pedido de forma inteligente
    const jobsAprovados = AF_DATA.getJobs().filter(j => j.fase === 'liberado');

    const content = `
      <div class="modal-header">
        <h2 class="modal-title">Lançar Novo Job de Embalagem</h2>
        <button class="modal-close" onclick="closeModal()">${icon('x')}</button>
      </div>
      <div class="modal-body">
        ${jobsAprovados.length > 0 ? `
          <div class="auth-demo-hint" style="margin-bottom:16px; margin-top:0;">
            <strong>💡 Repetição de Pedido?</strong> Pule a digitação selecionando um pedido aprovado anterior como base:
            <select class="form-control form-control-sm" id="repeticao-select" style="margin-top:6px;">
              <option value="">-- Criar do zero (Sem repetição) --</option>
              ${jobsAprovados.map(j => `<option value="${j.id}">Job #${String(j.numero).padStart(4,'0')} - ${j.clienteNome} (${j.produto})</option>`).join('')}
            </select>
          </div>
        ` : ''}

        <form id="new-job-form" style="display:grid; gap:14px;">
          <div class="form-group">
            <label class="form-label">Cliente (Razão Social ou Nome Fantasia) <span class="required">*</span></label>
            <input type="text" class="form-control" id="job-cliente" required placeholder="Ex: Marca X Alimentos">
          </div>
          <div class="form-group">
            <label class="form-label">Nome do Produto / Arte <span class="required">*</span></label>
            <input type="text" class="form-control" id="job-produto" required placeholder="Ex: Embalagem Café Gourmet 250g">
          </div>
          <div class="form-grid form-grid-3">
            <div class="form-group">
              <label class="form-label">Tipo de Filme/Substrato <span class="required">*</span></label>
              <select class="form-control" id="job-filme" required>
                ${AF_DATA.TIPOS_FILME.map(f => `<option value="${f}">${f}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Largura da Bobina (mm) <span class="required">*</span></label>
              <input type="number" class="form-control" id="job-largura" required min="10" placeholder="Ex: 350">
            </div>
            <div class="form-group">
              <label class="form-label">Passo/Repetição (mm) <span class="required">*</span></label>
              <input type="number" class="form-control" id="job-passo" required min="10" placeholder="Ex: 420">
            </div>
          </div>
          <div class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Prazo de Entrega Prometido <span class="required">*</span></label>
              <input type="date" class="form-control" id="job-data-entrega" required min="${dateToday}">
            </div>
            <div class="form-group">
              <label class="form-label">Arquivo de Vetor Original (Briefing) <span class="required">*</span></label>
              <div class="upload-area" id="briefing-upload-zone" style="padding:12px; min-height:auto;">
                <span class="upload-text" id="briefing-upload-label">📁 Selecionar Arquivo (.AI, .PDF)</span>
                <input type="file" id="job-vetor-file" required accept=".ai,.pdf,.eps">
              </div>
            </div>
          </div>
          <div class="modal-actions" style="margin-top:16px;">
            <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">${icon('check')} Criar e Iniciar Triagem</button>
          </div>
        </form>
      </div>
    `;

    openModal(content);

    // Bind upload trigger
    const zone = document.getElementById('briefing-upload-zone');
    const input = document.getElementById('job-vetor-file');
    const label = document.getElementById('briefing-upload-label');
    if (zone && input) {
      zone.addEventListener('click', () => input.click());
      input.addEventListener('change', () => {
        if (input.files.length > 0) {
          label.innerHTML = `✅ <strong>${input.files[0].name}</strong>`;
        }
      });
    }

    // Bind do seletor de repetição
    const repSelect = document.getElementById('repeticao-select');
    if (repSelect) {
      repSelect.addEventListener('change', () => {
        const id = repSelect.value;
        if (!id) {
          document.getElementById('new-job-form').reset();
          if (label) label.textContent = '📁 Selecionar Arquivo (.AI, .PDF)';
          input.required = true;
          return;
        }
        const orig = AF_DATA.getJobById(id);
        if (orig) {
          document.getElementById('job-cliente').value = orig.clienteNome;
          document.getElementById('job-produto').value = orig.produto + " (Repetição)";
          document.getElementById('job-filme').value = orig.tipoFilme;
          document.getElementById('job-largura').value = orig.larguraMm;
          document.getElementById('job-passo').value = orig.passoMm;
          if (label) label.innerHTML = `✅ Repetir Briefing original`;
          input.required = false; // Como é repetição, o sistema aceita clonar o briefing anterior
        }
      });
    }

    // Envio do formulário
    document.getElementById('new-job-form').addEventListener('submit', (e) => {
      e.preventDefault();
      
      const repId = repSelect ? repSelect.value : '';
      if (repId) {
        // Criar via repetição
        try {
          const novoJob = AF_DATA.duplicarJob(repId, user);
          
          // Se houver nova data, aplicar
          const dataEntrega = document.getElementById('job-data-entrega').value;
          const produtoVal = document.getElementById('job-produto').value;
          AF_DATA.atualizarJob(novoJob.id, { 
            dataEntregaPrometida: dataEntrega, 
            produto: produtoVal 
          });

          // Notificar equipe de PCP
          if (typeof NOTIF_SYSTEM !== 'undefined') {
            const updated = AF_DATA.getJobById(novoJob.id);
            NOTIF_SYSTEM.notifyPhaseChange(updated, 'liberado', 'triagem');
          }

          TOAST.show('Job repetido com sucesso e enviado para Triagem!', 'success');
          closeModal();
          APP.navigate('kanban');
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      } else {
        // Criar do zero
        const clienteNome = document.getElementById('job-cliente').value.trim();
        const produto = document.getElementById('job-produto').value.trim();
        const tipoFilme = document.getElementById('job-filme').value;
        const larguraMm = document.getElementById('job-largura').value;
        const passoMm = document.getElementById('job-passo').value;
        const dataEntrega = document.getElementById('job-data-entrega').value;
        const vetorNome = input.files[0] ? input.files[0].name : '';

        try {
          const job = AF_DATA.criarJob({
            clienteNome, produto, tipoFilme, larguraMm, passoMm, vetorNome, dataEntrega
          }, user);

          if (typeof NOTIF_SYSTEM !== 'undefined') {
            NOTIF_SYSTEM.notifyPhaseChange(job, 'criado', 'triagem');
          }

          TOAST.show('Novo job criado com sucesso!', 'success');
          closeModal();
          APP.navigate('kanban');
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      }
    });
  },

  // Abre a visualização detalhada de um job
  openJob(jobId) {
    const job = AF_DATA.getJobById(jobId);
    if (!job) return;

    APP.currentJobId = jobId;
    this.activeTab = 'briefing'; // aba padrão

    const numStr = String(job.numero).padStart(4, '0');

    const content = `
      <div class="job-modal-header">
        <span class="job-modal-num">#${numStr}</span>
        <div class="job-modal-info">
          <h2 class="job-modal-title" id="job-m-title">${job.produto}</h2>
          <div class="job-modal-sub">${job.clienteNome} · Fase: <strong style="color:var(--accent-primary)">${AF_DATA.FASE_LABELS[job.fase]}</strong></div>
        </div>
        <div class="job-modal-actions">
          ${job.fase !== 'cancelado' && job.fase !== 'liberado' && APP.can(APP.currentUser.perfil, 'criar_job') ? `
            <button class="btn btn-ghost btn-sm" id="job-cancelar-btn" style="color:var(--accent-danger)">
              ${icon('trash')} Cancelar Job
            </button>
          ` : ''}
          <button class="modal-close" onclick="closeModal()">${icon('x')}</button>
        </div>
      </div>
      <div class="job-modal-body">
        <div class="job-tabs-bar">
          <div class="job-tabs">
            <div class="job-tab active" data-tab="briefing">${icon('briefcase')} Briefing & Técnico</div>
            <div class="job-tab" data-tab="arte">${icon('copy')} Provas & Aprovação <span class="tab-count">${job.versoes.length}</span></div>
            <div class="job-tab" data-tab="comunicacao">${icon('send')} Comunicação <span class="tab-count">${job.comentarios.length}</span></div>
            <div class="job-tab" data-tab="historico">${icon('clock')} Linha do Tempo</div>
          </div>
        </div>
        <div class="job-tab-content">
          <!-- Aba 1: Briefing -->
          <div class="job-tab-pane active" id="pane-briefing"></div>
          <!-- Aba 2: Provas -->
          <div class="job-tab-pane" id="pane-arte"></div>
          <!-- Aba 3: Comentários -->
          <div class="job-tab-pane" id="pane-comunicacao"></div>
          <!-- Aba 4: Linha do tempo -->
          <div class="job-tab-pane" id="pane-historico"></div>
        </div>
      </div>
    `;

    const overlay = openModal(content, { wide: true });
    overlay.querySelector('.modal').classList.add('job-modal');

    // Bind tab switching
    document.querySelectorAll('.job-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.job-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.job-tab-pane').forEach(p => p.classList.remove('active'));
        
        tab.classList.add('active');
        const activePane = document.getElementById(`pane-${tab.dataset.tab}`);
        activePane.classList.add('active');
        
        this.activeTab = tab.dataset.tab;
        this.loadTabContent(tab.dataset.tab);
      });
    });

    // Cancelar Job
    const cancelBtn = document.getElementById('job-cancelar-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        if (confirm('Deseja realmente CANCELAR este job permanentemente?')) {
          AF_DATA.avancarFase(job.id, 'cancelado', APP.currentUser);
          TOAST.show('Job cancelado com sucesso.', 'info');
          closeModal();
          APP.navigate('kanban');
        }
      });
    }

    // Inicializar carregamento do briefing
    this.loadTabContent('briefing');
  },

  loadTabContent(tab) {
    const job = AF_DATA.getJobById(APP.currentJobId);
    if (!job) return;

    switch(tab) {
      case 'briefing':
        this.renderBriefing(job);
        break;
      case 'arte':
        this.renderArte(job);
        break;
      case 'comunicacao':
        this.renderComunicacao(job);
        break;
      case 'historico':
        this.renderHistorico(job);
        break;
    }
  },

  // ── ABA 1: Briefing & Ficha Técnica ───────────────────────────────────────
  renderBriefing(job) {
    const pane = document.getElementById('pane-briefing');
    const user = APP.currentUser;
    const isPcpOrGer = APP.can(user.perfil, 'dados_tecnicos');
    const editavel = job.fase === 'triagem' && isPcpOrGer;

    pane.innerHTML = `
      <!-- Dados do Comercial -->
      <div class="briefing-section section-comercial">
        <div class="briefing-section-title">
          <span class="briefing-section-icon">💼</span> Dados Comerciais (Briefing)
        </div>
        <div class="form-grid form-grid-3">
          <div class="form-group">
            <label class="form-label">Cliente</label>
            <input type="text" class="form-control" value="${job.clienteNome}" disabled>
          </div>
          <div class="form-group">
            <label class="form-label">Produto</label>
            <input type="text" class="form-control" value="${job.produto}" disabled>
          </div>
          <div class="form-group">
            <label class="form-label">Substrato / Filme</label>
            <input type="text" class="form-control" value="${job.tipoFilme}" disabled>
          </div>
        </div>
        <div class="form-grid form-grid-3" style="margin-top:12px;">
          <div class="form-group">
            <label class="form-label">Largura da Bobina</label>
            <input type="text" class="form-control" value="${job.larguraMm} mm" disabled>
          </div>
          <div class="form-group">
            <label class="form-label">Passo/Repetição</label>
            <input type="text" class="form-control" value="${job.passoMm} mm" disabled>
          </div>
          <div class="form-group">
            <label class="form-label">Arquivo Original de Briefing</label>
            <div style="display:flex;align-items:center;gap:6px;padding:8px;background:var(--bg-elevated);border-radius:var(--radius-md);font-size:0.8rem;border:1px solid var(--border);">
              <span>📁</span>
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${job.vetorNome}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Ficha Técnica (PCP) -->
      <div class="briefing-section section-tecnico">
        <div class="briefing-section-title">
          <span class="briefing-section-icon">⚙️</span> Especificações Técnicas (PCP)
        </div>
        <form id="pcp-tech-form">
          <div class="form-grid form-grid-3">
            <div class="form-group">
              <label class="form-label">Quantidade de Cores <span class="required">*</span></label>
              <input type="number" class="form-control" id="tech-cores" min="1" max="12" required value="${job.qtdCores || ''}" ${!editavel ? 'disabled' : ''}>
            </div>
            <div class="form-group">
              <label class="form-label">Diâmetro do Cilindro / Porta-clichê <span class="required">*</span></label>
              <input type="text" class="form-control" id="tech-cilindro" placeholder="Ex: Z-96 (305.6mm)" required value="${job.diametroCilindro || ''}" ${!editavel ? 'disabled' : ''}>
            </div>
            <div class="form-group">
              <label class="form-label">Sentido de Desbobinamento <span class="required">*</span></label>
              <select class="form-control" id="tech-sentido" required ${!editavel ? 'disabled' : ''}>
                <option value="">-- Selecionar --</option>
                ${AF_DATA.SENTIDOS_DESBOBINAMENTO.map(s => `<option value="${s}" ${job.sentidoDesbobinamento === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>
          
          ${editavel ? `
            <div style="margin-top:14px; text-align:right;">
              <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Salvar Ficha Técnica</button>
            </div>
          ` : ''}
        </form>
      </div>

      <!-- Tabela de Cores Pantone / CMYK -->
      <div class="briefing-section section-cores" id="cores-section-area"></div>

      <!-- Checklist de Pré-voo (Preflight) -->
      <div class="briefing-section section-preflight" id="preflight-section-area"></div>
    `;

    this.renderCoresTable(job, editavel);
    this.renderPreflightSection(job, editavel);

    // Bind salvar ficha técnica
    const techForm = document.getElementById('pcp-tech-form');
    if (techForm && editavel) {
      techForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const qtdCores = parseInt(document.getElementById('tech-cores').value);
        const diametroCilindro = document.getElementById('tech-cilindro').value.trim();
        const sentidoDesbobinamento = document.getElementById('tech-sentido').value;

        try {
          AF_DATA.atualizarJob(job.id, { qtdCores, diametroCilindro, sentidoDesbobinamento });
          TOAST.show('Especificações salvas com sucesso! Ajustando linhas de cores...', 'success');
          
          // Re-sincronizar cores da lista
          this.syncCoresList(job, qtdCores);
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      });
    }
  },

  syncCoresList(job, novaQtd) {
    const coresAtuais = job.cores || [];
    let novasCores = [...coresAtuais];

    if (novasCores.length < novaQtd) {
      for (let i = novasCores.length; i < novaQtd; i++) {
        novasCores.push({
          id: AF_DATA.genId('cor'),
          codigo: '',
          nome: '',
          tipo: 'Pantone',
          sequencia: i + 1,
          obs: ''
        });
      }
    } else if (novasCores.length > novaQtd) {
      novasCores = novasCores.slice(0, novaQtd);
    }

    AF_DATA.atualizarJob(job.id, { cores: novasCores });
    this.loadTabContent('briefing');
  },

  renderCoresTable(job, editavel) {
    const area = document.getElementById('cores-section-area');
    if (!area) return;

    if (job.qtdCores === 0) {
      area.innerHTML = `
        <div class="briefing-section-title">
          <span class="briefing-section-icon">🌈</span> Escala de Cores
        </div>
        <div class="empty-state" style="padding:20px; font-size:0.8rem; color:var(--text-muted);">
          Defina a Quantidade de Cores na Ficha Técnica para liberar a tabela de escala.
        </div>
      `;
      return;
    }

    area.innerHTML = `
      <div class="briefing-section-title">
        <span class="briefing-section-icon">🌈</span> Escala de Cores (Cilindros de Impressão)
      </div>
      <form id="cores-tech-form">
        <table class="cores-table">
          <thead>
            <tr>
              <th style="width:50px;">Seq</th>
              <th style="width:200px;">Nome da Cor / Referência <span class="required">*</span></th>
              <th style="width:140px;">Cód. Pantone (Opcional)</th>
              <th style="width:150px;">Tipo de Pigmento</th>
              <th>Observação do Clichê</th>
            </tr>
          </thead>
          <tbody>
            ${job.cores.map((c, idx) => `
              <tr>
                <td><span class="cor-seq-badge">${idx + 1}</span></td>
                <td>
                  <input type="text" class="cor-nome-in" required data-idx="${idx}" value="${c.nome || ''}" placeholder="Ex: Azul Royal" ${!editavel ? 'disabled' : ''}>
                </td>
                <td>
                  <input type="text" class="cor-codigo-in" data-idx="${idx}" value="${c.codigo || ''}" placeholder="Ex: 293 C" ${!editavel ? 'disabled' : ''}>
                </td>
                <td>
                  <select class="cor-tipo-in" data-idx="${idx}" ${!editavel ? 'disabled' : ''}>
                    ${AF_DATA.TIPOS_COR.map(t => `<option value="${t}" ${c.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}
                  </select>
                </td>
                <td>
                  <input type="text" class="cor-obs-in" data-idx="${idx}" value="${c.obs || ''}" placeholder="Ex: Cobertura extra" ${!editavel ? 'disabled' : ''}>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${editavel ? `
          <div style="margin-top:14px; text-align:right;">
            <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Salvar Tabela de Cores</button>
          </div>
        ` : ''}
      </form>
    `;

    const coresForm = document.getElementById('cores-tech-form');
    if (coresForm && editavel) {
      coresForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const novasCores = [];
        
        job.cores.forEach((c, idx) => {
          const rowNome = coresForm.querySelector(`.cor-nome-in[data-idx="${idx}"]`).value.trim();
          const rowCodigo = coresForm.querySelector(`.cor-codigo-in[data-idx="${idx}"]`).value.trim();
          const rowTipo = coresForm.querySelector(`.cor-tipo-in[data-idx="${idx}"]`).value;
          const rowObs = coresForm.querySelector(`.cor-obs-in[data-idx="${idx}"]`).value.trim();

          novasCores.push({
            id: c.id,
            nome: rowNome,
            codigo: rowCodigo,
            tipo: rowTipo,
            sequencia: idx + 1,
            obs: rowObs
          });
        });

        try {
          AF_DATA.atualizarJob(job.id, { cores: novasCores });
          TOAST.show('Tabela de cores salva com sucesso!', 'success');
          this.loadTabContent('briefing');
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      });
    }
  },

  renderPreflightSection(job, editavel) {
    const area = document.getElementById('preflight-section-area');
    if (!area) return;

    const checklistItens = AF_DATA.PREFLIGHT_ITEMS;
    const values = job.preflightChecklist || {};

    const concluido = checklistItens.every(item => values[item.key] === true);

    area.innerHTML = `
      <div class="briefing-section-title">
        <span class="briefing-section-icon">📋</span> Checklist de Pré-voo (Preflight Técnico)
      </div>
      
      <div style="margin-bottom:14px;">
        ${checklistItens.map(item => {
          const checked = values[item.key] === true;
          return `
            <div class="checklist-item ${checked ? 'checked' : ''}" data-key="${item.key}">
              <div class="check-icon">
                ${checked ? icon('check') : ''}
              </div>
              <div class="checklist-label">${item.label}</div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Portão de Viabilidade técnica -->
      <div style="border-top:1px solid var(--border); padding-top:16px; display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div style="font-weight:700; font-size:0.83rem;">Portão Técnico PCP</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">
            ${job.viabilidadeAprovada ? 
              `🟢 Aprovado por <strong>${job.viabilidadeAprovadaPor?.nome}</strong> em ${AF_DATA.formatarDataHora(job.viabilidadeAprovadaPor?.timestamp || job.criadoEm)}` : 
              '🔴 Viabilidade Técnica Pendente'
            }
          </div>
        </div>
        
        ${editavel ? `
          <button class="btn ${job.viabilidadeAprovada ? 'btn-ghost' : 'btn-success'} btn-sm" id="tech-viabilidade-toggle-btn" ${!concluido ? 'disabled data-tooltip="Complete o Checklist de Preflight primeiro"' : ''}>
            ${job.viabilidadeAprovada ? 'Remover Aprovação' : 'Aprovar Viabilidade'}
          </button>
        ` : ''}
      </div>
    `;

    // Bind checklist clicks
    if (editavel) {
      area.querySelectorAll('.checklist-item').forEach(card => {
        card.addEventListener('click', () => {
          const key = card.dataset.key;
          const currentVal = values[key] === true;
          
          const newChecklist = { ...values };
          newChecklist[key] = !currentVal;

          AF_DATA.atualizarJob(job.id, { preflightChecklist: newChecklist });
          this.loadTabContent('briefing');
        });
      });

      const viabBtn = document.getElementById('tech-viabilidade-toggle-btn');
      if (viabBtn && concluido) {
        viabBtn.addEventListener('click', () => {
          const currentViab = job.viabilidadeAprovada === true;
          const novoVal = !currentViab;
          
          const update = {
            viabilidadeAprovada: novoVal,
            viabilidadeAprovadaPor: novoVal ? {
              nome: APP.currentUser.nomeCompleto,
              cargo: APP.currentUser.cargo,
              timestamp: new Date().toISOString()
            } : null
          };

          AF_DATA.atualizarJob(job.id, update);
          
          const msg = novoVal ? 'Viabilidade Técnica APROVADA com sucesso!' : 'Aprovação de Viabilidade removida.';
          TOAST.show(msg, 'info');

          // Log de auditoria
          AF_DATA.registrarAuditEPersistir(job.id, 'viabilidade_tecnica', APP.currentUser, msg);

          this.loadTabContent('briefing');
        });
      }
    }
  },

  // ── ABA 2: Provas de Arte & Aprovação do Cliente ──────────────────────────
  renderArte(job) {
    const pane = document.getElementById('pane-arte');
    const user = APP.currentUser;
    const canUpload = ['pcp', 'gerencia'].includes(user.perfil) && job.fase !== 'cancelado';
    const hasVersions = job.versoes.length > 0;
    const currentVer = hasVersions ? job.versoes[job.versaoAtualIdx] : null;

    pane.innerHTML = `
      <div style="display:grid; grid-template-columns: 240px 1fr; gap:20px;">
        <!-- Lista de versões (Esquerda) -->
        <div>
          <h3 style="font-size:0.75rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:10px;">Versões Enviadas</h3>
          
          <div class="versoes-list">
            ${hasVersions ? job.versoes.map((v, idx) => `
              <div class="versao-item ${idx === job.versaoAtualIdx ? 'current' : ''}" data-idx="${idx}">
                <span class="versao-label">${v.label}</span>
                <div class="versao-nome" title="${v.nomeArquivo}">${v.nomeArquivo}</div>
                <div class="versao-status">
                  ${v.aprovadaCliente ? `<span title="Cliente Aprovou">🟢</span>` : ''}
                  ${v.aprovadaInternamente ? `<span title="Interno Aprovou">🔵</span>` : ''}
                </div>
              </div>
            `).join('') : '<div style="color:var(--text-muted); font-size:0.75rem; padding:10px 0;">Nenhuma versão enviada.</div>'}
          </div>

          ${canUpload ? `
            <div class="upload-area" id="proof-upload-zone" style="padding:16px;">
              <div class="upload-icon">📁</div>
              <div class="upload-text" style="font-size:0.75rem;">Subir Prova (PDF/Imagem)</div>
              <input type="file" id="proof-file-input" accept="image/*,.pdf">
            </div>
          ` : ''}
        </div>

        <!-- Visualizador & Carimbo / Aprovação (Direita) -->
        <div style="display:flex; flex-direction:column; min-width:0;">
          <div class="arte-preview-area" id="artwork-preview-container">
            ${currentVer ? 
              (currentVer.dadosBase64 ? 
                `<img src="${currentVer.dadosBase64}" id="artwork-preview-img" style="transform: scale(1) translate(0px, 0px); cursor: grab;">` :
                `<div class="arte-no-preview">
                  <div class="no-prev-icon">📄</div>
                  <div class="upload-text">${currentVer.nomeArquivo}</div>
                  <div style="font-size:0.7rem; color:var(--text-muted); margin-top:6px;">Preview indisponível. Baixe para visualizar.</div>
                  <a href="#" class="btn btn-outline btn-sm" style="margin-top:12px;" onclick="TOAST.show('Download iniciado (simulado)', 'info')">${icon('download')} Baixar Arquivo</a>
                </div>`
              ) : 
              `<div class="arte-no-preview">
                <div class="no-prev-icon">🎨</div>
                <div>Aguardando envio da Prova de Arte</div>
                <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">Suba o arquivo PDF/Imagem da clicheria.</div>
              </div>`
            }
          </div>

          <!-- Controles de aprovação de arte -->
          ${currentVer ? this.renderApprovalControls(job, currentVer) : ''}
        </div>
      </div>
    `;

    // Bind versão clicks
    pane.querySelectorAll('.versao-item').forEach(item => {
      item.addEventListener('click', () => {
        const idx = parseInt(item.dataset.idx);
        AF_DATA.atualizarJob(job.id, { versaoAtualIdx: idx });
        this.renderArte(job);
      });
    });

    // Bind upload clicheria proof
    const proofZone = document.getElementById('proof-upload-zone');
    const proofInput = document.getElementById('proof-file-input');
    if (proofZone && proofInput) {
      proofZone.addEventListener('click', () => proofInput.click());
      proofInput.addEventListener('change', () => {
        if (proofInput.files.length > 0) {
          const file = proofInput.files[0];
          const reader = new FileReader();
          reader.onload = (e) => {
            try {
              // Adicionar versão
              AF_DATA.adicionarVersao(job.id, {
                nomeArquivo: file.name,
                dadosBase64: file.type.startsWith('image/') ? e.target.result : null,
                tipo: 'prova_clicheria'
              }, APP.currentUser);

              TOAST.show('Prova de arte enviada com sucesso!', 'success');
              
              // Se estava na fase triagem e PCP subiu prova, sugerir avançar para clicheria ou aprovação
              this.loadTabContent('arte');
            } catch (err) {
              TOAST.show(err.message, 'error');
            }
          };
          reader.readAsDataURL(file);
        }
      });
    }

    // Zoom & Pan interativo no Preview
    this.setupZoomPan();
  },

  renderApprovalControls(job, currentVer) {
    const user = APP.currentUser;
    const canApproveInternally = ['comercial', 'pcp', 'gerencia'].includes(user.perfil) && !currentVer.aprovadaInternamente;
    const linkStatus = job.linkAprovacaoStatus;

    let linkPanel = '';
    if (job.fase === 'aprovacao') {
      if (linkStatus === 'aprovado') {
        linkPanel = `
          <div style="padding:14px; background:rgba(34,211,165,0.06); border:1px solid rgba(34,211,165,0.3); border-radius:var(--radius-md); display:flex; justify-content:space-between; align-items:center;">
            <div>
              <div style="font-weight:700; font-size:0.83rem; color:var(--accent-success);">Aprovado pelo Cliente! ✅</div>
              <div style="font-size:0.75rem; color:var(--text-muted)">Assinatura registrada via portal externo. Pronto para faturamento/cotação.</div>
            </div>
          </div>
        `;
      } else if (linkStatus === 'revisao') {
        linkPanel = `
          <div style="padding:14px; background:rgba(240,78,55,0.06); border:1px solid rgba(240,78,55,0.3); border-radius:var(--radius-md); margin-bottom:12px;">
            <div style="font-weight:700; font-size:0.83rem; color:var(--accent-danger); display:flex; align-items:center; gap:6px;">
              ${icon('refresh')} Cliente Solicitou Alteração
            </div>
            <div style="font-size:0.78rem; color:var(--text-primary); margin-top:4px;">"${job.linkAprovacaoComentario}"</div>
            <div style="font-size:0.7rem; color:var(--text-muted); margin-top:8px;">Suba uma nova versão corrigida para reiniciar o fluxo.</div>
          </div>
        `;
      } else {
        // Link pendente ou não gerado
        const token = job.linkAprovacaoToken;
        const host = window.location.origin + window.location.pathname.replace('index.html', '').replace('login.html', '');
        const fullLink = `${host}pages/approval.html?token=${token}`;

        linkPanel = `
          <div style="padding:14px; background:var(--bg-elevated); border:1px solid var(--border); border-radius:var(--radius-md); margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <div>
                <div style="font-weight:700; font-size:0.83rem;">Link de Aprovação do Cliente</div>
                <div style="font-size:0.72rem; color:var(--text-muted)">Envie este link externo para aprovação formal do cliente.</div>
              </div>
              ${!token ? `
                <button class="btn btn-outline btn-sm" id="gen-client-link-btn">${icon('link')} Gerar Link</button>
              ` : `
                <button class="btn btn-ghost btn-sm" id="copy-client-link-btn">${icon('copy')} Copiar Link</button>
              `}
            </div>
            ${token ? `
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="text" class="form-control form-control-sm" readonly value="${fullLink}" style="font-family:var(--font-mono); font-size:0.72rem;">
                <span class="badge badge-warning" style="flex-shrink:0;">Vence em 48h</span>
              </div>
            ` : ''}
          </div>
        `;
      }
    }

    return `
      <div style="margin-top:14px; display:flex; flex-direction:column; gap:12px;">
        ${linkPanel}

        <!-- Carimbo de aprovação interna -->
        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; background:var(--bg-elevated); border:1px solid var(--border); border-radius:var(--radius-md);">
          <div>
            <div style="font-weight:700; font-size:0.83rem;">Aprovação Interna (Forpack)</div>
            <div style="font-size:0.72rem; color:var(--text-muted)">Validação preliminar antes de enviar para o cliente.</div>
          </div>
          ${currentVer.aprovadaInternamente ? `
            <span class="badge badge-primary">${icon('check')} Aprovado Internamente</span>
          ` : `
            ${canApproveInternally ? `
              <button class="btn btn-primary btn-sm" id="approve-internally-btn">${icon('check')} Aprovar Arte Interna</button>
            ` : `<span style="font-size:0.75rem; color:var(--text-muted);">Apenas PCP/Comercial</span>`}
          `}
        </div>

        <!-- Carimbos digitais gravados na arte -->
        ${currentVer.carimbos.length > 0 ? `
          <div style="margin-top:8px;">
            <div style="font-size:0.7rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:6px;">Carimbos de Auditoria na Arte</div>
            <div class="carimbos-list">
              ${currentVer.carimbos.map(car => `
                <div class="carimbo-item ${car.tipo === 'aprovacao_cliente' ? 'aprovado' : 'aprovado'}">
                  <div class="carimbo-icon">${car.tipo === 'aprovacao_cliente' ? '🎯' : '🏢'}</div>
                  <div class="carimbo-info">
                    <div class="carimbo-title">${car.tipo === 'aprovacao_cliente' ? 'Aprovado pelo Cliente' : 'Aprovado Internamente'}</div>
                    <div class="carimbo-meta">${car.usuarioNome} (${car.usuarioCargo})</div>
                    ${car.comentario ? `<div style="font-size:0.75rem; color:var(--text-primary); margin-top:2px;">"${car.comentario}"</div>` : ''}
                  </div>
                  <div class="carimbo-timestamp">${AF_DATA.formatarDataHora(car.timestamp)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    // Bindings
    setTimeout(() => {
      // Aprovar internamente
      const appIntBtn = document.getElementById('approve-internally-btn');
      if (appIntBtn) {
        appIntBtn.addEventListener('click', () => {
          try {
            AF_DATA.aprovarArteInternamente(job.id, currentVer.id, APP.currentUser);
            TOAST.show('Arte aprovada internamente com sucesso!', 'success');
            this.loadTabContent('arte');
          } catch (err) {
            TOAST.show(err.message, 'error');
          }
        });
      }

      // Gerar link do cliente
      const genBtn = document.getElementById('gen-client-link-btn');
      if (genBtn) {
        genBtn.addEventListener('click', () => {
          try {
            AF_DATA.gerarTokenAprovacao(job.id, currentVer.id, 48, APP.currentUser);
            TOAST.show('Link gerado com validade de 48 horas!', 'success');
            this.loadTabContent('arte');
          } catch (err) {
            TOAST.show(err.message, 'error');
          }
        });
      }

      // Copiar link do cliente
      const copyBtn = document.getElementById('copy-client-link-btn');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          const host = window.location.origin + window.location.pathname.replace('index.html', '').replace('login.html', '');
          const fullLink = `${host}pages/approval.html?token=${job.linkAprovacaoToken}`;
          
          navigator.clipboard.writeText(fullLink).then(() => {
            TOAST.show('Link copiado para a área de transferência!', 'success');
          }).catch(() => {
            TOAST.show('Erro ao copiar. Copie manualmente no campo.', 'error');
          });
        });
      }
    }, 50);
  },

  setupZoomPan() {
    const img = document.getElementById('artwork-preview-img');
    const container = document.getElementById('artwork-preview-container');
    if (!img || !container) return;

    let scale = 1;
    let isDragging = false;
    let startX = 0, startY = 0;
    let translateX = 0, translateY = 0;

    container.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoom = e.deltaY < 0 ? 0.1 : -0.1;
      scale = Math.min(Math.max(0.5, scale + zoom), 4);
      img.style.transform = `scale(${scale}) translate(${translateX}px, ${translateY}px)`;
    });

    img.addEventListener('mousedown', (e) => {
      e.preventDefault();
      isDragging = true;
      startX = e.clientX - translateX;
      startY = e.clientY - translateY;
      img.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      translateX = e.clientX - startX;
      translateY = e.clientY - startY;
      img.style.transform = `scale(${scale}) translate(${translateX}px, ${translateY}px)`;
    });

    window.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        img.style.cursor = 'grab';
      }
    });

    // duplo clique reseta
    container.addEventListener('dblclick', () => {
      scale = 1;
      translateX = 0;
      translateY = 0;
      img.style.transform = `scale(1) translate(0px, 0px)`;
    });
  },

  // ── ABA 3: Comunicação & Comentários ──────────────────────────────────────
  renderComunicacao(job) {
    const pane = document.getElementById('pane-comunicacao');
    
    pane.innerHTML = `
      <div style="display:flex; flex-direction:column; height:380px;">
        <div style="flex:1; overflow-y:auto; padding-right:6px; margin-bottom:12px;" id="comments-timeline-container">
          ${job.comentarios && job.comentarios.length > 0 ? job.comentarios.map(c => `
            <div style="display:flex; gap:10px; margin-bottom:12px; align-items:flex-start;">
              <div class="avatar" style="background:${c.avatarColor}; width:28px; height:28px; font-size:0.65rem;">${c.iniciais}</div>
              <div style="flex:1; background:var(--bg-elevated); border:1px solid var(--border); padding:8px 12px; border-radius:var(--radius-md);">
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.7rem; color:var(--text-muted);">
                  <span><strong>${c.usuarioNome}</strong> (${c.usuarioCargo})</span>
                  <span>${AF_DATA.formatarDataHora(c.timestamp)}</span>
                </div>
                <div style="font-size:0.8rem; color:var(--text-primary); white-space:pre-wrap;">${c.texto}</div>
              </div>
            </div>
          `).join('') : `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; color:var(--text-muted);">
              <div style="font-size:1.8rem; margin-bottom:6px;">💬</div>
              <div style="font-size:0.8rem">Nenhum comentário ainda. Comece a conversa!</div>
            </div>
          `}
        </div>

        <form id="comment-add-form" style="display:flex; gap:8px;">
          <input type="text" class="form-control" id="comment-text-input" placeholder="Escreva uma mensagem técnica para a equipe..." required autocomplete="off">
          <button type="submit" class="btn btn-primary">${icon('send')}</button>
        </form>
      </div>
    `;

    // Scroll to bottom
    const box = document.getElementById('comments-timeline-container');
    if (box) box.scrollTop = box.scrollHeight;

    // Submit
    const cForm = document.getElementById('comment-add-form');
    if (cForm) {
      cForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('comment-text-input');
        const text = input.value.trim();
        if (!text) return;

        try {
          const com = AF_DATA.adicionarComentario(job.id, text, APP.currentUser);
          
          if (typeof NOTIF_SYSTEM !== 'undefined') {
            NOTIF_SYSTEM.notifyNewComment(job, com);
          }

          input.value = '';
          this.loadTabContent('comunicacao');
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      });
    }
  },

  // ── ABA 4: Histórico & Auditoria (Linha do Tempo) ─────────────────────────
  renderHistorico(job) {
    const pane = document.getElementById('pane-historico');
    const user = APP.currentUser;

    pane.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <h3 style="font-size:0.78rem; font-weight:700; color:var(--text-muted); text-transform:uppercase;">Histórico de Operações</h3>
        <div style="display:flex; gap:6px;">
          ${APP.can(user.perfil, 'ver_analytics') ? `
            <button class="btn btn-purple btn-sm" id="job-cost-btn">${icon('dollar')} Custos / Cotação</button>
          ` : ''}
          ${APP.can(user.perfil, 'emitir_ordem') ? `
            <button class="btn btn-success btn-sm" id="job-og-btn">${icon('printer')} Ordem de Gravação</button>
          ` : ''}
        </div>
      </div>

      <div class="timeline" style="max-height:300px; overflow-y:auto;">
        ${job.auditTrail && job.auditTrail.length > 0 ? job.auditTrail.slice().reverse().map(a => `
          <div class="timeline-item">
            <div class="tl-meta">
              <strong class="tl-user">${a.usuarioNome}</strong> · ${a.usuarioCargo} · ${AF_DATA.formatarDataHora(a.timestamp)}
            </div>
            <div class="tl-content">${a.detalhes}</div>
          </div>
        `).join('') : '<div style="color:var(--text-muted); font-size:0.75rem;">Nenhum registro.</div>'}
      </div>
    `;

    // Bindings de botões extras
    setTimeout(() => {
      const costBtn = document.getElementById('job-cost-btn');
      if (costBtn) {
        costBtn.addEventListener('click', () => {
          closeModal();
          CALCULATOR_UI.open(job.id);
        });
      }

      const ogBtn = document.getElementById('job-og-btn');
      if (ogBtn) {
        ogBtn.addEventListener('click', () => {
          closeModal();
          PDF_UI.open(job.id);
        });
      }
    }, 50);
  }
};
