/**
 * ArtFlow - Forpack | Notifications.js
 * Painel de notificações in-app e push simulado.
 */

const NOTIF_UI = {
  // Abre/fecha o painel de notificações lateral/suspenso
  toggle() {
    let panel = document.getElementById('notif-panel');
    if (panel) {
      panel.remove();
      APP.notifPanelOpen = false;
      return;
    }

    APP.notifPanelOpen = true;
    const user = APP.currentUser;
    const notifs = AF_DATA.getNotificacoesUsuario(user.id);

    panel = document.createElement('div');
    panel.id = 'notif-panel';
    panel.className = 'dropdown-menu';
    panel.style.cssText = 'top: calc(var(--topbar-h) - 10px); right: 80px; position: fixed; width: 320px; max-height: 480px; display: flex; flex-direction: column;';

    panel.innerHTML = `
      <div style="padding:14px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
        <span style="font-weight:700;font-size:0.9rem">Central de Notificações</span>
        ${notifs.filter(n => !n.lida).length > 0 ? `
          <button class="btn btn-ghost btn-sm" id="notif-mark-all" style="padding:2px 8px; font-size:0.7rem;">Lidas</button>
        ` : ''}
      </div>
      <div style="flex:1; overflow-y:auto; min-height:100px;" id="notif-list-container">
        ${this.renderList(notifs)}
      </div>
    `;

    document.body.appendChild(panel);

    // Bind mark all
    const markAllBtn = document.getElementById('notif-mark-all');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        AF_DATA.marcarTodasLidas(user.id);
        APP.renderShell();
        this.updateList();
      });
    }

    // Fechar ao clicar fora
    setTimeout(() => {
      document.addEventListener('click', (e) => {
        const p = document.getElementById('notif-panel');
        const btn = document.getElementById('notif-toggle-btn');
        if (p && !p.contains(e.target) && !btn.contains(e.target)) {
          p.remove();
          APP.notifPanelOpen = false;
        }
      }, { once: true });
    }, 10);
  },

  renderList(notifs) {
    if (!notifs.length) {
      return `
        <div style="padding:40px 20px; text-align:center; color:var(--text-muted);">
          <div style="font-size:1.5rem; margin-bottom:8px;">🔔</div>
          <div style="font-size:0.8rem">Nenhuma notificação por aqui</div>
        </div>
      `;
    }

    const typeIcons = { info: 'ℹ️', sucesso: '✅', alerta: '⚠️', erro: '❌' };

    return notifs.map(n => `
      <div class="dropdown-item notif-item ${n.lida ? '' : 'unread'}" 
           style="border-bottom: 1px solid var(--border); display:flex; gap:10px; padding:12px; align-items:flex-start; cursor:pointer;" 
           data-id="${n.id}" data-jobid="${n.jobId}">
        <span style="font-size:1rem; margin-top:2px;">${typeIcons[n.tipo] || '🔔'}</span>
        <div style="flex:1; min-width:0;">
          <div style="font-weight:600; font-size:0.8rem; color:var(--text-primary); line-height:1.2; margin-bottom:2px;">${n.titulo}</div>
          <div style="font-size:0.75rem; color:var(--text-secondary); line-height:1.3; overflow:hidden; text-overflow:ellipsis;">${n.mensagem}</div>
          <div style="font-size:0.65rem; color:var(--text-muted); margin-top:4px;">${AF_DATA.formatarDataHora(n.criadaEm)}</div>
        </div>
        ${!n.lida ? `<span style="width:6px; height:6px; border-radius:50%; background:var(--accent-primary); margin-top:6px; flex-shrink:0;"></span>` : ''}
      </div>
    `).join('');
  },

  updateList() {
    const container = document.getElementById('notif-list-container');
    if (container) {
      const notifs = AF_DATA.getNotificacoesUsuario(APP.currentUser.id);
      container.innerHTML = this.renderList(notifs);
      this.bindListEvents();
    }
  },

  bindListEvents() {
    document.querySelectorAll('.notif-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = item.dataset.id;
        const jobId = item.dataset.jobid;

        AF_DATA.marcarNotificacaoLida(id);
        APP.renderShell();

        const panel = document.getElementById('notif-panel');
        if (panel) panel.remove();
        APP.notifPanelOpen = false;

        if (jobId && jobId !== 'null') {
          JOB_UI.openJob(jobId);
        }
      });
    });
  }
};

// Extensão do AF_DATA para envio de notificações automáticas baseadas em regras de negócio
const NOTIF_SYSTEM = {
  notifyPhaseChange(job, anterior, novo) {
    const pcpUsers = AF_DATA.getUsers().filter(u => u.perfil === 'pcp');
    const comUsers = AF_DATA.getUsers().filter(u => u.perfil === 'comercial');
    const finUsers = AF_DATA.getUsers().filter(u => u.perfil === 'financeiro');
    const gerUsers = AF_DATA.getUsers().filter(u => u.perfil === 'gerencia');

    const jobNumStr = `#${String(job.numero).padStart(4, '0')}`;
    const jobTitle = `Job ${jobNumStr} - ${job.produto}`;

    // Notificar criador do job
    if (job.criadoPor && job.criadoPor.id !== APP.currentUser.id) {
      AF_DATA.criarNotificacao({
        para: job.criadoPor.id,
        titulo: `Fase Alterada: ${AF_DATA.FASE_LABELS[novo]}`,
        mensagem: `O job ${jobTitle} mudou de ${AF_DATA.FASE_LABELS[anterior]} para ${AF_DATA.FASE_LABELS[novo]}.`,
        tipo: 'info',
        jobId: job.id
      });
    }

    // Regras específicas de fases
    if (novo === 'triagem') {
      // Notificar todos do PCP
      pcpUsers.forEach(u => {
        if (u.id !== APP.currentUser.id) {
          AF_DATA.criarNotificacao({
            para: u.id,
            titulo: `Nova Triagem Pendente`,
            mensagem: `${jobTitle} foi enviado para Triagem PCP.`,
            tipo: 'alerta',
            jobId: job.id
          });
        }
      });
    } else if (novo === 'aprovacao') {
      // Notificar Comercial / PCP
      comUsers.forEach(u => {
        AF_DATA.criarNotificacao({
          para: u.id,
          titulo: `Aguardando Aprovação do Cliente`,
          mensagem: `Gere o link e envie para o cliente aprovar a arte do job ${job.produto}.`,
          tipo: 'info',
          jobId: job.id
        });
      });
    } else if (novo === 'cotacao') {
      // Notificar Financeiro e PCP
      finUsers.forEach(u => {
        AF_DATA.criarNotificacao({
          para: u.id,
          titulo: `Cotação de Clichê Requerida`,
          mensagem: `Defina os custos de gravação para o job ${jobTitle}.`,
          tipo: 'alerta',
          jobId: job.id
        });
      });
    } else if (novo === 'liberado') {
      // Notificar Comercial
      comUsers.forEach(u => {
        AF_DATA.criarNotificacao({
          para: u.id,
          titulo: `Job Finalizado! ✅`,
          mensagem: `O clichê para ${jobTitle} foi recebido e liberado pelo PCP.`,
          tipo: 'sucesso',
          jobId: job.id
        });
      });
    }
  },

  notifyNewComment(job, comentario) {
    const user = APP.currentUser;
    const destinatarios = new Set();

    // Notificar criador do job
    if (job.criadoPor && job.criadoPor.id !== user.id) {
      destinatarios.add(job.criadoPor.id);
    }
    
    // PCP envolvidos ou a equipe da fase
    if (job.fase === 'triagem' || job.fase === 'clicheria') {
      AF_DATA.getUsers().filter(u => u.perfil === 'pcp').forEach(u => {
        if (u.id !== user.id) destinatarios.add(u.id);
      });
    } else if (job.fase === 'cotacao') {
      AF_DATA.getUsers().filter(u => u.perfil === 'financeiro').forEach(u => {
        if (u.id !== user.id) destinatarios.add(u.id);
      });
    }

    const jobNumStr = `#${String(job.numero).padStart(4, '0')}`;
    destinatarios.forEach(userId => {
      AF_DATA.criarNotificacao({
        para: userId,
        titulo: `Novo comentário no Job ${jobNumStr}`,
        mensagem: `${user.nomeCompleto}: "${comentario.texto.slice(0, 50)}${comentario.texto.length > 50 ? '...' : ''}"`,
        tipo: 'info',
        jobId: job.id
      });
    });
  }
};
