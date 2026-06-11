/**
 * ArtFlow - Forpack | App.js
 * Roteamento de views, estado global, inicialização e utilitários de UI.
 */

// ── Estado Global ─────────────────────────────────────────────
const APP = {
  currentUser: null,
  currentView: 'dashboard',
  currentJobId: null,
  notifPanelOpen: false,

  // ── Inicialização ─────────────────────────────────────────
  init() {
    AF_DATA.init(); // seed dados

    this.currentUser = AF_DATA.getSession();
    if (!this.currentUser) {
      window.location.href = 'login.html';
      return;
    }

    this.renderShell();
    this.bindGlobal();
    this.navigate('dashboard');
  },

  // ── Renderizar shell (sidebar + topbar) ───────────────────
  renderShell() {
    const user = this.currentUser;
    const perfilLabel = { comercial: 'Comercial', pcp: 'PCP', financeiro: 'Financeiro', gerencia: 'Gerência' };
    const perfilColor = { comercial: 'var(--perfil-comercial)', pcp: 'var(--perfil-pcp)', financeiro: 'var(--perfil-financeiro)', gerencia: 'var(--perfil-gerencia)' };

    // Sidebar
    document.getElementById('sidebar').innerHTML = `
      <div class="sidebar-logo">
        <div class="logo-text">🎨 ArtFlow</div>
        <div class="logo-sub">Forpack — Gestão de Artes</div>
      </div>
      <nav class="sidebar-nav">
        <div class="nav-section-label">Principal</div>
        <div class="nav-item ${this.currentView === 'dashboard' ? 'active' : ''}" data-view="dashboard">
          ${icon('grid')} Dashboard
        </div>
        <div class="nav-item ${this.currentView === 'kanban' ? 'active' : ''}" data-view="kanban">
          ${icon('columns')} Pipeline de Jobs
        </div>
        ${['pcp','financeiro','gerencia'].includes(user.perfil) ? `
        <div class="nav-section-label">Relatórios</div>
        <div class="nav-item ${this.currentView === 'analytics' ? 'active' : ''}" data-view="analytics">
          ${icon('chart')} Analytics
        </div>` : ''}
        ${user.perfil === 'gerencia' ? `
        <div class="nav-section-label">Administração</div>
        <div class="nav-item ${this.currentView === 'users' ? 'active' : ''}" data-view="users">
          ${icon('users')} Usuários
        </div>` : ''}
      </nav>
      <div class="sidebar-footer">
        <div class="nav-item" id="sidebar-logout-btn">
          ${icon('logout')} Sair
        </div>
      </div>
    `;

    // Topbar
    const notifs = AF_DATA.getNotificacoesUsuario(user.id);
    const unread = notifs.filter(n => !n.lida).length;
    document.getElementById('topbar').innerHTML = `
      <button class="btn btn-ghost btn-icon btn-icon-sm" id="mobile-menu-toggle-btn" style="display:none; margin-right:8px;" title="Menu">
        ${icon('menu')}
      </button>
      <div class="topbar-title" id="topbar-title-text">Dashboard</div>
      <div class="topbar-actions">
        ${['comercial','pcp','gerencia'].includes(user.perfil) ? `
        <button class="btn btn-primary btn-sm" id="new-job-btn">
          ${icon('plus')} Novo Job
        </button>` : ''}
        <button class="notif-btn" id="notif-toggle-btn" title="Notificações">
          ${icon('bell')}
          ${unread > 0 ? `<span class="badge">${unread > 9 ? '9+' : unread}</span>` : ''}
        </button>
        <div class="user-menu dropdown" id="user-menu-btn">
          <div class="avatar" style="background:${user.avatarColor}">${user.iniciais}</div>
          <div>
            <div class="user-name">${user.nomeCompleto.split(' ')[0]}</div>
            <div class="user-role" style="color:${perfilColor[user.perfil]}">${perfilLabel[user.perfil]}</div>
          </div>
          ${icon('chevron-down')}
        </div>
      </div>
    `;

    this.bindShell();
  },

  // ── Bindings do shell ─────────────────────────────────────
  bindShell() {
    // Nav items
    document.querySelectorAll('.nav-item[data-view]').forEach(el => {
      el.addEventListener('click', () => {
        this.navigate(el.dataset.view);
        // Fechar sidebar no mobile se estiver navegando
        const sidebar = document.getElementById('sidebar');
        if (sidebar) sidebar.classList.remove('mobile-open');
        const backdrop = document.querySelector('.sidebar-backdrop');
        if (backdrop) backdrop.remove();
      });
    });

    // Toggle menu mobile
    const menuToggle = document.getElementById('mobile-menu-toggle-btn');
    if (menuToggle) {
      menuToggle.addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
          const isOpen = sidebar.classList.toggle('mobile-open');
          let backdrop = document.querySelector('.sidebar-backdrop');
          if (isOpen) {
            if (!backdrop) {
              backdrop = document.createElement('div');
              backdrop.className = 'sidebar-backdrop';
              backdrop.addEventListener('click', () => {
                sidebar.classList.remove('mobile-open');
                backdrop.remove();
              });
              document.body.appendChild(backdrop);
            }
          } else {
            if (backdrop) backdrop.remove();
          }
        }
      });
    }

    // Logout
    const logoutBtn = document.getElementById('sidebar-logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => this.logout());

    // Notificações
    const notifBtn = document.getElementById('notif-toggle-btn');
    if (notifBtn) notifBtn.addEventListener('click', () => NOTIF_UI.toggle());

    // Novo job
    const newJobBtn = document.getElementById('new-job-btn');
    if (newJobBtn) newJobBtn.addEventListener('click', () => JOB_UI.openNewJobModal());

    // User menu dropdown
    const userMenuBtn = document.getElementById('user-menu-btn');
    if (userMenuBtn) {
      userMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleUserDropdown();
      });
    }
  },

  toggleUserDropdown() {
    let existing = document.getElementById('user-dropdown');
    if (existing) { existing.remove(); return; }
    const user = this.currentUser;
    const perfilLabel = { comercial: 'Comercial', pcp: 'PCP', financeiro: 'Financeiro', gerencia: 'Gerência' };

    const dropdown = document.createElement('div');
    dropdown.id = 'user-dropdown';
    dropdown.className = 'dropdown-menu';
    dropdown.style.cssText = 'top: calc(var(--topbar-h) - 10px); right: 20px; position: fixed; min-width: 240px;';
    dropdown.innerHTML = `
      <div class="profile-dropdown">
        <div class="profile-dropdown-header">
          <div class="avatar avatar-lg" style="background:${user.avatarColor}">${user.iniciais}</div>
          <div>
            <div class="profile-dropdown-name">${user.nomeCompleto}</div>
            <div class="profile-dropdown-email">${user.email}</div>
            <div class="perfil-badge perfil-${user.perfil}" style="margin-top:4px;">${perfilLabel[user.perfil]}</div>
          </div>
        </div>
        <div style="font-size:0.72rem;color:var(--text-muted)">Cargo: ${user.cargo}</div>
      </div>
      <div class="dropdown-item" id="ddprofile-btn">${icon('user')} Meu Perfil</div>
      <div class="dropdown-divider"></div>
      <div class="dropdown-item danger" id="ddlogout-btn">${icon('logout')} Sair do Sistema</div>
    `;
    document.body.appendChild(dropdown);
    document.getElementById('ddlogout-btn').addEventListener('click', () => this.logout());
    document.getElementById('ddprofile-btn').addEventListener('click', () => {
      dropdown.remove();
      USER_UI.openProfileModal();
    });
    setTimeout(() => document.addEventListener('click', () => dropdown.remove(), { once: true }), 10);
  },

  // ── Navegação de Views ────────────────────────────────────
  navigate(view) {
    this.currentView = view;
    const titles = { dashboard: 'Dashboard', kanban: 'Pipeline de Jobs', analytics: 'Analytics', users: 'Usuários do Sistema' };
    const titleEl = document.getElementById('topbar-title-text');
    if (titleEl) titleEl.textContent = titles[view] || view;

    // Atualizar nav ativo
    document.querySelectorAll('.nav-item[data-view]').forEach(el => {
      el.classList.toggle('active', el.dataset.view === view);
    });

    // Renderizar view
    const main = document.getElementById('page-area');
    main.innerHTML = '';

    switch(view) {
      case 'dashboard':  DASHBOARD.render(main); break;
      case 'kanban':     KANBAN_UI.render(main); break;
      case 'analytics':  ANALYTICS_UI.render(main); break;
      case 'users':
        if (this.currentUser.perfil !== 'gerencia') { this.navigate('dashboard'); return; }
        USER_UI.render(main);
        break;
    }
  },

  // ── Bindings globais ─────────────────────────────────────
  bindGlobal() {
    // Fechar modal com Escape
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const overlay = document.querySelector('.modal-overlay');
        if (overlay) overlay.remove();
        const dd = document.getElementById('user-dropdown');
        if (dd) dd.remove();
        if (this.notifPanelOpen) NOTIF_UI.toggle();
      }
    });

    // Fechar dropdown ao clicar fora
    document.addEventListener('click', e => {
      const dd = document.getElementById('user-dropdown');
      if (dd && !dd.contains(e.target) && !document.getElementById('user-menu-btn')?.contains(e.target)) {
        dd.remove();
      }
    });
  },

  logout() {
    AF_DATA.clearSession();
    window.location.href = 'login.html';
  },

  // ── Permissões ────────────────────────────────────────────
  can(perfil, acao) {
    const perms = {
      criar_job:              ['comercial','pcp','gerencia'],
      dados_tecnicos:         ['pcp','gerencia'],
      aprovar_viabilidade:    ['pcp','gerencia'],
      gerar_link_aprovacao:   ['comercial','pcp','gerencia'],
      aprovar_arte_interna:   ['comercial','pcp','gerencia'],
      definir_custo:          ['pcp','financeiro','gerencia'],
      assinar_gerencia:       ['gerencia'],
      emitir_ordem:           ['pcp','gerencia'],
      confirmar_cliches:      ['pcp','gerencia'],
      ver_analytics:          ['pcp','financeiro','gerencia'],
      gerenciar_usuarios:     ['gerencia'],
    };
    return (perms[acao] || []).includes(perfil);
  },
};

// ── Dashboard ─────────────────────────────────────────────────
const DASHBOARD = {
  render(container) {
    const user = APP.currentUser;
    const jobs = AF_DATA.getJobs().filter(j => j.fase !== 'cancelado');
    const ativos = jobs.filter(j => j.fase !== 'liberado');
    const aguardAprov = jobs.filter(j => j.fase === 'aprovacao');
    const atrasados = jobs.filter(j => {
      const s = AF_DATA.slaStatus(AF_DATA.diasRestantes(j.dataEntregaPrometida));
      return s === 'atrasado';
    });
    const concluidos = jobs.filter(j => j.fase === 'liberado');
    const custototal = jobs.filter(j => j.custoAprovado).reduce((s,j) => s + (j.custoCalculado || 0), 0);

    container.innerHTML = `
    <div class="page-content">
      <div class="page-header">
        <div class="page-header-left">
          <div class="page-title">Bom dia, ${user.nomeCompleto.split(' ')[0]}! 👋</div>
          <div class="page-description">Aqui está o resumo de hoje — ${new Date().toLocaleDateString('pt-BR', { weekday:'long', day:'2-digit', month:'long' })}</div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card primary" style="cursor:pointer" onclick="APP.navigate('kanban')">
          <div class="kpi-icon">${icon('briefcase')}</div>
          <div class="kpi-value">${ativos.length}</div>
          <div class="kpi-label">Jobs em Andamento</div>
        </div>
        <div class="kpi-card warning" style="cursor:pointer" onclick="APP.navigate('kanban')">
          <div class="kpi-icon">${icon('clock')}</div>
          <div class="kpi-value">${aguardAprov.length}</div>
          <div class="kpi-label">Aguardando Aprovação</div>
        </div>
        <div class="kpi-card danger" style="cursor:pointer" onclick="APP.navigate('kanban')">
          <div class="kpi-icon">${icon('alert')}</div>
          <div class="kpi-value">${atrasados.length}</div>
          <div class="kpi-label">Jobs Atrasados</div>
        </div>
        <div class="kpi-card success">
          <div class="kpi-icon">${icon('check-circle')}</div>
          <div class="kpi-value">${concluidos.length}</div>
          <div class="kpi-label">Concluídos no Total</div>
        </div>
        <div class="kpi-card purple">
          <div class="kpi-icon">${icon('dollar')}</div>
          <div class="kpi-value">R$ ${custototal.toLocaleString('pt-BR',{maximumFractionDigits:0})}</div>
          <div class="kpi-label">Custo Total de Clichês</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <!-- Atividade recente -->
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Atividade Recente</div>
              <div class="card-subtitle">Últimas ações no sistema</div>
            </div>
          </div>
          <div id="recent-activity"></div>
        </div>

        <!-- Alertas de Prazo -->
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Alertas de Prazo</div>
              <div class="card-subtitle">Jobs que precisam de atenção</div>
            </div>
          </div>
          <div id="sla-alerts"></div>
        </div>
      </div>
    </div>`;

    this.renderRecentActivity(jobs);
    this.renderSlaAlerts(jobs);
  },

  renderRecentActivity(jobs) {
    const container = document.getElementById('recent-activity');
    const allAudits = [];
    jobs.forEach(j => {
      (j.auditTrail || []).forEach(a => allAudits.push({ ...a, jobNumero: j.numero, jobId: j.id, produto: j.produto }));
    });
    allAudits.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
    const recent = allAudits.slice(0, 8);

    if (!recent.length) {
      container.innerHTML = `<div class="empty-state" style="padding:30px"><div class="empty-state-icon">📋</div><div class="empty-state-desc">Nenhuma atividade registrada</div></div>`;
      return;
    }

    const evtIcons = { job_criado:'📂', fase_alterada:'🔄', arte_aprovada_internamente:'✅', arte_aprovada_cliente:'🎉', link_aprovacao_gerado:'🔗', versao_adicionada:'📎', revisao_solicitada_cliente:'🔄', custo_aprovado:'💰', ordem_gravacao_emitida:'🖨️', cliches_recebidos:'📦' };

    container.innerHTML = `<div class="timeline">
      ${recent.map(a => `
        <div class="timeline-item" style="cursor:pointer" onclick="JOB_UI.openJob('${a.jobId}')">
          <div class="tl-meta">
            <span>${evtIcons[a.evento] || '•'}</span>
            <strong class="tl-user">${a.usuarioNome}</strong> · ${AF_DATA.formatarDataHora(a.timestamp)}
          </div>
          <div class="tl-content">
            <span style="color:var(--accent-primary);font-family:var(--font-mono);font-size:0.7rem">#${String(a.jobNumero).padStart(4,'0')}</span>
            ${a.detalhes}
          </div>
        </div>
      `).join('')}
    </div>`;
  },

  renderSlaAlerts(jobs) {
    const container = document.getElementById('sla-alerts');
    const alertJobs = jobs.filter(j => j.fase !== 'liberado').map(j => ({
      ...j,
      sla: AF_DATA.slaStatus(AF_DATA.diasRestantes(j.dataEntregaPrometida)),
      dias: AF_DATA.diasRestantes(j.dataEntregaPrometida),
    })).filter(j => j.sla !== 'sem-prazo' && j.sla !== 'ok')
      .sort((a,b) => (a.dias??999) - (b.dias??999));

    if (!alertJobs.length) {
      container.innerHTML = `<div class="empty-state" style="padding:30px"><div class="empty-state-icon">🟢</div><div class="empty-state-desc">Todos os jobs estão dentro do prazo!</div></div>`;
      return;
    }

    container.innerHTML = alertJobs.slice(0,6).map(j => {
      const diasText = j.dias < 0 ? `${Math.abs(j.dias)}d atrasado` : j.dias === 0 ? 'Vence hoje!' : `${j.dias}d restante${j.dias>1?'s':''}`;
      const color = j.sla === 'atrasado' ? 'var(--accent-danger)' : 'var(--accent-warning)';
      return `
        <div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer" onclick="JOB_UI.openJob('${j.id}')">
          <span class="sla-dot sla-${j.sla}"></span>
          <div style="flex:1;min-width:0">
            <div style="font-size:0.82rem;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${j.produto}</div>
            <div style="font-size:0.72rem;color:var(--text-muted)">${j.clienteNome} · ${AF_DATA.FASE_LABELS[j.fase]}</div>
          </div>
          <span style="font-size:0.72rem;font-weight:700;color:${color};white-space:nowrap">${diasText}</span>
        </div>`;
    }).join('');
  },
};

// ── Ícones SVG inline ─────────────────────────────────────────
function icon(name) {
  const icons = {
    grid: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>`,
    columns: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="18" rx="1"/><rect x="13" y="3" width="8" height="18" rx="1"/></svg>`,
    chart: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    users: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    logout: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
    bell: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    plus: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    chevron_down: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    user: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    briefcase: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
    clock: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    alert: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    'check-circle': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    dollar: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    'chevron-down': `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    edit: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    trash: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    copy: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    upload: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>`,
    download: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="8 17 12 21 16 17"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29"/></svg>`,
    link: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    send: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
    lock: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    check: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    printer: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    package: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
    'x': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    eye: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    'eye-off': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
    refresh: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`,
    menu: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
  };
  return icons[name] || `<span>•</span>`;
}

// ── Toast UI ──────────────────────────────────────────────────
const TOAST = {
  show(msg, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { info:'ℹ️', success:'✅', warning:'⚠️', error:'❌' };
    toast.innerHTML = `<span class="toast-icon">${icons[type]||'ℹ️'}</span><span class="toast-msg">${msg}</span><span class="toast-close">✕</span>`;
    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
    container.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
  }
};

// ── Modal helpers ─────────────────────────────────────────────
function openModal(contentHTML, opts = {}) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'active-modal-overlay';
  const modalCls = opts.wide ? 'modal modal-wide' : opts.sm ? 'modal modal-sm' : 'modal';
  overlay.innerHTML = `<div class="${modalCls}" id="active-modal">${contentHTML}</div>`;
  if (!opts.noBackdropClose) {
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
  }
  document.body.appendChild(overlay);
  return overlay;
}
function closeModal() {
  const el = document.getElementById('active-modal-overlay');
  if (el) el.remove();
}

// ── Inicializar ao carregar ───────────────────────────────────
window.addEventListener('DOMContentLoaded', () => APP.init());
