/**
 * ArtFlow - Forpack | Users.js
 * Interface de gerenciamento de usuários (Gerência) e edição de perfil próprio.
 */

const USER_UI = {
  // Renderiza a lista de usuários (para Gerência)
  render(container) {
    const users = AF_DATA.getUsers();
    
    container.innerHTML = `
      <div class="page-content">
        <div class="page-header">
          <div class="page-header-left">
            <h1 class="page-title">Usuários do Sistema</h1>
            <p class="page-description">Gerenciamento de operadores e permissões de acesso.</p>
          </div>
          <button class="btn btn-primary" id="add-user-btn">
            ${icon('plus')} Novo Usuário
          </button>
        </div>

        <div class="users-grid">
          ${users.map(u => this.renderUserCard(u)).join('')}
        </div>
      </div>
    `;

    this.bindEvents();
  },

  renderUserCard(u) {
    const perfilLabels = { comercial: 'Comercial', pcp: 'PCP', financeiro: 'Financeiro', gerencia: 'Gerência' };
    const dateText = u.criadoEm ? AF_DATA.formatarData(u.criadoEm) : '—';
    const lastAccessText = u.ultimoAcesso ? AF_DATA.formatarDataHora(u.ultimoAcesso) : 'Nunca acessou';

    return `
      <div class="user-card ${u.ativo ? '' : 'inactive'}" id="user-card-${u.id}">
        <div class="avatar avatar-lg" style="background:${u.avatarColor}">${u.iniciais}</div>
        <div class="user-card-info">
          <div class="user-card-name">
            ${u.nomeCompleto} 
            ${u.id === APP.currentUser.id ? '<span style="font-size:0.7rem; color:var(--accent-primary)">(Você)</span>' : ''}
          </div>
          <div class="user-card-meta">
            <span class="perfil-badge perfil-${u.perfil}">${perfilLabels[u.perfil]}</span>
            <span>·</span>
            <span>${u.cargo}</span>
            <span>·</span>
            <span style="font-family:var(--font-mono)">${u.email}</span>
          </div>
          <div style="font-size:0.68rem; color:var(--text-muted); margin-top:4px;">
            Criado em: ${dateText} | Último acesso: ${lastAccessText}
          </div>
        </div>
        <div class="user-card-actions">
          <button class="btn btn-ghost btn-icon btn-sm edit-usr-btn" data-id="${u.id}" title="Editar Usuário">
            ${icon('edit')}
          </button>
          ${u.id !== APP.currentUser.id ? `
            <button class="btn btn-ghost btn-icon btn-sm toggle-usr-active" data-id="${u.id}" title="${u.ativo ? 'Desativar' : 'Ativar'}">
              <span class="status-dot ${u.ativo ? 'ativo' : 'inativo'}"></span>
            </button>
          ` : ''}
        </div>
      </div>
    `;
  },

  bindEvents() {
    // Adicionar novo usuário
    const addBtn = document.getElementById('add-user-btn');
    if (addBtn) {
      addBtn.addEventListener('click', () => this.openUserModal());
    }

    // Editar usuário
    document.querySelectorAll('.edit-usr-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const u = AF_DATA.getUserById(id);
        if (u) this.openUserModal(u);
      });
    });

    // Ativar/Desativar
    document.querySelectorAll('.toggle-usr-active').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        try {
          const u = AF_DATA.alternarAtivo(id);
          TOAST.show(`Usuário ${u.nomeCompleto} ${u.ativo ? 'ativado' : 'desativado'} com sucesso!`, 'success');
          this.render(document.getElementById('page-area'));
        } catch (err) {
          TOAST.show(err.message, 'error');
        }
      });
    });
  },

  openUserModal(user = null) {
    const isEdit = !!user;
    const title = isEdit ? 'Editar Usuário' : 'Novo Usuário';
    
    const content = `
      <div class="modal-header">
        <h2 class="modal-title">${title}</h2>
        <button class="modal-close" onclick="closeModal()">${icon('x')}</button>
      </div>
      <div class="modal-body">
        <form class="new-user-form" id="user-form">
          <div class="form-group">
            <label class="form-label">Nome Completo <span class="required">*</span></label>
            <input type="text" class="form-control" id="usr-nome" required value="${isEdit ? user.nomeCompleto : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">E-mail <span class="required">*</span></label>
            <input type="email" class="form-control" id="usr-email" required value="${isEdit ? user.email : ''}" ${isEdit ? 'disabled' : ''}>
          </div>
          <div class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Cargo/Função <span class="required">*</span></label>
              <input type="text" class="form-control" id="usr-cargo" required placeholder="Ex: Analista Comercial" value="${isEdit ? user.cargo : ''}">
            </div>
            <div class="form-group">
              <label class="form-label">Perfil de Acesso <span class="required">*</span></label>
              <select class="form-control" id="usr-perfil" required>
                <option value="comercial" ${isEdit && user.perfil === 'comercial' ? 'selected' : ''}>Comercial</option>
                <option value="pcp" ${isEdit && user.perfil === 'pcp' ? 'selected' : ''}>PCP</option>
                <option value="financeiro" ${isEdit && user.perfil === 'financeiro' ? 'selected' : ''}>Financeiro</option>
                <option value="gerencia" ${isEdit && user.perfil === 'gerencia' ? 'selected' : ''}>Gerência</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">${isEdit ? 'Nova Senha (deixe em branco para manter)' : 'Senha de Acesso <span class="required">*</span>'}</label>
            <input type="password" class="form-control" id="usr-senha" ${isEdit ? '' : 'required'} minlength="6" placeholder="${isEdit ? 'Senha secreta se for alterar' : 'Mínimo 6 caracteres'}">
          </div>
          <div class="modal-actions" style="margin-top:20px;">
            <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Salvar Usuário</button>
          </div>
        </form>
      </div>
    `;

    openModal(content);

    document.getElementById('user-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nomeCompleto = document.getElementById('usr-nome').value.trim();
      const cargo = document.getElementById('usr-cargo').value.trim();
      const perfil = document.getElementById('usr-perfil').value;
      const senha = document.getElementById('usr-senha').value;

      try {
        if (isEdit) {
          const dados = { nomeCompleto, cargo, perfil };
          if (senha) dados.novaSenha = senha;
          AF_DATA.editarUsuario(user.id, dados);
          TOAST.show('Usuário editado com sucesso!', 'success');
        } else {
          const email = document.getElementById('usr-email').value.trim();
          AF_DATA.criarUsuario({ nomeCompleto, email, cargo, perfil, senha });
          TOAST.show('Novo usuário cadastrado com sucesso!', 'success');
        }
        closeModal();
        this.render(document.getElementById('page-area'));
      } catch (err) {
        TOAST.show(err.message, 'error');
      }
    });
  },

  // Meu Perfil (qualquer usuário logado)
  openProfileModal() {
    const user = APP.currentUser;
    const perfilLabels = { comercial: 'Comercial', pcp: 'PCP', financeiro: 'Financeiro', gerencia: 'Gerência' };

    const content = `
      <div class="modal-header">
        <h2 class="modal-title">Meu Perfil</h2>
        <button class="modal-close" onclick="closeModal()">${icon('x')}</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px;">
          <div class="avatar avatar-xl" style="background:${user.avatarColor}">${user.iniciais}</div>
          <div>
            <h3 style="font-size:1.1rem;font-weight:700;">${user.nomeCompleto}</h3>
            <div style="font-size:0.82rem;color:var(--text-secondary)">${user.email}</div>
            <div class="perfil-badge perfil-${user.perfil}" style="margin-top:6px;">${perfilLabels[user.perfil]} · ${user.cargo}</div>
          </div>
        </div>
        <form id="profile-form" style="display:grid;gap:14px;">
          <div class="form-group">
            <label class="form-label">Nome Completo <span class="required">*</span></label>
            <input type="text" class="form-control" id="prof-nome" required value="${user.nomeCompleto}">
          </div>
          <div class="form-group">
            <label class="form-label">Cargo <span class="required">*</span></label>
            <input type="text" class="form-control" id="prof-cargo" required value="${user.cargo}">
          </div>
          <div class="form-group">
            <label class="form-label">Alterar Senha (deixe em branco se não quiser alterar)</label>
            <input type="password" class="form-control" id="prof-senha" placeholder="Digite uma nova senha se quiser alterar" minlength="6">
          </div>
          <div class="modal-actions" style="margin-top:20px;">
            <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Salvar Alterações</button>
          </div>
        </form>
      </div>
    `;

    openModal(content);

    document.getElementById('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nomeCompleto = document.getElementById('prof-nome').value.trim();
      const cargo = document.getElementById('prof-cargo').value.trim();
      const senha = document.getElementById('prof-senha').value;

      try {
        const dados = { nomeCompleto, cargo };
        if (senha) dados.novaSenha = senha;
        const updatedUser = AF_DATA.editarUsuario(user.id, dados);
        
        // Atualiza a sessão e o header
        APP.currentUser = updatedUser;
        APP.renderShell();
        
        TOAST.show('Perfil atualizado com sucesso!', 'success');
        closeModal();
        
        // Se estiver na view de usuários, re-renderiza
        if (APP.currentView === 'users') {
          USER_UI.render(document.getElementById('page-area'));
        } else if (APP.currentView === 'dashboard') {
          APP.navigate('dashboard');
        }
      } catch (err) {
        TOAST.show(err.message, 'error');
      }
    });
  }
};
