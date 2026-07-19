import 'dotenv/config';

const deviceId = process.env.TEST_DEVICE_ID;
const deviceSecret = process.env.TEST_DEVICE_SECRET;

if (!deviceId || !deviceSecret) {
  console.error('Defina TEST_DEVICE_ID e TEST_DEVICE_SECRET no seu .env antes do teste.');
  process.exit(1);
}

try {
  const resposta = await fetch(`http://localhost:${process.env.PORT || 3000}/api/sos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId, deviceSecret }),
  });
  const dados = await resposta.json();
  console.log('Status HTTP:', resposta.status);
  console.log('Resposta:', dados);
  console.log(resposta.ok ? 'Sucesso: requisição do ESP32 processada.' : 'Erro: o servidor rejeitou ou não concluiu o acionamento.');
} catch (erro) {
  console.error(`Erro de comunicação: ${erro.message}`);
  process.exitCode = 1;
}
