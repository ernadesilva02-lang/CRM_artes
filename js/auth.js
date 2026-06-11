/**
 * ArtFlow - Forpack | Auth.js
 * Lógica da tela de login, sessão e utilitários de autenticação.
 */

const AUTH = {
  init() {
    // Garantir que a seed run aconteceu
    if (typeof AF_DATA !== 'undefined') {
      AF_DATA.init();
    }

    // Verificar se já está logado
    const session = AF_DATA.getSession();
    if (session) {
      window.location.href = 'index.html';
      return;
    }

    this.bindEvents();
    this.setupDemoHints();
  },

  bindEvents() {
    const form = document.getElementById('login-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      this.clearError();
      this.setLoading(true);

      const email = document.getElementById('login-email').value.trim();
      const senha = document.getElementById('login-password').value;

      // Delay dramático/premium para simular rede e animações
      await new Promise(resolve => setTimeout(resolve, 800));

      try {
        const user = AF_DATA.login(email, senha);
        window.location.href = 'index.html';
      } catch (err) {
        this.showError(err.message || 'Erro de autenticação.');
        this.setLoading(false);
      }
    });

    // Toggle de exibir senha
    const togglePassBtn = document.getElementById('toggle-password-btn');
    const passInput = document.getElementById('login-password');
    if (togglePassBtn && passInput) {
      togglePassBtn.addEventListener('click', () => {
        const isPass = passInput.type === 'password';
        passInput.type = isPass ? 'text' : 'password';
        togglePassBtn.innerHTML = isPass ? icon('eye-off') : icon('eye');
      });
    }
  },

  setupDemoHints() {
    document.querySelectorAll('.auth-demo-user').forEach(btn => {
      btn.addEventListener('click', () => {
        const email = btn.dataset.email;
        const senha = btn.dataset.password || '123456';
        
        const emailInput = document.getElementById('login-email');
        const passInput = document.getElementById('login-password');
        
        if (emailInput && passInput) {
          emailInput.value = email;
          passInput.value = senha;
          
          // Feedback visual sutil
          emailInput.focus();
          setTimeout(() => passInput.focus(), 150);
        }
      });
    });
  },

  showError(msg) {
    const errEl = document.getElementById('auth-error-msg');
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.add('show');
    }
  },

  clearError() {
    const errEl = document.getElementById('auth-error-msg');
    if (errEl) {
      errEl.classList.remove('show');
      errEl.textContent = '';
    }
  },

  setLoading(isLoading) {
    const btn = document.getElementById('login-submit-btn');
    if (btn) {
      if (isLoading) {
        btn.classList.add('loading');
        btn.disabled = true;
      } else {
        btn.classList.remove('loading');
        btn.disabled = false;
      }
    }
  }
};

// SVG Icon Helper local se o global não estiver carregado na tela de login
function icon(name) {
  if (typeof window.icon === 'function') return window.icon(name);
  const icons = {
    eye: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    'eye-off': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  };
  return icons[name] || '';
}

window.addEventListener('DOMContentLoaded', () => AUTH.init());
