/**
 * ArtFlow - Forpack | Camada de Dados
 * Estruturas de dados, persistência localStorage, seed data e helpers.
 */

const AF_DATA = (() => {

  const KEYS = {
    USERS: 'af_users',
    JOBS: 'af_jobs',
    SESSION: 'af_session',
    NOTIFICATIONS: 'af_notifications',
    JOB_COUNTER: 'af_job_counter',
    APPROVAL_TOKENS: 'af_approval_tokens',
  };

  // ── Helpers de Storage ────────────────────────────────────────────────────
  function ls_get(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function ls_set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }
  function ss_get(key) {
    try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
  }
  function ss_set(key, val) {
    sessionStorage.setItem(key, JSON.stringify(val));
  }

  // ── Hash simples de senha (base64 + salt) ────────────────────────────────
  function hashSenha(senha) {
    return btoa('afp_' + senha + '_forpack2025');
  }
  function verificarSenha(senha, hash) {
    return hashSenha(senha) === hash;
  }

  // ── Gerar ID único ────────────────────────────────────────────────────────
  function genId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // ── Próximo número de job sequencial ─────────────────────────────────────
  function nextJobNumber() {
    const n = (ls_get(KEYS.JOB_COUNTER) || 0) + 1;
    ls_set(KEYS.JOB_COUNTER, n);
    return n;
  }

  // ── Gerar iniciais e cor de avatar ───────────────────────────────────────
  const AVATAR_CORES = ['#4f8ef7', '#22d3a5', '#f5a623', '#8b5cf6', '#f04e37', '#06b6d4', '#ec4899'];
  function gerarIniciais(nome) {
    const partes = nome.trim().split(' ');
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }
  function gerarAvatarColor(email) {
    let hash = 0;
    for (let c of email) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff;
    return AVATAR_CORES[Math.abs(hash) % AVATAR_CORES.length];
  }

  // ── Formatar data/hora em pt-BR ──────────────────────────────────────────
  function formatarDataHora(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function formatarData(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    return d.toLocaleDateString('pt-BR');
  }
  function diasRestantes(isoString) {
    if (!isoString) return null;
    const diff = new Date(isoString) - new Date();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
  function slaStatus(diasRestantes) {
    if (diasRestantes === null) return 'sem-prazo';
    if (diasRestantes < 0) return 'atrasado';
    if (diasRestantes <= 1) return 'critico';
    if (diasRestantes <= 2) return 'atencao';
    return 'ok';
  }

  // ── USUARIOS ─────────────────────────────────────────────────────────────
  function getUsers() { return ls_get(KEYS.USERS) || []; }
  function saveUsers(users) { ls_set(KEYS.USERS, users); }

  function getUserById(id) { return getUsers().find(u => u.id === id) || null; }
  function getUserByEmail(email) { return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null; }

  function criarUsuario({ nomeCompleto, email, cargo, perfil, senha }) {
    const users = getUsers();
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('E-mail já cadastrado.');
    }
    const user = {
      id: genId('usr'),
      nomeCompleto,
      email: email.toLowerCase(),
      cargo,
      perfil, // comercial | pcp | financeiro | gerencia
      ativo: true,
      iniciais: gerarIniciais(nomeCompleto),
      avatarColor: gerarAvatarColor(email),
      senhaHash: hashSenha(senha),
      criadoEm: new Date().toISOString(),
      ultimoAcesso: null,
    };
    users.push(user);
    saveUsers(users);
    return user;
  }

  function editarUsuario(id, dados) {
    const users = getUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('Usuário não encontrado.');
    const u = users[idx];
    if (dados.nomeCompleto) { u.nomeCompleto = dados.nomeCompleto; u.iniciais = gerarIniciais(dados.nomeCompleto); }
    if (dados.cargo !== undefined) u.cargo = dados.cargo;
    if (dados.perfil) u.perfil = dados.perfil;
    if (dados.ativo !== undefined) u.ativo = dados.ativo;
    if (dados.novaSenha) u.senhaHash = hashSenha(dados.novaSenha);
    saveUsers(users);
    return u;
  }

  function alternarAtivo(id) {
    const users = getUsers();
    const u = users.find(u => u.id === id);
    if (!u) throw new Error('Usuário não encontrado.');
    u.ativo = !u.ativo;
    saveUsers(users);
    return u;
  }

  // ── SESSÃO ────────────────────────────────────────────────────────────────
  function getSession() { return ss_get(KEYS.SESSION); }
  function setSession(user) {
    ss_set(KEYS.SESSION, user);
    // Atualizar último acesso
    const users = getUsers();
    const u = users.find(u => u.id === user.id);
    if (u) { u.ultimoAcesso = new Date().toISOString(); saveUsers(users); }
  }
  function clearSession() { sessionStorage.removeItem(KEYS.SESSION); }

  function login(email, senha) {
    const user = getUserByEmail(email);
    if (!user) throw new Error('E-mail não encontrado.');
    if (!user.ativo) throw new Error('Usuário inativo. Contate a Gerência.');
    if (!verificarSenha(senha, user.senhaHash)) throw new Error('Senha incorreta.');
    setSession(user);
    return user;
  }

  // ── JOBS ──────────────────────────────────────────────────────────────────
  function getJobs() { return ls_get(KEYS.JOBS) || []; }
  function saveJobs(jobs) { ls_set(KEYS.JOBS, jobs); }
  function getJobById(id) { return getJobs().find(j => j.id === id) || null; }

  // Fases válidas
  const FASES = ['triagem', 'clicheria', 'aprovacao', 'cotacao', 'liberado', 'cancelado'];
  const FASE_LABELS = {
    triagem: 'Triagem PCP',
    clicheria: 'Em Clicheria',
    aprovacao: 'Aprovação Cliente',
    cotacao: 'Cotação / Custo',
    liberado: 'Pronto / Liberado',
    cancelado: 'Cancelado',
  };
  const TIPOS_FILME = [
    'BOPP Mate', 'BOPP Brilho', 'PE Transparente', 'PE Branco',
    'PET Transparente', 'PET Metalizado', 'Laminado BOPP/PE',
    'Laminado PET/PE', 'Papel Couché', 'Papel Kraft', 'Outro'
  ];
  const SENTIDOS_DESBOBINAMENTO = [
    'Horário (D1)', 'Anti-horário (D2)', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'
  ];
  const TIPOS_COR = ['Pantone', 'CMYK', 'Branco Cobertura', 'Verniz', 'Metálica', 'Outro'];
  const MOTIVOS_FABRICA = [
    'Contrato / Bonificação', 'Erro Interno de Arte', 'Cortesia Comercial',
    'Reformulação de Produto', 'Teste de Novo Substrato', 'Outro'
  ];
  const PREFLIGHT_ITEMS = [
    { key: 'vetor', label: 'Arte recebida em vetor (AI/EPS/PDF nativo)?' },
    { key: 'fontes', label: 'Fontes convertidas em curvas?' },
    { key: 'pantone', label: 'Cores Pantone/spot especificadas?' },
    { key: 'sangria', label: 'Sangria e distância de corte conferidas?' },
    { key: 'sentido', label: 'Sentido de desbobinamento definido?' },
    { key: 'gramatura', label: 'Gramatura do filme confirmada com o cliente?' },
  ];

  function criarJob({ clienteNome, produto, tipoFilme, larguraMm, passoMm, vetorNome, dataEntrega }, usuarioAtual) {
    const jobs = getJobs();
    const numero = nextJobNumber();
    const job = {
      id: genId('job'),
      numero,
      fase: 'triagem',

      // Comercial
      clienteNome,
      produto,
      tipoFilme,
      larguraMm: parseFloat(larguraMm) || 0,
      passoMm: parseFloat(passoMm) || 0,
      vetorNome: vetorNome || '',
      dataEntregaPrometida: dataEntrega || null,

      // PCP Técnico
      qtdCores: 0,
      diametroCilindro: '',
      sentidoDesbobinamento: '',
      cores: [],
      preflightChecklist: {},
      viabilidadeAprovada: false,
      viabilidadeAprovadaPor: null,

      // Arte & Versões
      versoes: [],
      versaoAtualIdx: -1,
      linkAprovacaoToken: null,
      linkAprovacaoExpira: null,
      linkAprovacaoStatus: null, // null | 'pendente' | 'aprovado' | 'revisao'
      linkAprovacaoComentario: '',

      // Cotação / Custo
      orcamentoNome: '',
      responsavelCusto: null, // 'cliente' | 'fabrica'
      motivoFabrica: '',
      pedidoVendaNome: '',
      assinaturaGerenciaId: null,
      assinaturaGerenciaNome: null,
      custoCalculado: 0,
      valorCm2: 0,
      custoAprovado: false,
      custoAprovadoPor: null,

      // Ordem de Gravação
      ordemGravacaoEmitida: false,
      ordemGravacaoEmitidaPor: null,
      ordemGravacaoEmitidaEm: null,
      clichesRecebidos: false,
      clichesRecebidosPor: null,
      clichesRecebidosEm: null,

      // Repetição
      jobOrigemId: null,

      // Meta
      criadoPor: { id: usuarioAtual.id, nome: usuarioAtual.nomeCompleto, cargo: usuarioAtual.cargo, perfil: usuarioAtual.perfil },
      criadoEm: new Date().toISOString(),
      auditTrail: [],
      comentarios: [],
    };

    registrarAudit(job, 'job_criado', usuarioAtual, `Job #${String(numero).padStart(4, '0')} criado — ${clienteNome} / ${produto}`);
    jobs.push(job);
    saveJobs(jobs);
    return job;
  }

  function atualizarJob(id, dados) {
    const jobs = getJobs();
    const idx = jobs.findIndex(j => j.id === id);
    if (idx === -1) throw new Error('Job não encontrado.');
    Object.assign(jobs[idx], dados);
    saveJobs(jobs);
    return jobs[idx];
  }

  function avancarFase(id, novaFase, usuarioAtual) {
    const jobs = getJobs();
    const job = jobs.find(j => j.id === id);
    if (!job) throw new Error('Job não encontrado.');
    const faseAnterior = job.fase;
    job.fase = novaFase;
    registrarAudit(job, 'fase_alterada', usuarioAtual, `Fase alterada: ${FASE_LABELS[faseAnterior]} → ${FASE_LABELS[novaFase]}`);
    saveJobs(jobs);
    return job;
  }

  // ── AUDIT TRAIL ──────────────────────────────────────────────────────────
  function registrarAudit(job, evento, usuario, detalhes) {
    if (!job.auditTrail) job.auditTrail = [];
    job.auditTrail.push({
      id: genId('aud'),
      evento,
      usuarioId: usuario.id,
      usuarioNome: usuario.nomeCompleto,
      usuarioCargo: usuario.cargo,
      usuarioPerfil: usuario.perfil,
      timestamp: new Date().toISOString(),
      detalhes,
    });
  }

  function registrarAuditEPersistir(jobId, evento, usuario, detalhes) {
    const jobs = getJobs();
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;
    registrarAudit(job, evento, usuario, detalhes);
    saveJobs(jobs);
  }

  // ── VERSÕES DE ARTE ──────────────────────────────────────────────────────
  function adicionarVersao(jobId, { nomeArquivo, dadosBase64, tipo }, usuarioAtual) {
    const jobs = getJobs();
    const job = jobs.find(j => j.id === jobId);
    if (!job) throw new Error('Job não encontrado.');
    const numVersao = job.versoes.length + 1;
    const versao = {
      id: genId('ver'),
      numero: numVersao,
      label: `v${numVersao}`,
      nomeArquivo,
      dadosBase64,
      tipo, // 'vetor_original' | 'prova_clicheria'
      uploadPor: { id: usuarioAtual.id, nome: usuarioAtual.nomeCompleto, cargo: usuarioAtual.cargo },
      uploadEm: new Date().toISOString(),
      carimbos: [],
      aprovadaInternamente: false,
      aprovadaCliente: false,
      congelada: false,
    };
    job.versoes.push(versao);
    job.versaoAtualIdx = job.versoes.length - 1;
    // Reset aprovação de cliente ao subir nova versão
    job.linkAprovacaoStatus = null;
    job.linkAprovacaoToken = null;
    registrarAudit(job, 'versao_adicionada', usuarioAtual, `Arte ${versao.label} carregada — ${nomeArquivo}`);
    saveJobs(jobs);
    return versao;
  }

  function aprovarArteInternamente(jobId, versaoId, usuarioAtual) {
    const jobs = getJobs();
    const job = jobs.find(j => j.id === jobId);
    if (!job) throw new Error('Job não encontrado.');
    const versao = job.versoes.find(v => v.id === versaoId);
    if (!versao) throw new Error('Versão não encontrada.');
    versao.aprovadaInternamente = true;
    versao.congelada = true;
    versao.carimbos.push({
      tipo: 'aprovacao_interna',
      usuarioNome: usuarioAtual.nomeCompleto,
      usuarioCargo: usuarioAtual.cargo,
      usuarioPerfil: usuarioAtual.perfil,
      timestamp: new Date().toISOString(),
    });
    registrarAudit(job, 'arte_aprovada_internamente', usuarioAtual, `Arte ${versao.label} aprovada internamente por ${usuarioAtual.nomeCompleto}`);
    saveJobs(jobs);
    return versao;
  }

  // ── TOKENS DE APROVAÇÃO ──────────────────────────────────────────────────
  function gerarTokenAprovacao(jobId, versaoId, horasValidade, usuarioAtual) {
    const jobs = getJobs();
    const job = jobs.find(j => j.id === jobId);
    if (!job) throw new Error('Job não encontrado.');
    const token = genId('tok') + '_' + Math.random().toString(36).slice(2, 12);
    const expira = new Date(Date.now() + horasValidade * 60 * 60 * 1000).toISOString();
    job.linkAprovacaoToken = token;
    job.linkAprovacaoExpira = expira;
    job.linkAprovacaoStatus = 'pendente';
    job.linkAprovacaoVersaoId = versaoId;
    registrarAudit(job, 'link_aprovacao_gerado', usuarioAtual, `Link de aprovação gerado — válido por ${horasValidade}h`);
    saveJobs(jobs);
    return token;
  }

  function procesarAprovacaoCliente(token, acao, comentario) {
    const jobs = getJobs();
    const job = jobs.find(j => j.linkAprovacaoToken === token);
    if (!job) return { ok: false, erro: 'Token inválido.' };
    if (new Date(job.linkAprovacaoExpira) < new Date()) return { ok: false, erro: 'Link expirado.' };
    if (job.linkAprovacaoStatus === 'aprovado') return { ok: false, erro: 'Arte já foi aprovada anteriormente.' };

    const versao = job.versoes.find(v => v.id === job.linkAprovacaoVersaoId);
    const usuarioCliente = { id: 'cliente_externo', nomeCompleto: 'Cliente (Portal Externo)', cargo: 'Cliente', perfil: 'cliente' };

    if (acao === 'aprovado') {
      job.linkAprovacaoStatus = 'aprovado';
      if (versao) {
        versao.aprovadaCliente = true;
        versao.congelada = true;
        versao.carimbos.push({
          tipo: 'aprovacao_cliente',
          usuarioNome: 'Cliente (Portal Externo)',
          usuarioCargo: 'Cliente',
          usuarioPerfil: 'cliente',
          timestamp: new Date().toISOString(),
          comentario: comentario || '',
        });
      }
      registrarAudit(job, 'arte_aprovada_cliente', usuarioCliente, `Arte aprovada pelo cliente via portal externo`);
    } else {
      job.linkAprovacaoStatus = 'revisao';
      job.linkAprovacaoComentario = comentario || '';
      registrarAudit(job, 'revisao_solicitada_cliente', usuarioCliente, `Revisão solicitada pelo cliente: "${comentario}"`);
    }

    saveJobs(jobs);
    return { ok: true, job };
  }

  // ── COMENTÁRIOS ──────────────────────────────────────────────────────────
  function adicionarComentario(jobId, texto, usuarioAtual) {
    const jobs = getJobs();
    const job = jobs.find(j => j.id === jobId);
    if (!job) throw new Error('Job não encontrado.');
    const comentario = {
      id: genId('com'),
      texto,
      usuarioId: usuarioAtual.id,
      usuarioNome: usuarioAtual.nomeCompleto,
      usuarioCargo: usuarioAtual.cargo,
      usuarioPerfil: usuarioAtual.perfil,
      iniciais: gerarIniciais(usuarioAtual.nomeCompleto),
      avatarColor: gerarAvatarColor(usuarioAtual.email || usuarioAtual.nomeCompleto),
      timestamp: new Date().toISOString(),
    };
    job.comentarios.push(comentario);
    saveJobs(jobs);
    return comentario;
  }

  // ── NOTIFICAÇÕES ─────────────────────────────────────────────────────────
  function getNotifications() { return ls_get(KEYS.NOTIFICATIONS) || []; }
  function saveNotifications(n) { ls_set(KEYS.NOTIFICATIONS, n); }

  function criarNotificacao({ para, titulo, mensagem, tipo, jobId }) {
    const notifs = getNotifications();
    notifs.unshift({
      id: genId('notif'),
      para, // userId destinatário
      titulo,
      mensagem,
      tipo, // 'info' | 'sucesso' | 'alerta' | 'erro'
      jobId: jobId || null,
      lida: false,
      criadaEm: new Date().toISOString(),
    });
    saveNotifications(notifs.slice(0, 100)); // manter últimas 100
  }

  function marcarNotificacaoLida(id) {
    const notifs = getNotifications();
    const n = notifs.find(n => n.id === id);
    if (n) { n.lida = true; saveNotifications(notifs); }
  }

  function marcarTodasLidas(userId) {
    const notifs = getNotifications();
    notifs.filter(n => n.para === userId).forEach(n => n.lida = true);
    saveNotifications(notifs);
  }

  function getNotificacoesUsuario(userId) {
    return getNotifications().filter(n => n.para === userId);
  }

  // ── CALCULADORA DE CLICHÊ ────────────────────────────────────────────────
  function calcularCusto(larguraMm, passoMm, qtdCores, valorCm2) {
    const areaCm2 = (larguraMm / 10) * (passoMm / 10) * qtdCores;
    const custo = areaCm2 * (parseFloat(valorCm2) || 0);
    return { areaCm2: areaCm2.toFixed(2), custo: custo.toFixed(2) };
  }

  // ── DUPLICAR JOB (repetição de pedido) ──────────────────────────────────
  function duplicarJob(jobOrigId, usuarioAtual) {
    const orig = getJobById(jobOrigId);
    if (!orig) throw new Error('Job original não encontrado.');
    const jobs = getJobs();
    const numero = nextJobNumber();
    const novoJob = JSON.parse(JSON.stringify(orig)); // deep clone
    novoJob.id = genId('job');
    novoJob.numero = numero;
    novoJob.fase = 'triagem';
    novoJob.jobOrigemId = jobOrigId;
    novoJob.linkAprovacaoToken = null;
    novoJob.linkAprovacaoStatus = null;
    novoJob.ordemGravacaoEmitida = false;
    novoJob.clichesRecebidos = false;
    novoJob.custoAprovado = false;
    novoJob.custoAprovadoPor = null;
    novoJob.assinaturaGerenciaId = null;
    novoJob.versoes = [];
    novoJob.versaoAtualIdx = -1;
    novoJob.auditTrail = [];
    novoJob.comentarios = [];
    novoJob.criadoPor = { id: usuarioAtual.id, nome: usuarioAtual.nomeCompleto, cargo: usuarioAtual.cargo, perfil: usuarioAtual.perfil };
    novoJob.criadoEm = new Date().toISOString();
    registrarAudit(novoJob, 'job_criado', usuarioAtual, `Job #${String(numero).padStart(4, '0')} criado como repetição do Job #${String(orig.numero).padStart(4, '0')}`);
    jobs.push(novoJob);
    saveJobs(jobs);
    return novoJob;
  }

  // ── SEED DATA DEMO ───────────────────────────────────────────────────────
  function init() {
    // Seed usuário admin se não houver nenhum
    if (!getUsers().length) {
      const admin = {
        id: 'usr_admin',
        nomeCompleto: 'Roberto Martins',
        email: 'admin@forpack.com',
        cargo: 'Gerente Geral',
        perfil: 'gerencia',
        ativo: true,
        iniciais: 'RM',
        avatarColor: '#8b5cf6',
        senhaHash: hashSenha('123456'),
        criadoEm: new Date().toISOString(),
        ultimoAcesso: null,
      };
      const demoUsers = [
        admin,
        { id: 'usr_pcp', nomeCompleto: 'Carlos Melo', email: 'carlos@forpack.com', cargo: 'Analista de PCP', perfil: 'pcp', ativo: true, iniciais: 'CM', avatarColor: '#4f8ef7', senhaHash: hashSenha('123456'), criadoEm: new Date().toISOString(), ultimoAcesso: null },
        { id: 'usr_com', nomeCompleto: 'Maria Fernanda', email: 'maria@forpack.com', cargo: 'Consultora Comercial', perfil: 'comercial', ativo: true, iniciais: 'MF', avatarColor: '#22d3a5', senhaHash: hashSenha('123456'), criadoEm: new Date().toISOString(), ultimoAcesso: null },
        { id: 'usr_fin', nomeCompleto: 'Ana Lima', email: 'ana@forpack.com', cargo: 'Analista Financeiro', perfil: 'financeiro', ativo: true, iniciais: 'AL', avatarColor: '#f5a623', senhaHash: hashSenha('123456'), criadoEm: new Date().toISOString(), ultimoAcesso: null },
      ];
      saveUsers(demoUsers);
    }

    // Seed jobs demo se não houver nenhum
    if (!getJobs().length) {
      const pcp = getUserById('usr_pcp') || getUsers()[0];
      const com = getUserById('usr_com') || getUsers()[0];
      const fin = getUserById('usr_fin') || getUsers()[0];
      const ger = getUserById('usr_admin') || getUsers()[0];

      const seedJobs = [];
      const agora = new Date();

      function seedJob(overrides) {
        const base = {
          id: genId('job'), numero: nextJobNumber(), fase: 'triagem',
          clienteNome: '', produto: '', tipoFilme: 'BOPP Mate',
          larguraMm: 320, passoMm: 480, vetorNome: 'arte_original.ai',
          dataEntregaPrometida: null,
          qtdCores: 4, diametroCilindro: '160mm', sentidoDesbobinamento: 'Horário (D1)',
          cores: [
            { id: genId('cor'), codigo: 'Pantone 485 C', nome: 'Vermelho', tipo: 'Pantone', sequencia: 1, obs: '' },
            { id: genId('cor'), codigo: 'Pantone 116 C', nome: 'Amarelo', tipo: 'Pantone', sequencia: 2, obs: '' },
            { id: genId('cor'), codigo: 'CMYK 0/0/0/100', nome: 'Preto', tipo: 'CMYK', sequencia: 3, obs: '' },
            { id: genId('cor'), codigo: '', nome: 'Branco', tipo: 'Branco Cobertura', sequencia: 4, obs: '2 passadas' },
          ],
          preflightChecklist: { vetor: true, fontes: true, pantone: true, sangria: true, sentido: true, gramatura: false },
          viabilidadeAprovada: true,
          viabilidadeAprovadaPor: { nome: pcp.nomeCompleto, cargo: pcp.cargo },
          versoes: [], versaoAtualIdx: -1,
          linkAprovacaoToken: null, linkAprovacaoStatus: null, linkAprovacaoExpira: null,
          orcamentoNome: '', responsavelCusto: null, motivoFabrica: '', pedidoVendaNome: '',
          assinaturaGerenciaId: null, assinaturaGerenciaNome: null,
          custoCalculado: 0, valorCm2: 0, custoAprovado: false, custoAprovadoPor: null,
          ordemGravacaoEmitida: false, ordemGravacaoEmitidaPor: null, ordemGravacaoEmitidaEm: null,
          clichesRecebidos: false, clichesRecebidosPor: null, clichesRecebidosEm: null,
          jobOrigemId: null,
          criadoPor: { id: com.id, nome: com.nomeCompleto, cargo: com.cargo, perfil: com.perfil },
          criadoEm: new Date(agora - Math.random() * 10 * 86400000).toISOString(),
          auditTrail: [], comentarios: [],
        };
        return Object.assign(base, overrides);
      }

      const d1 = new Date(agora); d1.setDate(d1.getDate() + 5);
      const d2 = new Date(agora); d2.setDate(d2.getDate() - 1); // atrasado!
      const d3 = new Date(agora); d3.setDate(d3.getDate() + 1); // crítico
      const d4 = new Date(agora); d4.setDate(d4.getDate() + 7);
      const d5 = new Date(agora); d5.setDate(d5.getDate() + 3);

      seedJobs.push(seedJob({ clienteNome: 'Marca Premium', produto: 'Café Especial 250g', tipoFilme: 'BOPP Mate', fase: 'triagem', dataEntregaPrometida: d1.toISOString() }));
      seedJobs.push(seedJob({ clienteNome: 'Alimentos Silva', produto: 'Arroz Orgânico 1kg', tipoFilme: 'PE Branco', fase: 'clicheria', dataEntregaPrometida: d2.toISOString() }));
      seedJobs.push(seedJob({ clienteNome: 'NaturaBio', produto: 'Mel Silvestre 500g', tipoFilme: 'BOPP Brilho', fase: 'aprovacao', dataEntregaPrometida: d3.toISOString(), linkAprovacaoStatus: 'pendente' }));
      seedJobs.push(seedJob({ clienteNome: 'FrutiSuco LTDA', produto: 'Suco de Laranja 1L', tipoFilme: 'PET Transparente', fase: 'cotacao', dataEntregaPrometida: d4.toISOString(), custoAprovado: false }));
      seedJobs.push(seedJob({ clienteNome: 'CosmétiCa', produto: 'Shampoo Hidratante', tipoFilme: 'Laminado BOPP/PE', fase: 'liberado', dataEntregaPrometida: d5.toISOString(), ordemGravacaoEmitida: true, clichesRecebidos: true }));
      seedJobs.push(seedJob({ clienteNome: 'Marca Premium', produto: 'Açúcar Demerara 1kg', tipoFilme: 'PE Branco', fase: 'triagem', dataEntregaPrometida: d4.toISOString() }));

      saveJobs(seedJobs);
    }
  }

  // ── API pública ───────────────────────────────────────────────────────────
  return {
    // Constantes
    FASES, FASE_LABELS, TIPOS_FILME, SENTIDOS_DESBOBINAMENTO, TIPOS_COR, MOTIVOS_FABRICA, PREFLIGHT_ITEMS,

    // Helpers
    genId, formatarDataHora, formatarData, diasRestantes, slaStatus, gerarIniciais, gerarAvatarColor,

    // Usuários
    getUsers, saveUsers, getUserById, getUserByEmail, criarUsuario, editarUsuario, alternarAtivo,

    // Sessão / Auth
    getSession, setSession, clearSession, login, hashSenha, verificarSenha,

    // Jobs
    getJobs, saveJobs, getJobById, criarJob, atualizarJob, avancarFase, duplicarJob,

    // Audit
    registrarAudit, registrarAuditEPersistir,

    // Versões de Arte
    adicionarVersao, aprovarArteInternamente,

    // Tokens / Aprovação cliente
    gerarTokenAprovacao, procesarAprovacaoCliente,

    // Comentários
    adicionarComentario,

    // Notificações
    criarNotificacao, marcarNotificacaoLida, marcarTodasLidas, getNotificacoesUsuario, getNotifications, saveNotifications,

    // Calculadora
    calcularCusto,

    // Init
    init,
  };
})();
