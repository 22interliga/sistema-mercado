
/* CMD001 — monitor exclusivamente local, sem enviar dados ao Firebase. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let cliente = null, ultimo = '', concluida = null, intervalo = null;
  const moeda = v => Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const status = msg => { $('pdvClienteStatus').textContent = msg; };
  function valorCentavos(v){return Math.round(Number(v || 0)*100);}
  function dadosCliente(){
    const aberto = $('screen-comanda').style.display !== 'none' && $('comandaAberta').style.display !== 'none' && Boolean(comandaAtualId);
    if(aberto && comandaItens.length){
      concluida = null;
      const t=calcularTotais();
      return {fase:'compra', itens:comandaItens.map(i=>({nome:String(i.nome||'Produto'),qtd:Number(i.qtd),preco:Number(i.preco),unidade:String(i.unidade||'un')})), subtotal:Number(t.subtotal),desconto:Number(t.desconto),total:Number(t.total),ultimo:window.pdvUltimoProduto||null,recebido:$('comandaPagamento').value==='Dinheiro'?Number($('pdvRecebido').value||0):0};
    }
    if(concluida && Date.now() < concluida.ate) return concluida;
    return {fase:'espera',itens:[],subtotal:0,desconto:0,total:0};
  }
  function montar(doc){
    doc.title='Interliga PDV | Monitor do cliente';
    const meta=doc.createElement('meta');meta.name='viewport';meta.content='width=device-width, initial-scale=1';doc.head.append(meta);
    const st=doc.createElement('style');st.textContent='*{box-sizing:border-box}body{margin:0;background:#0b2238;color:#fff;font-family:Arial,sans-serif;min-height:100vh;padding:clamp(18px,4vw,48px)}header{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;border-bottom:1px solid #4c657b;padding-bottom:18px;font-weight:700;font-size:clamp(20px,3vw,30px)}main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,0.85fr);gap:26px;margin-top:25px}section{background:#16354f;border:1px solid #45627a;border-radius:16px;padding:24px;min-width:0}h1{font-size:clamp(24px,4vw,43px);margin:0 0 20px}#lista{max-height:42vh;overflow:auto}.linha{display:flex;justify-content:space-between;gap:14px;padding:14px 0;border-bottom:1px solid #45627a;font-size:clamp(19px,2.5vw,30px)}.linha span:first-child{overflow-wrap:anywhere}.linha strong{white-space:nowrap}.ultimo{font-size:clamp(24px,4vw,44px);font-weight:700;overflow-wrap:anywhere}.detalhe{font-size:clamp(17px,2.4vw,26px);display:flex;justify-content:space-between;gap:10px;margin:15px 0}.total{font-size:clamp(48px,7vw,96px);font-weight:800;color:#79f4a9;overflow-wrap:anywhere;margin:12px 0}.legenda{color:#dae7f0;font-size:clamp(18px,2vw,25px)}@media(max-width:760px){main{grid-template-columns:1fr}#lista{max-height:30vh}section{padding:18px}}';
    doc.head.append(st);
    doc.body.replaceChildren();
    const el=(tag,txt,cls,parent,id)=>{const e=doc.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;if(id)e.id=id;parent.append(e);return e};
    const header=el('header','','',doc.body);el('span','INTERLIGA PDV','',header);el('span','ACOMPANHE SUA COMPRA','',header);
    const main=el('main','','',doc.body);
    const a=el('section','','',main);el('h1','Produtos registrados','',a);el('div','','',a,'lista');
    const b=el('section','','',main);el('div','ÚLTIMO PRODUTO','legenda',b);el('div','Aguardando compra','ultimo',b,'ultimo');el('div','','detalhe',b,'subtotal');el('div','','detalhe',b,'desconto');el('div','TOTAL A PAGAR','legenda',b);el('div','R$ 0,00','total',b,'total');el('div','','detalhe',b,'troco');el('div','','legenda',b,'mensagem');
    doc.body.setAttribute('aria-live','polite');
  }
  function atualizar(force=false){
    if(!cliente || cliente.closed){if(intervalo!==null){clearInterval(intervalo);intervalo=null;status('Monitor do cliente fechado.');}cliente=null;return;}
    try{
      const d=dadosCliente(), assinatura=JSON.stringify(d);if(!force && assinatura===ultimo)return;ultimo=assinatura;
      const doc=cliente.document, g=id=>doc.getElementById(id);
      g('lista').replaceChildren();
      d.itens.forEach(i=>{const row=doc.createElement('div');row.className='linha';const a=doc.createElement('span');a.textContent=i.qtd+' × '+i.nome;const b=doc.createElement('strong');b.textContent=moeda(i.qtd*i.preco);row.append(a,b);g('lista').append(row);});
      const item=d.itens.find(i=>i.nome===d.ultimo)||d.itens.at(-1);
      g('ultimo').textContent=d.fase==='finalizada'?'Compra concluída':item?item.nome+' · '+moeda(item.qtd*item.preco):'Aguardando compra';
      g('subtotal').textContent='Subtotal  '+moeda(d.subtotal);
      g('desconto').textContent='Desconto  '+moeda(d.desconto);
      g('total').textContent=moeda(d.total);
      g('troco').textContent=d.recebido>0?'Recebido: '+moeda(d.recebido)+' · Troco previsto: '+moeda(Math.max(0,d.recebido-d.total)):'';
      g('mensagem').textContent=d.fase==='finalizada'?'Obrigado pela preferência!':d.fase==='compra'?'Confira os produtos e valores.':'Aguardando atendimento.';
      g('lista').scrollTop=g('lista').scrollHeight;
    }catch(err){fechar();status('Não foi possível atualizar o monitor. Abra novamente.');}
  }
  function fechar(){if(intervalo!==null){clearInterval(intervalo);intervalo=null;}if(cliente&&!cliente.closed)cliente.close();cliente=null;ultimo='';concluida=null;}
  $('pdvAbrirCliente').addEventListener('click',()=>{
    if(cliente&&!cliente.closed){cliente.focus();atualizar(true);return;}
    cliente=window.open('','_blank','popup,width=1100,height=700');
    if(!cliente){status('Janela bloqueada. Permita pop-ups e tente novamente.');return;}
    try{montar(cliente.document);cliente.opener=null;ultimo='';status('Monitor aberto. Arraste a janela ao segundo monitor.');atualizar(true);if(cliente)intervalo=setInterval(atualizar,250);}catch(err){fechar();status('Não foi possível abrir o monitor.');}
  });
  $('pdvEscala').addEventListener('change',e=>{$('screen-comanda').style.setProperty('--pdv-scale',e.target.value);});
  const select=$('comandaPagamento'), botoes=[...document.querySelectorAll('#pdvPagamentos button')];
  select.hidden=true; // Botões grandes são a interface principal; o select mantém compatibilidade com a lógica antiga.
  function pagamento(){
    botoes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pay===select.value)));
    $('pdvDinheiro').hidden=select.value!=='Dinheiro';
    const recebido=valorCentavos($('pdvRecebido').value),total=valorCentavos(calcularTotais().total);
    $('pdvTroco').textContent=moeda(Math.max(0,recebido-total)/100);
    $('pdvFalta').textContent=recebido<total?'Faltam '+moeda((total-recebido)/100):'';
  }
  botoes.forEach(b=>b.addEventListener('click',()=>{select.value=b.dataset.pay;select.dispatchEvent(new Event('change'));}));
  select.addEventListener('change',()=>{pagamento();atualizar();});
  $('pdvRecebido').addEventListener('input',()=>{pagamento();atualizar();});
  $('comandaDesconto').addEventListener('input',pagamento);
  // Captura apenas o valor público; não interfere no registro da venda.
  window.pdvAtualizarVisual=()=>{pagamento();atualizar();};
  window.pdvClienteFinalizada=t=>{concluida={fase:'finalizada',itens:[],subtotal:Number(t.subtotal),desconto:Number(t.desconto),total:Number(t.total),ate:Date.now()+7000};$('pdvRecebido').value='';pagamento();atualizar(true);};
  ['logoutBtn','kioskLogout'].forEach(id=>$(id)?.addEventListener('click',fechar));
  window.addEventListener('pagehide',fechar);
  document.addEventListener('keydown',e=>{
    if($('screen-comanda').style.display==='none'||$('comandaAberta').style.display==='none')return;
    if(e.key==='F2'){e.preventDefault();$('comandaCodigoBarras').focus();}
    if(e.key==='F4'){e.preventDefault();$('comandaQtdInput').focus();}
    if(e.key==='F9'){e.preventDefault();$('btnFinalizarVenda').focus();}
  });
  pagamento();
})();
