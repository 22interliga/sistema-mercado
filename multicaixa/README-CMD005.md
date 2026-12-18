# CMD005 — Estação dedicada de caixa
18/12/2026 — candidato isolado. Preserva CMD004, dados locais e main original.
- Atalho direto ?estacao=1/2/3; links antigos ?caixa=1/2/3 também exigem login. Operador vinculado ao terminal ou gerente autenticado. Senhas fictícias 100001/100002/100003 e gerente 900000; expostas na tela para demonstração. Não são autenticação de produção.
- Sessão em memória: recarregar exige login, botão Bloquear/sair, bloqueio em 5 min de inatividade, 5 erros geram espera local de 30 s. Carrinho e turno preservados no bloqueio. Login e saída registrados em auditoria, sem senha.
- Estação tem somente PDV / Caixa, operador abre/fecha seu turno, gerente cancela sem confirmação adicional após entrar com a própria senha. Gerente na estação não abre gestão; painel raiz preservado com perfis de teste.
- Tela cheia pelo botão (browser permite sair). Monitor vinculado ao terminal via botão e link próprio.
- Configurador Windows em windows/Configurar-PDV-Estacao.ps1, instruções windows/LEIA-ME.txt. Disponível em Configurações do painel; cria atalhos Startup somente após execução pelo usuário, modo app do Edge. Não é Assigned Access/quiosque restritivo. Não foi instalado ou executado no Windows; sem PowerShell no executor Linux. Login inicial Windows/ChatGPT pode ser necessário. Posicionamento do monitor secundário é manual.
- 73 verificações: 26 domínio, 13 administrativo, 16 interface lógica, 7 base e 11 estação. Navegador: senha incorreta, entrada Caixa 02, restrição menus e cancelamento, bloqueio/reentrada com gerente, cancelamento e painel de encerramento. Temporizador de 5 minutos não foi aguardado; abertura/fechamento testados no domínio.
- Sem backend/autenticação real, sem sincronização multi-PC, sem pagamentos ou emissão fiscal. Não use dados reais.
- Central Interliga IA no Windows: arquivar candidato e relatório quando acessível.
