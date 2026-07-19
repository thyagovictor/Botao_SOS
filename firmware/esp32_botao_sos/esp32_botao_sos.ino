#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// ======================================================
// CONFIGURAÇÕES — PREENCHA ANTES DE GRAVAR NO ESP32
// ======================================================

const char* WIFI_NOME = "NETCOM FIBRA_9BD4";
const char* WIFI_SENHA = "Gatode1@";

// Estes dois valores devem ser exatamente os mesmos usados em:
// npm.cmd run criar:dispositivo
//
// O DEVICE_ID identifica o botão.
// O DEVICE_SECRET é uma chave interna e não deve estar escrita no equipamento.
const char* DEVICE_ID = "0";
const char* DEVICE_SECRET = "123456789101";

// Use o IP do computador que executa o servidor.
// O computador e o ESP32 precisam estar na mesma rede Wi-Fi durante o teste local.
const char* URL_SERVIDOR = "http://192.168.255.110:3000/api/sos";

// ======================================================
// PINOS E TEMPOS
// ======================================================

const int PINO_BOTAO = 18;
const int PINO_BUZZER = 23;
const unsigned long TEMPO_LIMITE_WIFI = 20000;
const unsigned long INTERVALO_ANTIRREPETICAO = 2000;

bool botaoEstavaPressionado = false;
unsigned long ultimoAcionamento = 0;

// ======================================================
// CONEXÃO WI-FI
// ======================================================

bool conectarWiFi() {
  if (WiFi.status() == WL_CONNECTED) {
    return true;
  }

  Serial.println();
  Serial.print("Conectando à rede: ");
  Serial.println(WIFI_NOME);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NOME, WIFI_SENHA);

  unsigned long inicioTentativa = millis();

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");

    if (millis() - inicioTentativa >= TEMPO_LIMITE_WIFI) {
      Serial.println();
      Serial.println("Não foi possível conectar ao Wi-Fi.");
      return false;
    }
  }

  Serial.println();
  Serial.println("Wi-Fi conectado!");
  Serial.print("IP do ESP32: ");
  Serial.println(WiFi.localIP());
  return true;
}

// ======================================================
// BUZZER
// ======================================================

void tocarBuzzerConfirmacao() {
  digitalWrite(PINO_BUZZER, HIGH);
  delay(500);
  digitalWrite(PINO_BUZZER, LOW);
}

void tocarBuzzerErro() {
  for (int i = 0; i < 2; i++) {
    digitalWrite(PINO_BUZZER, HIGH);
    delay(120);
    digitalWrite(PINO_BUZZER, LOW);
    delay(120);
  }
}

// ======================================================
// REQUISIÇÃO AO SERVIDOR
// ======================================================

String escaparJson(const char* valor) {
  String texto = String(valor);
  texto.replace("\\", "\\\\");
  texto.replace("\"", "\\\"");
  texto.replace("\n", "\\n");
  texto.replace("\r", "\\r");
  return texto;
}

bool enviarEmergencia() {
  if (!conectarWiFi()) {
    Serial.println("Envio cancelado: sem conexão Wi-Fi.");
    tocarBuzzerErro();
    return false;
  }

  WiFiClient clienteHttp;
  WiFiClientSecure clienteHttps;
  HTTPClient http;

  Serial.println();
  Serial.println("Enviando SOS ao servidor...");
  Serial.print("URL: ");
  Serial.println(URL_SERVIDOR);
  Serial.print("Dispositivo: ");
  Serial.println(DEVICE_ID);

  bool usaHttps = String(URL_SERVIDOR).startsWith("https://");
  bool conexaoIniciada;

  if (usaHttps) {
    // Somente para a demonstração acadêmica. Em produção, configure o
    // certificado raiz e remova setInsecure().
    clienteHttps.setInsecure();
    conexaoIniciada = http.begin(clienteHttps, URL_SERVIDOR);
  } else {
    conexaoIniciada = http.begin(clienteHttp, URL_SERVIDOR);
  }

  if (!conexaoIniciada) {
    Serial.println("Não foi possível iniciar a conexão HTTP.");
    tocarBuzzerErro();
    return false;
  }

  http.setConnectTimeout(10000);
  http.setTimeout(15000);
  http.addHeader("Content-Type", "application/json");

  String corpoJson = "{";
  corpoJson += "\"deviceId\":\"";
  corpoJson += escaparJson(DEVICE_ID);
  corpoJson += "\",\"deviceSecret\":\"";
  corpoJson += escaparJson(DEVICE_SECRET);
  corpoJson += "\"}";

  // Não imprima corpoJson: ele contém a chave secreta do dispositivo.
  Serial.println("Credenciais preparadas. A chave secreta não será exibida.");

  int codigoHttp = http.POST(corpoJson);
  bool sucesso = false;

  if (codigoHttp > 0) {
    Serial.print("Código HTTP recebido: ");
    Serial.println(codigoHttp);

    String resposta = http.getString();
    Serial.print("Resposta do servidor: ");
    Serial.println(resposta);

    bool emailsEnviados = resposta.indexOf("\"sucesso\":true") >= 0;

    if (codigoHttp >= 200 && codigoHttp < 300 && emailsEnviados) {
      Serial.println("SOS registrado e e-mails enviados com sucesso.");
      tocarBuzzerConfirmacao();
      sucesso = true;
    } else if (codigoHttp >= 200 && codigoHttp < 300) {
      Serial.println("SOS registrado, mas os e-mails não foram todos enviados.");
      tocarBuzzerErro();
    } else if (codigoHttp == 401) {
      Serial.println("Device ID ou chave interna incorretos.");
      tocarBuzzerErro();
    } else if (codigoHttp == 403) {
      Serial.println("O dispositivo está inativo no servidor.");
      tocarBuzzerErro();
    } else {
      Serial.println("O servidor registrou ou rejeitou o pedido com erro.");
      tocarBuzzerErro();
    }
  } else {
    Serial.print("Falha de comunicação HTTP: ");
    Serial.println(http.errorToString(codigoHttp));
    tocarBuzzerErro();
  }

  http.end();
  return sucesso;
}

// ======================================================
// CONFIGURAÇÃO INICIAL
// ======================================================

void setup() {
  Serial.begin(115200);

  pinMode(PINO_BOTAO, INPUT_PULLUP);
  pinMode(PINO_BUZZER, OUTPUT);
  digitalWrite(PINO_BUZZER, LOW);

  delay(1000);
  Serial.println("Sistema iniciado.");
  Serial.println("Botão: GPIO 18 ligado ao GND");
  Serial.println("Buzzer: GPIO 23");

  conectarWiFi();
  Serial.println("Aguardando o botão...");
}

// ======================================================
// EXECUÇÃO PRINCIPAL
// ======================================================

void loop() {
  bool botaoPressionado = digitalRead(PINO_BOTAO) == LOW;
  bool intervaloCumprido = millis() - ultimoAcionamento >= INTERVALO_ANTIRREPETICAO;

  // Detecta a transição de solto para pressionado e evita acionamentos repetidos.
  if (botaoPressionado && !botaoEstavaPressionado && intervaloCumprido) {
    Serial.println();
    Serial.println("BOTÃO PRESSIONADO!");
    ultimoAcionamento = millis();
    enviarEmergencia();
  }

  botaoEstavaPressionado = botaoPressionado;
  delay(50); // Debounce simples.
}
