/**
 * ArtFlow - Forpack | Kanban.js
 * Visualização em colunas, filtros, busca e lógica de drag-and-drop (SortableJS).
 */

const KANBAN_UI = {
  activeSearch: '',
  activeSlaFilter: 'todos',
  sortables: [],

  render(container) {
    container.innerHTML = `
      <div class="page-content" style="padding-bottom:10px;">
        <div class="page-header" style="margin-bottom:16px;">
          <div class="page-header-left">
            <h1 class="page-title">Pipeline de Jobs</h1>
            <p class="page-description">Arraste e solte os cards para avançar as fases do processo técnico.</p>
          </div>
        </div>

        <!-- Barra de filtros -->
        <div class="kanban-filters">
          <div class="kanban-search">
            <span class="search-icon">${icon('eye')}</span>
            <input type="text" class="form-control form-control-sm" id="kanban-search-input" placeholder="Buscar por cliente, produto ou número..." value="${this.activeSearch}">
          </div>
          
          <div style="display:flex; gap:6px;">
            <select class="form-control form-control-sm" id="kanban-sla-filter" style="width:150px;">
              <option value="todos" ${this.activeSlaFilter === 'todos' ? 'selected' : ''}>Todos os Prazos</option>
              <option value="atrasado" ${this.activeSlaFilter === 'atrasado' ? 'selected' : ''}>Atrasados 🔴</option>
              <option value="critico" ${this.activeSlaFilter === 'critico' ? 'selected' : ''}>Críticos 🟡</option>
              <option value="atencao" ${this.activeSlaFilter === 'atencao' ? 'selected' : ''}>Atenção 🟡</option>
              <option value="ok" ${this.activeSlaFilter === 'ok' ? 'selected' : ''}>No Prazo 🟢</option>
            </select>
          </div>
        </div>

        <!-- Kanban Board Wrapper -->
        <div class="kanban-wrapper">
          <div class="kanban-board" id="kanban-board-lists">
            <!-- As colunas serão renderizadas aqui -->
          </div>
        </div>
      </div>
    `;

    this.renderBoard();
    this.bindFilters();
  },

  renderBoard() {
    const board = document.getElementById('kanban-board-lists');
    if (!board) return;

    // Limpar sortables anteriores
    this.sortables.forEach(s => s.destroy());
    this.sortables = [];

    const fases = ['triagem', 'clicheria', 'aprovacao', 'cotacao', 'liberado'];
    const jobs = AF_DATA.getJobs();

    board.innerHTML = fases.map(fase => {
      const filteredJobs = jobs.filter(j => {
        if (j.fase !== fase) return false;
        
        // Filtro de Busca
        if (this.activeSearch) {
          const query = this.activeSearch.toLowerCase();
          const numStr = `#${String(j.numero).padStart(4, '0')}`;
          const matches = j.clienteNome.toLowerCase().includes(query) || 
                          j.produto.toLowerCase().includes(query) || 
                          numStr.includes(query) ||
                          String(j.numero).includes(query);
          if (!matches) return false;
        }

        // Filtro de SLA
        if (this.activeSlaFilter !== 'todos') {
          const dias = AF_DATA.diasRestantes(j.dataEntregaPrometida);
          const status = AF_DATA.slaStatus(dias);
          if (status !== this.activeSlaFilter) return false;
        }

        return true;
      });

      return this.renderColumn(fase, filteredJobs);
    }).join('');

    this.initDragAndDrop();
    this.bindCardClicks();
  },

  renderColumn(fase, jobs) {
    const user = APP.currentUser;
    const canCreate = ['comercial', 'pcp', 'gerencia'].includes(user.perfil);
    
    return `
      <div class="kanban-col" data-fase="${fase}">
        <div class="kanban-col-header">
          <span class="kanban-col-title">${AF_DATA.FASE_LABELS[fase]}</span>
          <span class="kanban-col-count">${jobs.length}</span>
        </div>
        
        <div class="kanban-cards" data-fase="${fase}" id="cards-fase-${fase}">
          ${jobs.map(j => this.renderCard(j)).join('')}
          ${fase === 'triagem' && canCreate ? `
            <div class="kanban-add-btn" onclick="JOB_UI.openNewJobModal()">
              ${icon('plus')} Criar Job
            </div>
          ` : ''}
        </div>
      </div>
    `;
  },

  renderCard(j) {
    const dias = AF_DATA.diasRestantes(j.dataEntregaPrometida);
    const sla = AF_DATA.slaStatus(dias);
    const jobNumStr = `#${String(j.numero).padStart(4, '0')}`;

    // Deadline Text
    let deadlineHtml = '';
    if (dias !== null) {
      const cls = sla === 'atrasado' ? 'atrasado' : (sla === 'critico' || sla === 'atencao' ? 'critico' : '');
      const text = dias < 0 ? `${Math.abs(dias)}d atrasado` : dias === 0 ? 'Vence hoje' : `${dias}d restante${dias > 1 ? 's' : ''}`;
      deadlineHtml = `<span class="card-deadline ${cls}">${icon('clock')} ${text}</span>`;
    } else {
      deadlineHtml = `<span class="card-deadline">${icon('clock')} Sem prazo</span>`;
    }

    // Badge de aprovação do cliente
    let approvalHtml = '';
    if (j.fase === 'aprovacao' || j.versoes.length > 0) {
      if (j.linkAprovacaoStatus === 'aprovado') {
        approvalHtml = `<div class="card-approval-status approval-aprovado">${icon('check')} Cliente Aprovou</div>`;
      } else if (j.linkAprovacaoStatus === 'revisao') {
        approvalHtml = `<div class="card-approval-status approval-revisao">${icon('refresh')} Revisão Solicitada</div>`;
      } else if (j.linkAprovacaoStatus === 'pendente') {
        approvalHtml = `<div class="card-approval-status approval-pendente">${icon('clock')} Aguardando Cliente</div>`;
      }
    }

    return `
      <div class="kanban-card" data-id="${j.id}" data-sla="${sla}">
        <div class="card-header-row">
          <span class="card-job-num">${jobNumStr}</span>
          <span class="badge badge-muted" style="font-size:0.6rem;">${j.tipoFilme.split(' ')[0]}</span>
        </div>
        
        <div class="card-produto" title="${j.produto}">${j.produto}</div>
        <div class="card-cliente" title="${j.clienteNome}">${j.clienteNome}</div>
        
        <div class="card-meta">
          <span class="card-meta-item">${icon('package')} ${j.larguraMm}x${j.passoMm}</span>
          ${j.qtdCores > 0 ? `<span class="card-meta-item" style="color:var(--accent-primary-l)">🎨 ${j.qtdCores} Cores</span>` : ''}
        </div>
        
        ${approvalHtml}

        <div class="card-footer">
          <div class="card-responsible">
            <div class="avatar avatar-sm" style="background:${j.criadoPor?.avatarColor || '#6b7d96'}" title="Criado por: ${j.criadoPor?.nome}">
              ${j.criadoPor?.iniciais || 'FP'}
            </div>
            <span class="card-responsible-name">${j.criadoPor?.nome.split(' ')[0]}</span>
          </div>
          ${deadlineHtml}
        </div>
      </div>
    `;
  },

  initDragAndDrop() {
    if (typeof Sortable === 'undefined') {
      console.warn("SortableJS não foi carregado ainda.");
      return;
    }

    const cols = document.querySelectorAll('.kanban-cards');
    cols.forEach(el => {
      const s = new Sortable(el, {
        group: 'kanban-pipeline',
        animation: 150,
        ghostClass: 'drag-ghost',
        draggable: '.kanban-card',
        onEnd: (evt) => {
          const jobId = evt.item.dataset.id;
          const targetFase = evt.to.dataset.fase;
          const sourceFase = evt.from.dataset.fase;

          if (sourceFase === targetFase) return;

          try {
            // Validar transições e regras de negócio usando a camada de controle do Job
            JOB_CONTROL.validarMudarFase(jobId, targetFase, APP.currentUser);
            
            // Avançar a fase efetivamente
            AF_DATA.avancarFase(jobId, targetFase, APP.currentUser);
            
            // Disparar notificações
            if (typeof NOTIF_SYSTEM !== 'undefined') {
              const updatedJob = AF_DATA.getJobById(jobId);
              NOTIF_SYSTEM.notifyPhaseChange(updatedJob, sourceFase, targetFase);
            }

            TOAST.show('Fase atualizada com sucesso!', 'success');
            
            // Recarregar
            this.renderBoard();
          } catch (err) {
            TOAST.show(err.message || 'Mudança bloqueada.', 'error');
            // Reverter movimento visualmente
            this.renderBoard();
          }
        }
      });
      this.sortables.push(s);
    });
  },

  bindFilters() {
    const search = document.getElementById('kanban-search-input');
    if (search) {
      search.addEventListener('input', (e) => {
        this.activeSearch = e.target.value;
        this.renderBoard();
      });
    }

    const sla = document.getElementById('kanban-sla-filter');
    if (sla) {
      sla.addEventListener('change', (e) => {
        this.activeSlaFilter = e.target.value;
        this.renderBoard();
      });
    }
  },

  bindCardClicks() {
    document.querySelectorAll('.kanban-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.dataset.id;
        JOB_UI.openJob(id);
      });
    });
  }
};
