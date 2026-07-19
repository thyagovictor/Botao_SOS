const $ = (seletor) => document.querySelector(seletor);
const mensagemGlobal = $('#mensagem-global');

async function api(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  if (resposta.status === 401) {
    window.location.assign('/');
    throw new Error('Sessão encerrada.');
  }
  const dados = resposta.status === 204 ? null : await resposta.json();
  if (!resposta.ok) throw new Error(dados?.erro || dados?.mensagem || 'Erro na solicitação.');
  return dados;
}

function avisar(texto, tipo = 'sucesso') {
  mensagemGlobal.textContent = texto;
  mensagemGlobal.className = `mensagem ${tipo}`;
}

function formatarData(data) {
  return data ? new Date(data).toLocaleString('pt-BR') : 'Ainda não ocorreu';
}

async function carregarDispositivo() {
  const dados = await api('/api/painel/dispositivo');
  $('#nome-dispositivo').textContent = dados.nome;
  $('#resumo-dispositivo').textContent = `${dados.deviceId} • ${dados.ativo ? 'Ativo' : 'Inativo'} • Última atualização: ${formatarData(dados.atualizadoEm)} • Último acionamento: ${formatarData(dados.ultimoAcionamento)}`;
}

async function carregarConfiguracao() {
  const dados = await api('/api/painel/configuracoes');
  $('#mensagem').value = dados?.mensagem || '';
  $('#endereco').value = dados?.endereco || '';
  $('#latitude').value = dados?.latitude ?? '';
  $('#longitude').value = dados?.longitude ?? '';
  $('#contador').textContent = $('#mensagem').value.length;
}

async function carregarContatos() {
  const contatos = await api('/api/painel/contatos');
  const lista = $('#lista-contatos');
  lista.replaceChildren();
  if (!contatos.length) {
    lista.innerHTML = '<p class="aviso">Nenhum contato cadastrado.</p>';
    return;
  }
  contatos.forEach((contato) => {
    const item = document.createElement('div');
    item.className = 'item-contato';
    const email = document.createElement('span');
    email.textContent = contato.email;
    const acoes = document.createElement('div');
    const editar = document.createElement('button');
    editar.className = 'secundario pequeno';
    editar.textContent = 'Editar';
    editar.addEventListener('click', async () => {
      const novo = window.prompt('Novo e-mail:', contato.email);
      if (!novo || novo === contato.email) return;
      try {
        await api(`/api/painel/contatos/${contato.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: novo }) });
        avisar('Contato atualizado.');
        await carregarContatos();
      } catch (erro) { avisar(erro.message, 'erro'); }
    });
    const remover = document.createElement('button');
    remover.className = 'perigo pequeno';
    remover.textContent = 'Remover';
    remover.addEventListener('click', async () => {
      if (!window.confirm('Remover este contato?')) return;
      try {
        await api(`/api/painel/contatos/${contato.id}`, { method: 'DELETE' });
        avisar('Contato removido.');
        await carregarContatos();
      } catch (erro) { avisar(erro.message, 'erro'); }
    });
    acoes.append(editar, remover);
    item.append(email, acoes);
    lista.appendChild(item);
  });
}

async function carregarHistorico() {
  const emergencias = await api('/api/painel/emergencias');
  const corpo = $('#historico');
  corpo.replaceChildren();
  if (!emergencias.length) {
    corpo.innerHTML = '<tr><td colspan="5">Nenhum acionamento registrado.</td></tr>';
    return;
  }
  emergencias.forEach((item) => {
    const linha = document.createElement('tr');
    const local = item.endereco_enviado || 'Não informado';
    [formatarData(item.acionado_em), `${item.mensagem_enviada || '—'} / ${local}`, item.quantidade_destinatarios, item.status, item.erro || '—'].forEach((valor) => {
      const celula = document.createElement('td');
      celula.textContent = valor;
      linha.appendChild(celula);
    });
    corpo.appendChild(linha);
  });
}

$('#mensagem').addEventListener('input', () => { $('#contador').textContent = $('#mensagem').value.length; });

$('#form-contato').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  try {
    await api('/api/painel/contatos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('#novo-email').value }) });
    $('#novo-email').value = '';
    avisar('Contato adicionado.');
    await carregarContatos();
  } catch (erro) { avisar(erro.message, 'erro'); }
});

$('#form-configuracao').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  try {
    await api('/api/painel/configuracoes', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensagem: $('#mensagem').value, endereco: $('#endereco').value, latitude: $('#latitude').value, longitude: $('#longitude').value }) });
    avisar('Configurações salvas.');
    await carregarDispositivo();
  } catch (erro) { avisar(erro.message, 'erro'); }
});

$('#testar-email').addEventListener('click', async () => {
  try {
    avisar('Enviando e-mails de teste...', 'processando');
    const dados = await api('/api/painel/testar-email', { method: 'POST' });
    avisar(`${dados.mensagem} Enviados: ${dados.enviados}.`);
  } catch (erro) { avisar(erro.message, 'erro'); }
});

$('#simular-sos').addEventListener('click', async () => {
  const resultado = $('#resultado-sos');
  resultado.className = 'mensagem processando';
  resultado.textContent = 'Acionamento iniciado • alerta sendo enviado ao servidor • preparando e-mails...';
  try {
    const dados = await api('/api/painel/simular-sos', { method: 'POST' });
    resultado.className = `mensagem ${dados.emergencia.status === 'emails_enviados' ? 'sucesso' : 'erro'}`;
    resultado.textContent = `Alerta recebido • status: ${dados.emergencia.status} • destinatários: ${dados.emergencia.quantidade_destinatarios}${dados.emergencia.erro ? ` • erro: ${dados.emergencia.erro}` : ''}`;
    await Promise.all([carregarHistorico(), carregarDispositivo()]);
  } catch (erro) {
    resultado.className = 'mensagem erro';
    resultado.textContent = erro.message;
  }
});

$('#atualizar-historico').addEventListener('click', carregarHistorico);
$('#sair').addEventListener('click', async () => { await api('/api/logout', { method: 'POST' }); window.location.assign('/'); });

try {
  await Promise.all([carregarDispositivo(), carregarConfiguracao(), carregarContatos(), carregarHistorico()]);
} catch (erro) {
  avisar(erro.message, 'erro');
}
