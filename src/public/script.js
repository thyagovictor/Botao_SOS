const indicador = document.querySelector('#indicador-servidor');
const textoServidor = document.querySelector('#texto-servidor');
const formulario = document.querySelector('#form-acesso');
const mensagem = document.querySelector('#mensagem');

try {
  const resposta = await fetch('/api/status');
  const dados = await resposta.json();
  indicador.className = `indicador ${resposta.ok ? 'online' : 'offline'}`;
  textoServidor.textContent = dados.mensagem || 'Servidor indisponível';
} catch {
  indicador.className = 'indicador offline';
  textoServidor.textContent = 'Servidor indisponível';
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const botao = formulario.querySelector('button');
  botao.disabled = true;
  mensagem.className = 'mensagem processando';
  mensagem.textContent = 'Verificando código...';
  try {
    const resposta = await fetch('/api/acesso', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo: formulario.codigo.value }),
    });
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível acessar.');
    window.location.assign(dados.redirecionarPara);
  } catch (erro) {
    mensagem.className = 'mensagem erro';
    mensagem.textContent = erro.message;
    botao.disabled = false;
  }
});
