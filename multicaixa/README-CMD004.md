# CMD004 — administração do mercado
18/12/2026. Candidato isolado, baseado no CMD003. Repositório original e Firebase legado preservados.

13 abas, mantendo os três caixas locais de teste, monitor do cliente e cancelamento direto pelo gerente.
- Estoque: entrada, saída, perda, inventário, reservas, lotes com saldo, bloqueio de lotes vencidos e consumo por validade (FEFO) nos lotes identificados.
- Recebimento: lançamento manual e importação XML de NF-e no navegador, mapeamento por código/barcode, conferência, chave única, custo, entrada no estoque, conta a pagar opcional. Sem validação fiscal/SEFAZ. Notas com vários lotes por item requerem lançamento manual; conversão de embalagem precisa conferência.
- Financeiro: contas a pagar/receber, vencimentos, categoria, fornecedor/cliente, baixas parciais/totais, histórico e resumo bruto/líquido e custo. Não concilia banco/cartão, não aciona pagamentos; contas financeiras separadas dos caixas físicos.
- Validade e descarte: lote, saldo, alertas 7 dias, descarte por motivo e valor de custo.
- Devoluções: cliente parcial por venda/item, proporcional ao desconto, revenda ou descarte; prevenção de excesso e estorno duplo; devolução ao fornecedor com crédito a receber opcional. Reembolso é somente registro; venda a prazo exige tratamento específico. Retorno vendável não preserva lote original automaticamente.
- Preços: custo de aquisição (último custo registrado), balcão, margem bruta, cálculo de preço desejado, promoção por vigência e aplicação no PDV; descontos de compra pelo gerente. Não inclui impostos/encargos ou custo médio contábil.
- Estado local CMD003 migrado em memória sem apagar vendas; lotes históricos marcados sem saldo estimado para não inventar estoque. Usuários podem restaurar base fictícia em Configurações se quiserem os novos exemplos (ação explicitamente confirmada, substitui dados de demonstração atuais).
- Testes: 26 domínio anterior, 13 operações administrativas, 16 lógica/rederização, 7 base apresentação = 62. Navegador: novas abas abertas; XML teste 72,20 importado, conta a pagar gerada, baixa parcial 20,00, saldo 52,20 confirmado.

Prévia privada: https://interliga-pdv-mercado-cmd001.pointybike16.chatgpt.site
Pendente produção: backend multi-PC, autenticação/autorizações reais, isolamento, backup, integração fiscal, TEF, Pix real, dispositivos, homologação fiscal e contábil, devoluções/lotes avançados e conciliação. Não usar dados reais. Arquivamento na Central Interliga IA Windows pendente de acesso.
