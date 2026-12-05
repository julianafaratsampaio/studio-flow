lucide.createIcons();

document.getElementById("currentDate").textContent = new Date().toLocaleDateString("pt-BR", {
  weekday: "long", day: "2-digit", month: "long", year: "numeric"
});
document.getElementById("dataAtend").valueAsDate = new Date();

const STORAGE_KEY = "studioflow_pro_dados";
let atendimentos = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let idEmEdicao = null;
let ultimoExcluido = null;
let toastTimer = null;

const form = document.getElementById("studioForm");
const formPanel = document.getElementById("sec-agenda");
const formTitulo = document.getElementById("formTitulo");
const formSubtitulo = document.getElementById("formSubtitulo");
const btnSalvar = document.getElementById("btnSalvar");
const btnCancelarEdicao = document.getElementById("btnCancelarEdicao");
const tabelaCorpo = document.getElementById("tabelaCorpo");
const buscaInput = document.getElementById("buscaInput");
const filtroStatus = document.getElementById("filtroStatus");

const formatarMoeda = (val) =>
  Number(val || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function salvarStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(atendimentos));
  renderizar();
}

function mostrarToast(msg, permitirDesfazer = false) {
  const toast = document.getElementById("toast");
  const toastMsg = document.getElementById("toastMsg");
  const undoBtn = document.getElementById("toastUndoBtn");

  toastMsg.textContent = msg;
  undoBtn.style.display = permitirDesfazer ? "inline-block" : "none";
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), permitirDesfazer ? 6000 : 3000);
}

document.getElementById("toastUndoBtn").addEventListener("click", () => {
  if (!ultimoExcluido) return;
  atendimentos.unshift(ultimoExcluido);
  ultimoExcluido = null;
  document.getElementById("toast").classList.remove("show");
  salvarStorage();
  mostrarToast("Atendimento restaurado!");
});

function gerarLinkWhatsApp(item) {
  const numeroLimpo = item.whatsapp.replace(/\D/g, "");
  const dataBr = item.dataAtend.split("-").reverse().join("/");
  const mensagem = `Olá ${item.cliente}! Tudo bem? Passando para confirmar seu horário de *${item.procedimento}* no dia *${dataBr}* às *${item.horaAtend}*. Podemos confirmar? ✨`;
  return `https://wa.me/55${numeroLimpo}?text=${encodeURIComponent(mensagem)}`;
}

function renderizar() {
  const termo = buscaInput.value.toLowerCase();
  const statusSel = filtroStatus.value;

  const filtrados = atendimentos.filter(item => {
    const bateTexto =
      item.cliente.toLowerCase().includes(termo) ||
      item.procedimento.toLowerCase().includes(termo) ||
      (item.anamnese && item.anamnese.toLowerCase().includes(termo));
    const bateStatus = statusSel === "todos" || item.status === statusSel;
    return bateTexto && bateStatus;
  });

  const concluidos = atendimentos.filter(i => i.status === "concluido");
  const agendados = atendimentos.filter(i => i.status === "agendado");

  const faturado = concluidos.reduce((acc, cur) => acc + Number(cur.valor), 0);
  const previsto = agendados.reduce((acc, cur) => acc + Number(cur.valor), 0);
  const ticket = atendimentos.length > 0
    ? atendimentos.reduce((acc, cur) => acc + Number(cur.valor), 0) / atendimentos.length
    : 0;
  const clientesUnicos = new Set(atendimentos.map(i => i.cliente.toLowerCase().trim())).size;

  document.getElementById("kpiFaturado").textContent = formatarMoeda(faturado);
  document.getElementById("kpiConcluidos").textContent = `${concluidos.length} atendimentos concluídos`;
  document.getElementById("kpiPrevisto").textContent = formatarMoeda(previsto);
  document.getElementById("kpiAgendados").textContent = `${agendados.length} horários confirmados`;
  document.getElementById("kpiTicket").textContent = formatarMoeda(ticket);
  document.getElementById("kpiClientes").textContent = clientesUnicos;

  if (filtrados.length === 0) {
    tabelaCorpo.innerHTML = `<tr><td colspan="6" class="empty-state">Nenhum atendimento encontrado. Clique em <strong>Carregar Dados Demo</strong> na barra lateral para testar!</td></tr>`;
    return;
  }

  const labelsStatus = {
    agendado: { texto: "Agendado", classe: "status-agendado" },
    concluido: { texto: "Concluído", classe: "status-concluido" },
    pendente: { texto: "Aguardando Retorno", classe: "status-pendente" }
  };

  tabelaCorpo.innerHTML = filtrados.map(item => {
    const st = labelsStatus[item.status] || labelsStatus.agendado;
    return `
      <tr>
        <td>
          <strong>${item.dataAtend.split("-").reverse().join("/")}</strong>
          <div class="sub-detail">às ${item.horaAtend}</div>
        </td>
        <td>
          <strong>${item.cliente}</strong>
          ${item.anamnese ? `<div class="sub-detail">📋 ${item.anamnese}</div>` : ""}
        </td>
        <td>
          <div>${item.procedimento}</div>
          ${item.sessao ? `<div class="sub-detail">${item.sessao}</div>` : ""}
        </td>
        <td>
          <span class="status-badge ${st.classe}" onclick="alternarStatus('${item.id}')" title="Clique para alternar status">
            ${st.texto}
          </span>
        </td>
        <td><strong>${formatarMoeda(item.valor)}</strong></td>
        <td>
          <div class="action-group">
            <a href="${gerarLinkWhatsApp(item)}" target="_blank" class="btn-act btn-whats" title="Confirmar no WhatsApp">
              WhatsApp
            </a>
            <button class="btn-act btn-edit" onclick="prepararEdicao('${item.id}')">Editar</button>
            <button class="btn-act btn-dup" onclick="duplicarAtendimento('${item.id}')">Retorno</button>
            <button class="btn-act btn-delete" onclick="excluirAtendimento('${item.id}')">Excluir</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

// Alterna status com 1 clique na badge
window.alternarStatus = (id) => {
  const ordem = ["agendado", "concluido", "pendente"];
  const item = atendimentos.find(a => a.id === id);
  if (!item) return;
  const proximo = ordem[(ordem.indexOf(item.status) + 1) % ordem.length];
  item.status = proximo;
  salvarStorage();
  mostrarToast("Status atualizado!");
};

window.prepararEdicao = (id) => {
  const item = atendimentos.find(a => a.id === id);
  if (!item) return;

  idEmEdicao = id;
  document.getElementById("cliente").value = item.cliente;
  document.getElementById("whatsapp").value = item.whatsapp;
  document.getElementById("status").value = item.status;
  document.getElementById("procedimento").value = item.procedimento;
  document.getElementById("valor").value = item.valor;
  document.getElementById("sessao").value = item.sessao || "";
  document.getElementById("dataAtend").value = item.dataAtend;
  document.getElementById("horaAtend").value = item.horaAtend;
  document.getElementById("anamnese").value = item.anamnese || "";

  formPanel.classList.add("editando");
  formTitulo.textContent = "Editando Atendimento";
  formSubtitulo.textContent = "Atualize os dados da cliente ou horário";
  btnSalvar.innerHTML = `<i data-lucide="check-circle"></i> Atualizar Atendimento`;
  btnCancelarEdicao.style.display = "flex";
  lucide.createIcons();
  formPanel.scrollIntoView({ behavior: "smooth" });
};

window.duplicarAtendimento = (id) => {
  const item = atendimentos.find(a => a.id === id);
  if (!item) return;
  const copia = { ...item, id: String(Date.now()), status: "agendado" };
  atendimentos.unshift(copia);
  salvarStorage();
  mostrarToast("Nova sessão de retorno agendada!");
};

window.excluirAtendimento = (id) => {
  const index = atendimentos.findIndex(a => a.id === id);
  if (index === -1) return;
  ultimoExcluido = atendimentos[index];
  if (idEmEdicao === id) cancelarEdicao();
  atendimentos.splice(index, 1);
  salvarStorage();
  mostrarToast("Atendimento removido.", true);
};

function cancelarEdicao() {
  idEmEdicao = null;
  form.reset();
  document.getElementById("dataAtend").valueAsDate = new Date();
  document.getElementById("horaAtend").value = "14:00";
  formPanel.classList.remove("editando");
  formTitulo.textContent = "Novo Atendimento";
  formSubtitulo.textContent = "Agende sessões e registre notas da ficha técnica";
  btnSalvar.innerHTML = `<i data-lucide="calendar-check"></i> Salvar na Agenda`;
  btnCancelarEdicao.style.display = "none";
  lucide.createIcons();
}

window.limparFormulario = () => {
  cancelarEdicao();
  mostrarToast("Campos limpos!");
};

btnCancelarEdicao.addEventListener("click", cancelarEdicao);

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const dados = {
    cliente: document.getElementById("cliente").value.trim(),
    whatsapp: document.getElementById("whatsapp").value.trim(),
    status: document.getElementById("status").value,
    procedimento: document.getElementById("procedimento").value.trim(),
    valor: parseFloat(document.getElementById("valor").value),
    sessao: document.getElementById("sessao").value.trim(),
    dataAtend: document.getElementById("dataAtend").value,
    horaAtend: document.getElementById("horaAtend").value,
    anamnese: document.getElementById("anamnese").value.trim()
  };

  if (idEmEdicao) {
    const idx = atendimentos.findIndex(a => a.id === idEmEdicao);
    if (idx !== -1) atendimentos[idx] = { ...atendimentos[idx], ...dados };
    cancelarEdicao();
    salvarStorage();
    mostrarToast("Atendimento atualizado!");
  } else {
    dados.id = String(Date.now());
    atendimentos.unshift(dados);
    form.reset();
    document.getElementById("dataAtend").valueAsDate = new Date();
    document.getElementById("horaAtend").value = "14:00";
    salvarStorage();
    mostrarToast("Novo horário agendado!");
  }
});

// Dados fictícios prontos para demonstração comercial
window.carregarExemplos = () => {
  const hoje = new Date().toISOString().slice(0, 10);
  atendimentos = [
    {
      id: "101",
      cliente: "Camila Mendes",
      whatsapp: "12991112233",
      status: "concluido",
      procedimento: "Limpeza de Pele Profunda",
      valor: 180,
      sessao: "Sessão Única",
      dataAtend: hoje,
      horaAtend: "09:30",
      anamnese: "Pele mista, extração suave na zona T"
    },
    {
      id: "102",
      cliente: "Fernanda Costa",
      whatsapp: "12992223344",
      status: "agendado",
      procedimento: "Drenagem Linfática Corporal",
      valor: 140,
      sessao: "Sessão 3/10",
      dataAtend: hoje,
      horaAtend: "14:30",
      anamnese: "Retenção hídrica em membros inferiores"
    },
    {
      id: "103",
      cliente: "Patrícia Santos",
      whatsapp: "12993334455",
      status: "pendente",
      procedimento: "Peeling Químico Renovador",
      valor: 260,
      sessao: "Sessão 1/3",
      dataAtend: hoje,
      horaAtend: "16:00",
      anamnese: "Alergia a ácido salicílico — usar mandélico"
    }
  ];
  salvarStorage();
  mostrarToast("Dados de demonstração carregados!");
};

window.exportarCSV = () => {
  if (atendimentos.length === 0) {
    mostrarToast("Agenda vazia para exportar.");
    return;
  }
  const cabecalho = ["Data", "Hora", "Cliente", "WhatsApp", "Procedimento", "Sessao", "Status", "Valor (R$)", "Anamnese"];
  const linhas = atendimentos.map(i => [
    i.dataAtend, i.horaAtend, `"${i.cliente}"`, i.whatsapp, `"${i.procedimento}"`,
    `"${i.sessao || ""}"`, i.status, String(i.valor).replace(".", ","), `"${i.anamnese || ""}"`
  ].join(";"));

  const csv = "\uFEFF" + [cabecalho.join(";"), ...linhas].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `agenda-studioflow-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  mostrarToast("Planilha CSV exportada!");
};

buscaInput.addEventListener("input", renderizar);
filtroStatus.addEventListener("change", renderizar);

// Carrega exemplos automaticamente na primeira abertura se estiver vazio
if (atendimentos.length === 0) {
  carregarExemplos();
} else {
  renderizar();
}