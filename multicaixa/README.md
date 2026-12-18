# CMD002 — homologação das abas e três caixas
18/12/2026 · candidato isolado de demonstração.
Base: 0a549f25d4e22b3c6dc91d22e67c742ca73e8231 (CMD001-B). A aplicação antiga e a demo anterior permanecem no repositório. Este novo ambiente não usa Firebase, dados, pagamentos, autenticação ou emissão fiscal reais.

## Como avaliar
Acesse a prévia HTTPS; inicia como gerente de teste. Dashboard ou Caixa → Abrir janela em cada terminal (01–03) abre o PDV do operador respectivo. Cada janela tem seu carrinho/turno e produtos compartilhados. O seletor de perfil serve apenas para simular as permissões; o gerente cancela diretamente, sem senha adicional ou motivo. Monitor do cliente abre uma janela vinculada ao caixa. Use mesmo navegador e mesmo perfil do navegador (não funciona como sincronização entre PCs). O estado fica em localStorage deste origin. O Web Locks serializa as transações; se indisponível, bloqueia gravações. Eventos storage notificam outras janelas. Não é banco de dados de produção. Para começar uma base limpa, use novo perfil do navegador; não há reset destrutivo na interface.

## Abas exercitáveis
- Dashboard: indicadores, 3 caixas, estoque baixo, últimas vendas.
- PDV/Venda: código, busca, peso manual, carrinhos próprios, cancelamento pelo gerente, desconto, seleção de cliente, suspender/retomar, Pix/débito/crédito/dinheiro/misto simulados, fiado opcional, total/troco, comprovante não fiscal e monitor.
- Produtos: cadastro, código único, preço/custo/promoção, unidade, estoque inicial, edição e inativação.
- Caixa: 3 operadores vinculados, abertura/fechamento, fundo, sangria/suprimento, diferença, histórico, estorno de venda em turno aberto, reimpressão.
- Recebimento: fornecedor, nota de referência, itens, custo, lote, validade, entrada atômica no estado simulado.
- Estoque: entrada/saída/perda/inventário, reservas e disponibilidade, fornecedores, histórico, registros de lote (não controla consumo FIFO/FEFO dos lotes).
- Clientes: cadastro, identificação por seleção, contas a receber e baixa em dinheiro simulada.
- Relatórios: filtro de data, faturamento, custos estimados, lucro bruto estimado, categoria, forma de pagamento, produtos vendidos, estoque valorizado, auditoria, CSV e impressão/PDF pelo navegador.
- Configurações: estabelecimento, cupom/balança de referência, opção fiado, parâmetros de fidelidade de referência, operadores nome/atividade, licença de teste.

## Testes executados
node test.cjs: 26/26, incluindo transações serializadas de 3 vendas concorrentes, reserva de estoque, permissão, liquidar e cancelar, estorno, pagamentos mistos, recebimento, caixa, clientes, estoque e auditoria.
node test-ui.cjs: 12/12 verificações de lógica/renderização em DOM simulado: nove abas, operador restrito, três terminais, monitor sem custos.
node --check domain.js e app.js: OK.
Não executado: navegador físico, três janelas reais, latência de sincronização, impressora/balança/câmera, login real, isolamento multiempresa, persistência remota. Dados fictícios e armazenamento local; perfis simulados não constituem controle de segurança real.

## Pendências
Homologar o fluxo em três janelas reais; depois implantar backend independente com autenticação, autorização pelo servidor, transações/idempotência duráveis e isolamento entre estabelecimentos e caixas. Requerer homologação de integração de NFC-e, TEF/Pix, balança, impressão, QR câmera, fidelidade automática, licenciamento e controle de saldo de lotes. Não alterar o Firebase legado. Central Interliga IA Windows não acessível nesta sessão; registrar este caminho/commit no projeto oficial quando disponível.
