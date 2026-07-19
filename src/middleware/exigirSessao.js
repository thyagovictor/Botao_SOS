export function exigirSessao(req, res, next) {
  if (!req.session?.dispositivoId) {
    return res.status(401).json({ erro: 'Sessão inválida', mensagem: 'Entre novamente com o código do botão.' });
  }
  return next();
}
