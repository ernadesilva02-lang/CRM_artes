/**
 * ArtFlow - Forpack | Analytics.js
 * Dashboard estratégico de KPIs, funil de produção, custos e gráficos de desempenho.
 */

const ANALYTICS_UI = {
  charts: {},

  render(container) {
    const jobs = AF_DATA.getJobs();
    const concluidos = jobs.filter(j => j.fase === 'liberado');
    const ativos = jobs.filter(j => j.fase !== 'liberado' && j.fase !== 'cancelado');
    const totalClicheriaVal = jobs.filter(j => j.custoAprovado).reduce((acc, j) => acc + (j.custoCalculado || 0), 0);

    // Calcular Taxa de Revisão de arte
    // Proporção de jobs que tiveram mais do que 1 versão (o que indica que houve pelo menos uma correção)
    const comRevisao = jobs.filter(j => j.versoes.length > 1).length;
    const taxaRevisao = jobs.length > 0 ? ((comRevisao / jobs.length) * 100).toFixed(0) : 0;

    container.innerHTML = `
      <div class="page-content" style="padding-bottom:20px;">
        <div class="page-header" style="margin-bottom:20px;">
          <div class="page-header-left">
            <h1 class="page-title">Analytics & Dashboard</h1>
            <p class="page-description">Visão gerencial de custos, gargalos e SLA de produção.</p>
          </div>
        </div>

        <!-- KPI Cards -->
        <div class="kpi-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 20px;">
          <div class="kpi-card primary">
            <div class="kpi-icon">${icon('briefcase')}</div>
            <div class="kpi-value">${ativos.length}</div>
            <div class="kpi-label">Jobs Ativos em Fila</div>
          </div>
          <div class="kpi-card success">
            <div class="kpi-icon">${icon('check-circle')}</div>
            <div class="kpi-value">${concluidos.length}</div>
            <div class="kpi-label">Entregas Concluídas</div>
          </div>
          <div class="kpi-card purple">
            <div class="kpi-icon">${icon('dollar')}</div>
            <div class="kpi-value">R$ ${totalClicheriaVal.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</div>
            <div class="kpi-label">Custo Total em Clichê</div>
          </div>
          <div class="kpi-card danger">
            <div class="kpi-icon">${icon('refresh')}</div>
            <div class="kpi-value">${taxaRevisao}%</div>
            <div class="kpi-label">Taxa de Revisão/Retrabalho</div>
          </div>
        </div>

        <!-- Gráficos Row 1 -->
        <div style="display:grid; grid-template-columns: 2fr 1fr; gap:20px; margin-bottom:20px;">
          <div class="card" style="min-height:320px;">
            <div class="card-header">
              <div class="card-title">Fluxo de Jobs por Fase</div>
            </div>
            <div style="height:260px; position:relative;">
              <canvas id="chart-funil-fases"></canvas>
            </div>
          </div>
          
          <div class="card" style="min-height:320px;">
            <div class="card-header">
              <div class="card-title">Semáforo de SLA</div>
            </div>
            <div style="height:260px; position:relative;">
              <canvas id="chart-sla-pie"></canvas>
            </div>
          </div>
        </div>

        <!-- Gráficos Row 2 -->
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:20px;">
          <div class="card" style="min-height:320px;">
            <div class="card-header">
              <div class="card-title">Custo Mensal de Gravações</div>
            </div>
            <div style="height:260px; position:relative;">
              <canvas id="chart-custo-mensal"></canvas>
            </div>
          </div>

          <div class="card" style="min-height:320px;">
            <div class="card-header">
              <div class="card-title">Top 5 Clientes por Demanda</div>
            </div>
            <div style="height:260px; position:relative;">
              <canvas id="chart-top-clientes"></canvas>
            </div>
          </div>
        </div>
      </div>
    `;

    // Delay curto para garantir que o Canvas está anexado no DOM antes do Chart.js carregar
    setTimeout(() => this.buildCharts(jobs), 50);
  },

  buildCharts(jobs) {
    if (typeof Chart === 'undefined') {
      console.warn("Chart.js CDN não foi importado.");
      return;
    }

    // Limpar charts antigos se existirem
    Object.keys(this.charts).forEach(key => {
      if (this.charts[key] && typeof this.charts[key].destroy === 'function') {
        this.charts[key].destroy();
      }
    });

    // ── CHART 1: Funil por Fases ───────────────────────────────────────────
    const fasesCount = { triagem: 0, clicheria: 0, aprovacao: 0, cotacao: 0, liberado: 0 };
    jobs.forEach(j => { if (fasesCount[j.fase] !== undefined) fasesCount[j.fase]++; });

    const ctxFunil = document.getElementById('chart-funil-fases');
    if (ctxFunil) {
      this.charts.funil = new Chart(ctxFunil, {
        type: 'bar',
        data: {
          labels: ['Triagem PCP', 'Em Clicheria', 'Aprovação Cliente', 'Cotação Custo', 'Pronto/Liberado'],
          datasets: [{
            label: 'Quantidade de Jobs',
            data: [fasesCount.triagem, fasesCount.clicheria, fasesCount.aprovacao, fasesCount.cotacao, fasesCount.liberado],
            backgroundColor: ['#4f8ef7', '#06b6d4', '#f5a623', '#8b5cf6', '#22d3a5'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { ticks: { color: '#6b7d96', stepSize: 1 }, grid: { color: '#1e2d45' } },
            x: { ticks: { color: '#6b7d96' }, grid: { display: false } }
          }
        }
      });
    }

    // ── CHART 2: Semáforo SLA ──────────────────────────────────────────────
    const slaCount = { ok: 0, atencao: 0, critico: 0, atrasado: 0 };
    jobs.forEach(j => {
      if (j.fase !== 'liberado' && j.fase !== 'cancelado') {
        const status = AF_DATA.slaStatus(AF_DATA.diasRestantes(j.dataEntregaPrometida));
        if (slaCount[status] !== undefined) slaCount[status]++;
      }
    });

    const ctxSla = document.getElementById('chart-sla-pie');
    if (ctxSla) {
      this.charts.sla = new Chart(ctxSla, {
        type: 'doughnut',
        data: {
          labels: ['No Prazo', 'Atenção', 'Crítico', 'Atrasado'],
          datasets: [{
            data: [slaCount.ok, slaCount.atencao, slaCount.critico, slaCount.atrasado],
            backgroundColor: ['#22d3a5', '#f5a623', '#ec4899', '#f04e37'],
            borderColor: '#0d1b2e',
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { color: '#6b7d96', boxWidth: 12 } }
          }
        }
      });
    }

    // ── CHART 3: Custo Mensal ──────────────────────────────────────────────
    // Mapeamento de meses do ano corrente
    const mesesVal = Array(6).fill(0); // Últimos 6 meses
    const mesesLabels = [];
    const agora = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
      mesesLabels.push(d.toLocaleDateString('pt-BR', { month: 'short' }));
    }

    jobs.forEach(j => {
      if (j.custoAprovado && j.custoAprovadoPor && j.custoAprovadoPor.timestamp) {
        const cDate = new Date(j.custoAprovadoPor.timestamp);
        const diffMes = (agora.getFullYear() - cDate.getFullYear()) * 12 + agora.getMonth() - cDate.getMonth();
        if (diffMes >= 0 && diffMes < 6) {
          mesesVal[5 - diffMes] += (j.custoCalculado || 0);
        }
      }
    });

    const ctxCusto = document.getElementById('chart-custo-mensal');
    if (ctxCusto) {
      this.charts.custo = new Chart(ctxCusto, {
        type: 'line',
        data: {
          labels: mesesLabels,
          datasets: [{
            label: 'Custo Total Aprovado (R$)',
            data: mesesVal,
            borderColor: '#8b5cf6',
            backgroundColor: 'rgba(139, 92, 246, 0.15)',
            borderWidth: 3,
            fill: true,
            tension: 0.3,
            pointBackgroundColor: '#8b5cf6'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { ticks: { color: '#6b7d96' }, grid: { color: '#1e2d45' } },
            x: { ticks: { color: '#6b7d96' }, grid: { display: false } }
          }
        }
      });
    }

    // ── CHART 4: Top Clientes ──────────────────────────────────────────────
    const clientesDemanda = {};
    jobs.forEach(j => {
      clientesDemanda[j.clienteNome] = (clientesDemanda[j.clienteNome] || 0) + 1;
    });

    const topClientes = Object.entries(clientesDemanda)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const labelsClientes = topClientes.map(item => item[0]);
    const dataClientes = topClientes.map(item => item[1]);

    const ctxClientes = document.getElementById('chart-top-clientes');
    if (ctxClientes) {
      this.charts.clientes = new Chart(ctxClientes, {
        type: 'bar',
        data: {
          labels: labelsClientes.length ? labelsClientes : ['Sem dados'],
          datasets: [{
            data: dataClientes.length ? dataClientes : [0],
            backgroundColor: '#06b6d4',
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: '#6b7d96', stepSize: 1 }, grid: { color: '#1e2d45' } },
            y: { ticks: { color: '#6b7d96' }, grid: { display: false } }
          }
        }
      });
    }
  }
};
