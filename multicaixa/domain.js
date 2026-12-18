(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.PDV=factory()})(globalThis,()=>{
'use strict';
const money=v=>Math.round(Number(v)*100),qty=v=>Math.round(Number(v)*1000)/1000,now=()=>new Date().toISOString(),id=()=>crypto.randomUUID();
const requireThat=(ok,msg)=>{if(!ok)throw Error(msg)};
const clone=x=>JSON.parse(JSON.stringify(x));
function seed(){
 return {version:1,rev:0,seq:0,products:[
 ['1','Arroz 5 kg','789000000001',2490,1800,'un',35,'Mercearia'],['2','Feijão 1 kg','789000000002',799,470,'un',55,'Mercearia'],['3','Óleo 900 ml','789000000003',799,590,'un',40,'Mercearia'],['4','Açúcar 1 kg','789000000004',459,320,'un',48,'Mercearia'],['5','Banana','789000000005',549,330,'kg',25,'Hortifruti'],['6','Leite 1 L','789000000006',579,420,'un',32,'Laticínios'],['7','Café 250 g','789000000007',1490,1050,'un',18,'Mercearia']
 ].map(([id,name,barcode,price,cost,unit,stock,category])=>({id,name,barcode,price,cost,unit,stock,category,min:5,promo:0,brand:'',ncm:'',active:true})),
 terminals:[1,2,3].map(n=>({id:String(n),operator:'op'+n,open:true,session:'inicial-'+n,opening:10000,openedAt:now(),cart:[],discount:0,client:'',last:null,hold:[],payment:'PIX'})),
 users:[{id:'gerente',name:'Gerente',role:'manager',active:true},...([1,2,3].map(n=>({id:'op'+n,name:'Operador '+n,role:'operator',active:true})))],
 suppliers:[{id:'f1',name:'Distribuidora Exemplo',phone:''}],clients:[{id:'c1',name:'Cliente Exemplo',phone:'',code:'CQ-001',cpf:''}],
 sales:[],movements:[],cashMovements:[],closures:[],receipts:[],lots:[],audit:[],
 settings:{name:'Interliga PDV Mercado',cnpj:'',phone:'',address:'',fiscal:'',cupom:'80',balanca:'4800',fiado:false,loyaltyMin:0,loyaltyPercent:0,license:'teste'}
 }
}
const terminal=(s,tid)=>{const t=s.terminals.find(x=>x.id===String(tid));requireThat(t,'Caixa inválido.');return t};
const product=(s,pid)=>{const p=s.products.find(x=>x.id===pid);requireThat(p,'Produto não encontrado.');return p};
const user=(s,uid)=>{const u=s.users.find(x=>x.id===uid&&x.active);requireThat(u,'Usuário inativo ou inexistente.');return u};
const manager=(s,uid)=>requireThat(user(s,uid).role==='manager','Ação exclusiva do gerente/responsável.');
function checkTerminal(s,t,uid){const u=user(s,uid);requireThat(u.role==='manager'||t.operator===uid,'Operador não autorizado neste caixa.');requireThat(t.open,'Abra o caixa antes de vender.')}
function totals(t){const subtotal=t.cart.reduce((a,i)=>a+Math.round(i.price*i.qty),0);const discount=Math.max(0,Math.min(subtotal,t.discount||0));return {subtotal,discount,total:subtotal-discount}}
function available(s,pid,tid){return qty(product(s,pid).stock-s.terminals.filter(t=>t.id!==String(tid)).reduce((n,t)=>n+t.cart.filter(i=>i.pid===pid).reduce((a,i)=>a+i.qty,0),0))}
function log(s,action,uid,details={}){s.audit.unshift({id:id(),at:now(),action,user:user(s,uid).name,...details})}
function add(s,{tid,uid,pid,amount=1}){
 const t=terminal(s,tid);checkTerminal(s,t,uid);const p=product(s,pid);requireThat(p.active,'Produto inativo.');amount=qty(amount);requireThat(Number.isFinite(amount)&&amount>0&&(p.unit==='kg'||Number.isInteger(amount)),'Quantidade inválida.');const i=t.cart.find(i=>i.pid===pid);const next=qty((i?.qty||0)+amount);requireThat(next<=available(s,pid,tid),'Estoque insuficiente (inclui reservas dos outros caixas).');
 if(i)i.qty=next;else t.cart.push({pid,name:p.name,unit:p.unit,price:p.promo>0?p.promo:p.price,cost:p.cost,qty:amount,category:p.category});t.last=pid;t.displayReceipt=null;
}
function cancel(s,{tid,uid,pid,amount}){
 manager(s,uid);const t=terminal(s,tid);checkTerminal(s,t,uid);const i=t.cart.find(x=>x.pid===pid);requireThat(i,'Item não localizado.');const removed=amount===undefined?i.qty:Math.min(i.qty,qty(amount));requireThat(removed>0,'Quantidade inválida.');log(s,'Cancelamento de item',uid,{terminal:t.id,product:i.name,quantity:removed,value:Math.round(i.price*removed)});i.qty=qty(i.qty-removed);if(!i.qty)t.cart=t.cart.filter(x=>x.pid!==pid);if(t.last===pid&&!i.qty)t.last=t.cart.at(-1)?.pid||null;t.discount=Math.min(t.discount,totals(t).subtotal);
}
function expectedCash(s,t){return t.opening+s.sales.filter(v=>v.session===t.session&&!v.voided).reduce((a,v)=>a+v.payments.filter(p=>p.method==='Dinheiro').reduce((b,p)=>b+p.value,0),0)+s.cashMovements.filter(m=>m.session===t.session).reduce((a,m)=>a+m.amount,0)}
function settle(s,{tid,uid,payments,received,nonce}){
 const t=terminal(s,tid);checkTerminal(s,t,uid);requireThat(!s.sales.some(v=>v.nonce===nonce),'Venda já registrada.');requireThat(t.cart.length,'Carrinho vazio.');const v=totals(t);requireThat(v.total>=0,'Total inválido.');requireThat(payments.length&&payments.every(p=>['PIX','Dinheiro','Crédito','Débito','A Receber'].includes(p.method)&&Number.isInteger(p.value)&&p.value>0)||v.total===0&&payments.length===0,'Pagamento inválido.');requireThat(payments.reduce((a,p)=>a+p.value,0)===v.total,'Pagamento diferente do total.');const cash=payments.filter(p=>p.method==='Dinheiro').reduce((a,p)=>a+p.value,0);requireThat(!cash||Number.isInteger(received)&&received>=cash,'Valor recebido insuficiente.');if(payments.some(p=>p.method==='A Receber'))requireThat(s.settings.fiado&&s.clients.some(c=>c.id===t.client),'Fiado desativado ou cliente não identificado.');
 for(const i of t.cart)requireThat(product(s,i.pid).stock>=i.qty,'Estoque alterado por outro caixa.');
 const sale={id:'V'+String(++s.seq).padStart(5,'0'),nonce,at:now(),tid:t.id,session:t.session,operator:user(s,t.operator).name,client:t.client,items:clone(t.cart),...v,payments:clone(payments),cashReceived:cash?received:0,change:cash?received-cash:0,voided:false,creditPaid:false};
 for(const i of t.cart){const p=product(s,i.pid);p.stock=qty(p.stock-i.qty);s.movements.unshift({at:now(),product:p.name,kind:'Venda',delta:-i.qty,ref:sale.id});}
 s.sales.unshift(sale);t.displayReceipt={total:sale.total,received:sale.cashReceived,change:sale.change,at:now()};t.cart=[];t.discount=0;t.last=null;t.client='';log(s,'Venda concluída',uid,{terminal:t.id,value:v.total,ref:sale.id});return sale;
}
function open(s,{tid,uid,opening}){manager(s,uid);const t=terminal(s,tid);requireThat(!t.open,'Caixa já aberto.');user(s,t.operator);requireThat(Number.isInteger(opening)&&opening>=0,'Fundo inválido.');t.open=true;t.session=id();t.opening=opening;t.openedAt=now();log(s,'Abertura de caixa',uid,{terminal:t.id,value:opening})}
function close(s,{tid,uid,counted}){manager(s,uid);const t=terminal(s,tid);requireThat(t.open&&!t.cart.length&&!t.hold.length,'Caixa fechado ou possui carrinho/pedido suspenso.');requireThat(Number.isInteger(counted)&&counted>=0,'Valor contado inválido.');const expected=expectedCash(s,t);s.closures.unshift({tid:t.id,session:t.session,operator:user(s,t.operator).name,at:now(),expected,counted,difference:counted-expected});t.open=false;log(s,'Fechamento de caixa',uid,{terminal:t.id,value:counted})}
function cashMove(s,{tid,uid,amount,kind,note}){manager(s,uid);const t=terminal(s,tid);requireThat(t.open,'Caixa fechado.');requireThat(Number.isInteger(amount)&&amount>0&&note.trim(),'Informe valor e motivo.');requireThat(['Sangria','Suprimento'].includes(kind),'Movimento inválido.');const delta=kind==='Sangria'?-amount:amount;requireThat(expectedCash(s,t)+delta>=0,'Saldo em espécie insuficiente.');s.cashMovements.unshift({at:now(),tid:t.id,session:t.session,amount:delta,kind,note});log(s,kind,uid,{terminal:t.id,value:delta})}
function moveStock(s,{uid,pid,kind,amount,note,lot,expiry,supplier,ref}){manager(s,uid);const p=product(s,pid);amount=qty(amount);requireThat(Number.isFinite(amount)&&amount>=0&&(p.unit==='kg'||Number.isInteger(amount)),'Quantidade inválida.');requireThat(['Entrada','Saída','Perda','Inventário'].includes(kind),'Movimento inválido.');requireThat(amount>0||kind==='Inventário','Quantidade inválida.');const delta=kind==='Inventário'?qty(amount-p.stock):kind==='Entrada'?amount:-amount;const reserved=s.terminals.reduce((a,t)=>a+t.cart.filter(i=>i.pid===pid).reduce((n,i)=>n+i.qty,0),0);requireThat(qty(p.stock+delta)>=qty(reserved),'Estoque insuficiente para as reservas atuais.');p.stock=qty(p.stock+delta);s.movements.unshift({at:now(),product:p.name,kind,delta,note:note||'',ref:ref||''});if(kind==='Entrada'&&lot)s.lots.unshift({pid,product:p.name,lot,expiry:expiry||'',quantity:amount,supplier:supplier||'',at:now()});log(s,'Movimentação de estoque',uid,{product:p.name,quantity:delta});}
function receive(s,{uid,supplier,nf,items}){manager(s,uid);requireThat(s.suppliers.some(x=>x.id===supplier)&&items.length,'Fornecedor e itens obrigatórios.');const ref=id();for(const i of items){moveStock(s,{uid,pid:i.pid,kind:'Entrada',amount:i.qty,lot:i.lot,expiry:i.expiry,supplier,ref});if(i.cost>0)product(s,i.pid).cost=i.cost;}s.receipts.unshift({id:ref,at:now(),supplier,nf,items:clone(items)});log(s,'Recebimento',uid,{ref});}
function saveProduct(s,{uid,record}){manager(s,uid);const r=clone(record);requireThat(r.name.trim()&&r.barcode.trim()&&r.price>0&&r.cost>=0&&r.stock>=0&&r.min>=0&&r.promo>=0,'Preencha dados válidos.');requireThat(!s.products.some(p=>p.barcode===r.barcode&&p.id!==r.id),'Código de barras duplicado.');if(r.id){const p=product(s,r.id);requireThat(r.unit===p.unit||!s.terminals.some(t=>t.cart.some(i=>i.pid===p.id)),'Produto em carrinho.');r.stock=p.stock;Object.assign(p,r)}else{r.id=id();r.active=true;s.products.push(r);if(r.stock)s.movements.unshift({at:now(),product:r.name,kind:'Cadastro inicial',delta:r.stock,ref:r.id})}log(s,'Cadastro de produto',uid,{product:r.name});}
function voidSale(s,{uid,saleId}){manager(s,uid);const v=s.sales.find(x=>x.id===saleId);requireThat(v&&!v.voided,'Venda indisponível para estorno.');requireThat(!v.creditPaid,'Venda a receber já liquidada.');const t=terminal(s,v.tid);requireThat(t.open&&t.session===v.session,'Estorno somente no turno aberto da venda.');v.voided=true;v.voidedAt=now();for(const i of v.items){const p=product(s,i.pid);p.stock=qty(p.stock+i.qty);s.movements.unshift({at:now(),product:p.name,kind:'Estorno',delta:i.qty,ref:v.id});}log(s,'Estorno de venda',uid,{terminal:v.tid,value:v.total,ref:v.id});}
function transaction(s,action,args){const copy=clone(s);const result=ops[action](copy,args);copy.rev++;return {state:copy,result}}
const ops={add,cancel,settle,open,close,cashMove,moveStock,receive,saveProduct,voidSale,
 productActive(s,{uid,pid,active}){manager(s,uid);const p=product(s,pid);requireThat(active||!s.terminals.some(t=>t.cart.some(i=>i.pid===pid)||t.hold.some(h=>h.cart.some(i=>i.pid===pid))),'Produto em venda ou comanda suspensa.');p.active=Boolean(active);log(s,active?'Produto reativado':'Produto inativado',uid,{product:p.name})},
 renameOperator(s,{uid,target,name,active}){manager(s,uid);const u=s.users.find(x=>x.id===target&&x.role==='operator');requireThat(u&&name.trim(),'Nome inválido.');requireThat(active||!s.terminals.some(t=>t.operator===target&&t.open),'Feche o caixa antes de desativar o operador.');u.name=name.trim();u.active=Boolean(active);log(s,'Operador atualizado',uid,{product:u.name});},
 discount(s,{uid,tid,value}){manager(s,uid);const t=terminal(s,tid);checkTerminal(s,t,uid);requireThat(Number.isInteger(value)&&value>=0&&value<=totals(t).subtotal,'Desconto inválido.');t.discount=value;log(s,'Desconto',uid,{terminal:t.id,value})},
 client(s,{uid,tid,client}){const t=terminal(s,tid);checkTerminal(s,t,uid);requireThat(!client||s.clients.some(c=>c.id===client),'Cliente inválido.');t.client=client},
 hold(s,{uid,tid}){const t=terminal(s,tid);checkTerminal(s,t,uid);requireThat(t.cart.length,'Carrinho vazio.');t.hold.push({id:id(),cart:t.cart,discount:t.discount,client:t.client,at:now()});t.cart=[];t.discount=0;t.client='';t.last=null;},
 resume(s,{uid,tid,holdId}){const t=terminal(s,tid);checkTerminal(s,t,uid);requireThat(!t.cart.length,'Conclua ou suspenda a venda atual.');const h=t.hold.find(x=>x.id===holdId);requireThat(h,'Pedido não encontrado.');for(const i of h.cart)requireThat(i.qty<=available(s,i.pid,tid),'Estoque insuficiente para retomar.');t.cart=h.cart;t.discount=h.discount;t.client=h.client;t.last=t.cart.at(-1)?.pid;t.hold=t.hold.filter(x=>x.id!==holdId)},
 cancelHold(s,{uid,tid,holdId}){manager(s,uid);const t=terminal(s,tid),h=t.hold.find(x=>x.id===holdId);requireThat(h,'Pedido não encontrado.');t.hold=t.hold.filter(x=>x.id!==holdId);log(s,'Comanda suspensa cancelada',uid,{terminal:t.id,value:totals(h).total});},
 saveParty(s,{uid,type,record}){manager(s,uid);requireThat(['suppliers','clients'].includes(type)&&record.name.trim(),'Nome obrigatório.');let a=s[type],p=a.find(x=>x.id===record.id);if(p)Object.assign(p,record);else a.push({...record,id:id()});log(s,'Cadastro atualizado',uid,{product:record.name})},
 assign(s,{uid,tid,operator}){manager(s,uid);const t=terminal(s,tid),u=user(s,operator);requireThat(u.role==='operator','Escolha um operador.');requireThat(!t.cart.length&&!t.hold.length&&!t.open,'Feche o turno antes de trocar operador.');requireThat(!s.terminals.some(x=>x.id!==t.id&&x.operator===operator),'Operador já vinculado a outro caixa.');t.operator=operator;log(s,'Operador vinculado',uid,{terminal:t.id})},
 settings(s,{uid,record}){manager(s,uid);Object.assign(s.settings,record);log(s,'Configurações atualizadas',uid);},
 payCredit(s,{uid,saleId,tid}){manager(s,uid);const v=s.sales.find(x=>x.id===saleId),t=terminal(s,tid);requireThat(t.open&&v&&!v.voided&&!v.creditPaid&&v.payments.some(p=>p.method==='A Receber'),'Recebimento indisponível.');v.creditPaid=true;const amount=v.payments.filter(p=>p.method==='A Receber').reduce((a,p)=>a+p.value,0);s.cashMovements.unshift({at:now(),tid:t.id,session:t.session,kind:'Recebimento fiado',amount,note:v.id});log(s,'Conta recebida em dinheiro',uid,{terminal:t.id,value:amount,ref:v.id})}
};
function presentationSeed(){
 let s=seed();s.settings.name='Mercado Demonstrativo';
 s.products.push(...[
 ['8','Macarrão 500 g','789000000008',459,280,'un',45,'Mercearia'],['9','Farinha 1 kg','789000000009',649,410,'un',18,'Mercearia'],['10','Biscoito 200 g','789000000010',499,320,'un',30,'Mercearia'],
 ['11','Margarina 500 g','789000000011',949,680,'un',14,'Frios e Laticínios'],['12','Detergente 500 ml','789000000012',249,135,'un',24,'Limpeza'],['13','Sabonete 90 g','789000000013',299,170,'un',10,'Higiene'],
 ['14','Tomate','789000000014',649,420,'kg',12,'Hortifruti'],['15','Refrigerante 2 L','789000000015',999,680,'un',20,'Bebidas'],['16','Pão francês','789000000016',1399,890,'kg',9,'Padaria']
 ].map(([id,name,barcode,price,cost,unit,stock,category])=>({id,name,barcode,price,cost,unit,stock,category,min:5,promo:0,brand:'',ncm:'',active:true})));
 s.clients.push({id:'c2',name:'Cliente Teste 02',phone:'',code:'CQ-002',cpf:''},{id:'c3',name:'Cliente Teste 03',phone:'',code:'CQ-003',cpf:''});
 s.suppliers.push({id:'f2',name:'Fornecedor Hortifruti (teste)',phone:''});
 const apply=(action,args)=>{const r=transaction(s,action,args);s=r.state;return r.result};
 apply('receive',{uid:'gerente',supplier:'f1',nf:'DEMO-001',items:[{pid:'2',qty:8,cost:470,lot:'DEMO-L01',expiry:'',supplier:'f1'},{pid:'6',qty:12,cost:420,lot:'DEMO-L02',expiry:'',supplier:'f1'}]});
 const sample=[
 ['1',[['1',2],['2',3],['3',2],['4',1]],'PIX'],
 ['2',[['11',2],['6',4],['8',2],['10',3]],'Dinheiro'],
 ['3',[['14',1.5],['5',2],['16',.8]],'Débito'],
 ['1',[['7',3],['1',2],['9',2]],'Crédito'],
 ['2',[['12',5],['13',3],['15',2]],'PIX'],
 ['3',[['1',1],['2',2],['15',1],['11',1]],'Dinheiro'],
 ['1',[['8',2],['10',2],['6',3],['4',2]],'Débito'],
 ['2',[['5',1.25],['14',.75],['16',.6]],'PIX'],
 ['3',[['7',2],['13',2],['12',3],['6',2]],'Crédito']
 ];
 for(const [idx,[tid,lines,method]] of sample.entries()){
  for(const [pid,amount] of lines)apply('add',{tid,uid:'op'+tid,pid,amount});
  const total=totals(terminal(s,tid)).total;
  const sale=apply('settle',{tid,uid:'op'+tid,payments:[{method,value:total}],received:method==='Dinheiro'?Math.ceil(total/1000)*1000:0,nonce:'demo-venda-'+idx});
  const at=new Date(Date.now()-(sample.length-idx)*6*60*1000).toISOString();
  s.sales.find(v=>v.id===sale.id).at=at;terminal(s,tid).displayReceipt=null;
 }
 apply('cashMove',{tid:'1',uid:'gerente',kind:'Suprimento',amount:5000,note:'Reforço de troco (teste)'});
 return s;
}
return {seed,presentationSeed,transaction,totals,available,expectedCash,money,qty,terminal,product,user};
});
