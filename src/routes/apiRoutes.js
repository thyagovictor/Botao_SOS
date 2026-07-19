import { Router } from 'express';
import { acessar, sair } from '../controllers/acessoController.js';
import * as painel from '../controllers/painelController.js';
import { receberSos } from '../controllers/sosController.js';
import { exigirSessao } from '../middleware/exigirSessao.js';

const router = Router();
router.post('/acesso', acessar);
router.post('/logout', sair);
router.post('/sos', receberSos);

router.use('/painel', exigirSessao);
router.get('/painel/dispositivo', painel.obterDispositivo);
router.get('/painel/configuracoes', painel.obterConfiguracoes);
router.put('/painel/configuracoes', painel.atualizarConfiguracoes);
router.get('/painel/contatos', painel.obterContatos);
router.post('/painel/contatos', painel.adicionarContato);
router.put('/painel/contatos/:id', painel.editarContato);
router.delete('/painel/contatos/:id', painel.excluirContato);
router.get('/painel/emergencias', painel.obterEmergencias);
router.post('/painel/simular-sos', painel.simularSos);
router.post('/painel/testar-email', painel.testarEmail);

export default router;
