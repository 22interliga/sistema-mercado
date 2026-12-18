'use strict';
const D=window.PDV,$=id=>document.getElementById(id),KEY='interliga-pdv-cmd003-apresentacao-v1',LOCK=KEY+'-lock',params=new URLSearchParams(location.search);
const stationMode=!params.has('cliente')&&(params.has('estacao')||params.has('caixa')),stationParam=params.get('estacao')??params.get('caixa'),stationId=['1','2','3'].includes(stationParam)?stationParam:null;
let stationAuth=false,stationLast=0,stationAttempts=0,stationWait=0,stationLoginBusy=false,stationText='';
const STATION_IDLE=5*60*1000;
const tabs=[['dashboard','Dashboard'],['pdv','PDV / Venda'],['produtos','Produtos'],['caixa','Caixa'],['recebimento','Recebimento'],['estoque','Estoque'],['validade','Validade e descarte'],['devolucoes','Devoluções'],['precos','Preços e promoções'],['financeiro','Financeiro'],['clientes','Clientes'],['relatorios','Relatórios'],['config','Configurações']];
let state,tid=['1','2','3'].includes(params.get('caixa'))?params.get('caixa'):'1',uid=params.get('perfil')||'gerente',tab=params.get('aba')||(params.has('caixa')||params.has('perfil')&&params.get('perfil')!=='gerente'?'pdv':'dashboard'),scale='1',pay='PIX',search='',received='',mixed='',mixedKind='PIX',weight='',receiving=[],receiptSupplier='',receiptNF='',editProduct='',editParty='',partyType='clients',dateStart='',dateEnd='',customerMode=params.has('cliente'),lastSale=null,busy=false;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br=c=>Number(c||0)/100;const fmt=c=>br(c).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),dt=x=>new Date(x).toLocaleString('pt-BR'),n=x=>String(Number(x)||0),cashLabel=t=>'Caixa '+t.id.padStart(2,'0');
const t=()=>D.terminal(state,tid),isManager=()=>state.users.some(u=>u.id===uid&&u.role==='manager'&&u.active);
const btn=(label,action,data='',cls='',disabled=false)=>'<button type="button" class="'+esc(cls)+'" data-act="'+esc(action)+'" data-id="'+esc(data)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
const opt=(options,selected)=>options.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(l)+'</option>').join('');
const inp=(name,label,value='',type='text',extra='')=>'<label>'+esc(label)+'<input name="'+esc(name)+'" type="'+esc(type)+'" value="'+esc(value)+'" '+extra+'></label>';
const sel=(name,label,options,selected)=>'<label>'+esc(label)+'<select name="'+esc(name)+'">'+opt(options,selected)+'</select></label>';
const panel=(title,body)=>'<div class="panel"><h2>'+esc(title)+'</h2>'+body+'</div>';
const table=(heads,rows)=>'<div class="tablewrap"><table><thead><tr>'+heads.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+heads.length+'" class="empty">Nenhum registro.</td></tr>')+'</tbody></table></div>';
const form=(name,fields,submit)=>'<form data-form="'+name+'"><div class="grid">'+fields+'</div><button class="primary" type="submit">'+esc(submit)+'</button></form>';
const kpi=(l,v)=>'<div class="kpi"><small>'+esc(l)+'</small><strong>'+esc(v)+'</strong></div>';
const canView=()=>stationMode?['pdv','caixa'].includes(tab):isManager()||['pdv','caixa'].includes(tab);
function message(text,error=false){if(customerMode)return;$('msg').textContent=text;$('msg').className=error?'err':'';}
function read(){const raw=localStorage.getItem(KEY);if(!raw)return null;const value=JSON.parse(raw);if(value.version!==1)throw Error('Versão de dados inválida.');return D.upgrade(value);}
async function init(){
 try{state=read();if(!state){if(!navigator.locks)throw Error('Este navegador não suporta bloqueio seguro entre caixas. Use Chrome/Edge atualizado em HTTPS.');await navigator.locks.request(LOCK,()=>{state=read()||D.presentationSeed();localStorage.setItem(KEY,JSON.stringify(state));});}
 if(stationMode){tid=stationId||'1';uid='';tab='pdv';}else if(!state.users.some(u=>u.id===uid&&u.active))uid='gerente';
 if(!stationMode&&!isManager())tid=state.terminals.find(x=>x.operator===uid)?.id||tid;
 if(!canView())tab='pdv';
 render();if(tab==='pdv'&&(!stationMode||stationAuth))$('scan')?.focus();window.addEventListener('storage',e=>{if(e.key!==KEY)return;try{state=read();if(state){if(stationMode&&!stationAuth)return;if(customerMode||['pdv','dashboard','caixa','relatorios'].includes(tab)){const wasScan=document.activeElement?.id==='scan';preservePDV();render();if(wasScan)$('scan')?.focus();}else message('Dados compartilhados atualizados. Atualize esta aba para ver a lista.');}}catch(e){message(e.message,true)}});
 }catch(e){message(e.message,true);$('view').innerHTML='<div class="panel">Não foi possível iniciar a base de testes.</div>';}
}
async function act(action,args={}){
 if(stationMode&&(!stationAuth||!stationId)){message('Identifique-se primeiro.',true);return false;}
 const actor=uid,terminalId=tid;
 if(busy){message('Aguarde a operação anterior.',true);return false;}busy=true;
 try{if(!navigator.locks)throw Error('Bloqueio seguro entre caixas indisponível. Operação não gravada.');let result;
 await navigator.locks.request(LOCK,async()=>{const fresh=read();if(stationMode){if(!stationAuth||uid!==actor)throw Error('Sessão bloqueada.');D.stationAllowed(fresh,stationId,actor,action);}const r=D.transaction(fresh,action,{...args,uid:actor,tid:terminalId});localStorage.setItem(KEY,JSON.stringify(r.state));state=r.state;result=r.result;});
 if(action==='settle'){lastSale=result;received='';mixed='';pay='PIX';search='';}
 render();message(action==='settle'?'Venda simulada '+result.id+' concluída.':'Operação concluída.');return result||true;
 }catch(e){message(e.message,true);return false;}finally{busy=false;}
}
function terminalCards(){return '<div class="terminal-grid">'+state.terminals.map(x=>'<div class="terminal-card"><div class="line"><strong>'+cashLabel(x)+'</strong><span class="chip '+(x.open?'open':'')+'">'+(x.open?'ABERTO':'FECHADO')+'</span></div><p>'+esc(state.users.find(u=>u.id===x.operator)?.name)+'</p><p>'+x.cart.length+' produtos · '+x.hold.length+' suspensas</p><div class="cash">'+fmt(D.totals(x).total)+'</div><div class="actions">'+btn('Operar caixa','terminal',x.id,'primary')+btn('Abrir estação','window',x.id)+btn('Monitor do cliente','customer',x.id)+'</div></div>').join('')+'</div>'}
function render(){if(customerMode){renderCustomer();return;}
 if(stationMode){
  if(!stationAuth||!stationId){renderStationLogin();return;}
  const u=state.users.find(x=>x.id===uid&&x.active);
  if(!u||(u.role!=='manager'&&t().operator!==uid)){stationAuth=false;uid='';stationText='Acesso alterado pelo administrador. Identifique-se novamente.';renderStationLogin();return;}
  $('stationLogin').hidden=true;$('shell').hidden=false;$('shell').classList?.add('station-mode');$('headcontrols').hidden=true;$('stationControls').hidden=false;
  $('stationControls').innerHTML='<strong class="station-user">'+esc(u.name)+'</strong>'+btn('Tela cheia','fullscreen')+btn('Bloquear / sair','stationLock','','danger');
  if(!t().open)tab='caixa';
 }

 $('title').textContent=tabs.find(x=>x[0]===tab)?.[1]||'PDV';
 $('terminalStatus').textContent=cashLabel(t())+' · '+(t().open?'ABERTO':'FECHADO')+' · '+(state.users.find(u=>u.id===t().operator)?.name||'');
 $('perfil').innerHTML=opt(state.users.filter(x=>x.active).map(u=>[u.id,u.name+' (teste)']),uid);
 $('terminal').value=tid;$('terminal').disabled=!isManager();
 $('nav').innerHTML=tabs.filter(x=>stationMode?['pdv','caixa'].includes(x[0]):isManager()||['pdv','caixa'].includes(x[0])).map(([id,l])=>btn(l,'nav',id,tab===id?'active':'')).join('');
 if(!canView())tab='pdv';$('view').innerHTML=({dashboard, pdv,produtos,caixa,recebimento,estoque,validade,devolucoes,precos,financeiro,clientes,relatorios,config}[tab]||pdv)();
 if(tab==='pdv'){document.documentElement.style.setProperty('--scale',scale);filterProducts();updateTroco();paintScale();}
}
function dashboard(){
 const sales=state.sales.filter(x=>!x.voided),sum=sales.reduce((a,v)=>a+v.total,0),cost=sales.reduce((a,v)=>a+v.items.reduce((n,i)=>n+Math.round(i.cost*i.qty),0),0);
 const f=D.finance(state);const low=state.products.filter(p=>p.active&&p.stock<=p.min);
 const payMap={};for(const v of sales)for(const p of v.payments)payMap[p.method]=(payMap[p.method]||0)+p.value;
 const byCash=state.terminals.map(t=>({id:t.id,total:sales.filter(v=>v.tid===t.id).reduce((n,v)=>n+v.total,0)}));
 const bar=(label,value,max)=>'<div class="bar-row"><div class="line"><span>'+esc(label)+'</span><strong>'+fmt(value)+'</strong></div><div class="bar-track"><div class="bar-fill" style="width:'+Math.max(0,Math.min(100,Math.round(value/(max||1)*100)))+'%"></div></div></div>';
 return '<div class="welcome"><div><h2>Controle do mercado em tempo real</h2><p>'+esc(state.settings.name)+' · Administração e frente de caixa</p></div>'+btn('Iniciar venda no Caixa 01','terminal','1','primary')+'</div>'+
 '<div class="cards">'+kpi('Vendas líquidas simuladas',fmt(f.net))+kpi('Vendas concluídas',sales.length)+kpi('Ticket médio',fmt(sales.length?sum/sales.length:0))+kpi('Lucro bruto estimado',fmt(f.net-f.cost))+kpi('Caixas abertos',state.terminals.filter(x=>x.open).length+' / 3')+'</div>'+
 panel('Operação dos três caixas',terminalCards())+'<div class="cards">'+kpi('Contas a pagar',fmt(f.pendingPay))+kpi('Contas a receber',fmt(f.pendingReceive))+kpi('Lotes vencidos',state.lots.filter(l=>l.balance>0&&D.expired(l)).length)+kpi('Custo de descarte',fmt(f.loss))+'</div>'+
 '<div class="split">'+panel('Faturamento bruto por caixa',byCash.map(x=>bar('Caixa '+x.id.padStart(2,'0'),x.total,sum)).join(''))+panel('Formas de pagamento',Object.entries(payMap).map(([k,v])=>bar(k,v,sum)).join('')||'<div class="empty">Sem vendas.</div>')+'</div>'+
 panel('Estoque baixo',low.length?table(['Produto','Estoque','Mínimo'],low.map(p=>[esc(p.name),n(p.stock),n(p.min)])):'<p class="stock-good">Nenhum produto abaixo do estoque mínimo.</p>')+
 panel('Últimas vendas',salesTable(sales.slice(0,8),false));
}
let pendingWeight='',pendingSince=0,quantity='1',lookup=false,details=false,serialPort=null,serialReader=null,serialGeneration=0,serialStatus='Não conectada',scaleSample=null,serialConnecting=false;
const itemText=p=>esc(p.name)+' · '+fmt(D.salePrice(p))+' / '+esc(p.unit);
const kgFmt=v=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3})+' kg';
function pdv(){
 const x=t(),tot=D.totals(x),mgr=isManager(),cash=pay==='Dinheiro'||pay==='Misto',last=x.cart.find(i=>i.pid===x.last),pending=state.products.find(p=>p.id===pendingWeight);
 const count=x.cart.reduce((a,i)=>a+(i.unit==='kg'?1:i.qty),0);
 return '<div class="checkout-toolbar"><div class="actions">'+btn('Monitor do cliente','customer',tid,'primary')+btn('Suspender venda','hold','','',!x.cart.length)+btn('Busca F3','lookup')+'</div><label>Texto<select id="scale">'+opt([['1','100%'],['1.25','125%'],['1.5','150%']],scale)+'</select></label></div>'+
 (x.hold.length?panel('Comandas suspensas',x.hold.map(h=>'<div class="line"><span>'+dt(h.at)+' · '+fmt(D.totals(h).total)+'</span><span class="actions">'+btn('Retomar','resume',h.id,'primary',!!x.cart.length)+btn('Cancelar','cancelHold',h.id,'danger',!mgr)+'</span></div>').join('')):'')+
 '<div class="checkout"><div class="checkout-main"><section class="panel scan-panel"><div class="scan-heading"><h2>Leitura do produto</h2><span class="chip open">USB / teclado · Enter</span></div><div class="scan-row"><label>Código de barras ou referência · F2<input class="scan" id="scan" autocomplete="off" spellcheck="false" placeholder="Passe o leitor ou digite o código" value="'+esc(search)+'" '+(!x.open?'disabled':'')+'></label><label>Qtd.<input id="scanQty" type="number" min="1" max="999" step="1" value="'+esc(quantity)+'"></label>'+btn('Lançar','scanSubmit','','primary',!x.open)+'</div><div id="catalog" class="search-results" hidden></div>'+
 (pending?'<div class="weigh-box"><h3>Pesagem · '+esc(pending.name)+'</h3><div class="line"><span>'+fmt(D.salePrice(pending))+' / kg</span><span class="chip">'+esc(serialStatus)+'</span></div><div class="scan-row"><label>Peso líquido manual (kg)<input id="weight" type="number" min=".001" step=".001" placeholder="0,000" value="'+esc(weight)+'"></label>'+btn('Confirmar peso','confirmWeight','','primary')+'</div><div class="actions">'+btn('Usar peso da balança','useScale','', 'primary',!serialPort)+btn('Cancelar pesagem','cancelWeight')+'<strong id="pendingValue"></strong></div><p class="quiet">Confirme o peso somente depois de colocar o produto sobre a balança.</p></div>':'')+
 '<div class="device-row"><span>Leitor: entrada USB tipo teclado</span><span id="scaleStatus">Balança: '+esc(serialStatus)+'</span>'+btn(serialPort?'Desconectar balança':'Conectar balança','scaleConnect')+'</div></section>'+
 '<section class="panel purchase-panel"><div class="line"><h2>Produtos da compra</h2><strong>'+count+' '+(count===1?'item':'itens')+'</strong></div><div class="checkout-cart">'+(x.cart.length?'<table class="sale-table"><thead><tr><th>Produto</th><th>Qtd.</th><th>Unitário</th><th>Total</th><th>Ação</th></tr></thead><tbody>'+[...x.cart].reverse().map(i=>'<tr class="'+(x.last===i.pid?'recent':'')+'"><td><strong>'+esc(i.name)+'</strong></td><td>'+n(i.qty)+' '+esc(i.unit)+'</td><td>'+fmt(i.price)+'</td><td><strong>'+fmt(Math.round(i.price*i.qty))+'</strong></td><td><div class="controls">'+(i.unit==='kg'?'':btn('+','plus',i.pid))+btn('Cancelar','cancel',i.pid,'danger',!mgr)+'</div></td></tr>').join('')+'</tbody></table>':'<div class="checkout-empty"><strong>Aguardando leitura</strong><span>Passe o primeiro produto no leitor de código de barras.</span></div>')+'</div></section></div>'+
 '<section class="panel checkout-summary pdv"><div class="last-scanned"><small>ÚLTIMO PRODUTO</small><strong>'+ (last?esc(last.name):'—')+'</strong><span>'+(last?esc(n(last.qty)+' '+last.unit)+' × '+fmt(last.price):'Nenhum produto lançado')+'</span>'+(last?'<b>'+fmt(Math.round(last.qty*last.price))+'</b>':'')+'</div><div class="total"><small>TOTAL A PAGAR</small><strong>'+fmt(tot.total)+'</strong></div><div class="line"><span>Subtotal</span><strong>'+fmt(tot.subtotal)+'</strong></div><div class="line"><span>Desconto</span><strong>'+fmt(tot.discount)+'</strong></div>'+
 '<div class="actions">'+btn(details?'Ocultar opções':'Cliente / desconto','details')+'</div>'+(details?(mgr?'<form data-form="discount" class="actions"><label>Desconto (R$)<input name="value" type="number" min="0" step=".01" value="'+br(tot.discount)+'"></label><button type="submit">Aplicar</button></form>':'')+'<label>Cliente (opcional)<select id="cartClient">'+opt([['','Sem identificação'],...state.clients.map(c=>[c.id,c.name])],x.client)+'</select></label>':'')+
 '<div class="pay">'+['Dinheiro','PIX','Débito','Crédito','Misto',...(state.settings.fiado?['A Receber']:[])].map(m=>btn(m,'pay',m,pay===m?'selected':'')).join('')+'</div>'+(pay==='Misto'?'<label>Valor em dinheiro (R$)<input type="number" min="0" step=".01" id="mixed" value="'+esc(mixed)+'"></label><label>Restante em<select id="mixedKind">'+opt([['PIX','Pix'],['Débito','Débito'],['Crédito','Crédito']],mixedKind)+'</select></label>':'')+(cash?'<label>Valor recebido em espécie (R$)<input type="number" id="received" step=".01" min="0" value="'+esc(received)+'"></label><div class="line"><strong>Troco</strong><strong id="troco">R$ 0,00</strong></div>':'')+btn('FINALIZAR VENDA · F9','settle','','green finish',!x.open||!x.cart.length||!!pending)+(lastSale&&lastSale.tid===tid?btn('Imprimir comprovante','print',lastSale.id):'')+'</section></div>';
}
function filterProducts(){
 const result=$('catalog');if(!result)return;const q=($('scan')?.value||search).trim();
 if(!q||(!lookup&&/^\d+$/.test(q))){result.hidden=true;result.innerHTML='';return}
 const ps=D.searchProducts(state,q).slice(0,8);result.hidden=false;
 result.innerHTML=ps.length?'<div class="search-label">Selecione o produto localizado</div>'+ps.map(p=>'<button type="button" data-act="add" data-id="'+esc(p.id)+'"><strong>'+esc(p.name)+'</strong><span>'+esc(p.barcode)+' · '+fmt(D.salePrice(p))+' / '+esc(p.unit)+'</span></button>').join(''):'<div class="empty">Nenhum produto encontrado.</div>';
}
async function submitScan(){
 if(pendingWeight){message('Finalize ou cancele a pesagem em andamento.',true);return}
 const q=($('scan')?.value||search).trim();if(!q){message('Passe o leitor ou digite o código.',true);$('scan')?.focus();return}
 const matches=D.searchProducts(state,q),exact=D.exactProduct(state,q);
 if(exact)return addProduct(exact.id);
 if(matches.length===1)return addProduct(matches[0].id);
 lookup=true;filterProducts();message(matches.length?'Selecione um produto encontrado.':'Código não cadastrado. Confira a leitura.',true);
}
async function addProduct(pid){
 const p=state.products.find(x=>x.id===pid&&x.active);if(!p)return;
 if(pendingWeight){message('Finalize ou cancele a pesagem em andamento.',true);return;}
 if(p.unit==='kg'){pendingWeight=p.id;pendingSince=Date.now();scaleSample=null;weight='';search='';lookup=false;render();$('weight')?.focus();return}
 const amount=Number($('scanQty')?.value||quantity);if(!Number.isInteger(amount)||amount<1||amount>999){message('Informe uma quantidade inteira de 1 a 999.',true);return}
 if(await act('add',{pid,amount})){search='';quantity='1';lookup=false;render();$('scan')?.focus();}
}
async function confirmWeight(fromScale=false){
 if(!pendingWeight)return;
 let amount=Number($('weight')?.value||weight);
 if(fromScale){if(!D.freshWeight(scaleSample,pendingSince,Date.now())){message('Aguarde leitura estável, positiva e recente da balança.',true);return}amount=scaleSample.kg}
 if(!Number.isFinite(amount)||amount<=0||amount>999||D.qty(amount)!==amount){message('Informe peso positivo com até três casas decimais.',true);return}
 if(await act('add',{pid:pendingWeight,amount})){pendingWeight='';pendingSince=0;weight='';scaleSample=null;search='';quantity='1';render();$('scan')?.focus();}
}
function paintScale(){const status=$('scaleStatus');if(status)status.textContent='Balança: '+serialStatus+(D.freshWeight(scaleSample,0,Date.now())?' · '+kgFmt(scaleSample.kg):'');const p=$('pendingValue');if(p)p.textContent=D.freshWeight(scaleSample,pendingSince,Date.now())?'Peso recebido: '+kgFmt(scaleSample.kg):'Aguardando peso estável';}
async function connectScale(){
 if(serialConnecting)return;
 if(serialPort){await disconnectScale();return}
 if(!navigator.serial){message('Web Serial não está disponível. Use Chrome/Edge compatível ou peso manual de teste.',true);return}
 serialConnecting=true;
 try{
  const port=await navigator.serial.requestPort();
  const baudRate=[2400,4800,9600,19200].includes(Number(state.settings.balanca))?Number(state.settings.balanca):4800;
  await port.open({baudRate,dataBits:8,stopBits:1,parity:'none',flowControl:'none'});
  serialPort=port;serialStatus='Conectada · aguardando quadro ASCII estável';scaleSample=null;render();message('Porta aberta para protocolo de teste ST,NT, peso líquido kg. Homologação física pendente.');
  const gen=++serialGeneration,reader=port.readable.getReader();serialReader=reader;const decoder=new TextDecoder();let buf='';
  try{while(gen===serialGeneration){const {value,done}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});const lines=buf.split(/[\r\n]+/);buf=lines.pop()||'';if(buf.length>256){buf='';scaleSample=null;}for(const line of lines){const kg=D.parseScaleFrame(line);scaleSample=kg===null?null:{kg,at:Date.now()};serialStatus=kg===null?'Quadro inválido ou peso instável':'Quadro estável recebido';paintScale()}}}
  catch(e){if(gen===serialGeneration){serialStatus='Falha na leitura';scaleSample=null;paintScale()}}
  finally{reader.releaseLock();if(serialReader===reader)serialReader=null;try{await port.close()}catch(e){}if(gen===serialGeneration){serialPort=null;scaleSample=null;serialStatus='Desconectada';render()}}
 }catch(e){message('Não foi possível conectar a balança: '+e.message,true);}
 finally{serialConnecting=false}
}
async function disconnectScale(){++serialGeneration;const port=serialPort,reader=serialReader;serialPort=null;scaleSample=null;serialStatus='Não conectada';try{if(reader)await reader.cancel()}catch(e){}try{if(port&&!reader)await port.close()}catch(e){}serialConnecting=false;render();}
function preservePDV(){if(tab==='pdv'&&!customerMode){search=$('scan')?.value??search;received=$('received')?.value??received;mixed=$('mixed')?.value??mixed;weight=$('weight')?.value??weight;}}
function updateTroco(){if(!$('troco'))return;const due=pay==='Misto'?D.money($('mixed')?.value||0):D.totals(t()).total;const val=D.money($('received')?.value||0);$('troco').textContent=val>=due?fmt(val-due):'Faltam '+fmt(due-val);}
const prodOptions=()=>state.products.filter(p=>p.active).map(p=>[p.id,p.name]);
function produtos(){const p=state.products.find(x=>x.id===editProduct)||{name:'',barcode:'',category:'Mercearia',brand:'',unit:'un',price:0,cost:0,promo:0,stock:0,min:0,ncm:''};return panel(editProduct?'Editar produto':'Cadastrar produto',form('product',inp('name','Nome',p.name,'text','required')+inp('barcode','Código de barras',p.barcode,'text','required')+inp('category','Categoria',p.category)+inp('brand','Marca / fornecedor',p.brand)+sel('unit','Unidade',[['un','Unidade'],['kg','Quilo'],['cx','Caixa'],['pct','Pacote']],p.unit)+inp('price','Preço de venda (R$)',br(p.price),'number','min=".01" step=".01" required')+inp('promo','Preço promocional (R$)',br(p.promo),'number','min="0" step=".01"')+inp('cost','Custo interno (R$)',br(p.cost),'number','min="0" step=".01"')+inp('stock',editProduct?'Estoque atual (use Estoque para alterar)':'Estoque inicial',p.stock,'number','min="0" step=".001" '+(editProduct?'readonly':''))+inp('min','Estoque mínimo',p.min,'number','min="0" step=".001"')+inp('ncm','NCM (referência)',p.ncm), 'Salvar produto')+(editProduct?btn('Cancelar edição','newProduct') :''))+panel('Produtos cadastrados',table(['Nome','Código','Preço','Promoção','Estoque','Ação'],state.products.map(p=>[esc(p.name),esc(p.barcode),fmt(p.price),p.promo?fmt(p.promo):'—',n(p.stock)+' '+esc(p.unit),btn('Editar','editProduct',p.id)+btn(p.active?'Inativar':'Reativar','productActive',p.id,p.active?'danger':'primary')])))}
function salesTable(vs,actions){return table(['Venda','Data','Caixa','Operador','Pagamento','Total','Situação',...(actions?['Ações']:[])],vs.map(v=>[esc(v.id),dt(v.at),esc(v.tid),esc(v.operator),esc(v.payments.map(p=>p.method).join(' + ')),fmt(v.total),v.voided?'Estornada':'Concluída',...(actions?[btn('Imprimir','print',v.id)+(isManager()&&!v.voided?btn('Estornar','void',v.id,'danger'):'')]:[])]))}
function caixa(){const x=t();if(stationMode)return stationCash(x);return (isManager()?panel('Caixas simultâneos',terminalCards()):'')+'<div class="cards">'+kpi('Fundo inicial',fmt(x.opening))+kpi('Espécie esperada',fmt(D.expectedCash(state,x)))+kpi('Vendas do turno',state.sales.filter(v=>v.session===x.session&&!v.voided).length)+'</div>'+ (isManager()?(x.open?panel('Fechar caixa',form('close',inp('counted','Dinheiro contado (R$)',br(D.expectedCash(state,x)),'number','min="0" step=".01" required'),'Fechar caixa')):panel('Abrir caixa',form('open',inp('opening','Fundo de troco (R$)',100,'number','min="0" step=".01" required'),'Abrir caixa')))+panel('Sangria e suprimento',form('cashmove',sel('kind','Tipo',[['Sangria','Sangria'],['Suprimento','Suprimento']],'Sangria')+inp('amount','Valor (R$)','','number','min=".01" step=".01" required')+inp('note','Motivo','','text','required'),'Registrar')):'')+panel('Vendas do caixa',salesTable(state.sales.filter(v=>v.tid===tid),true))+panel('Movimentos de caixa',table(['Data','Tipo','Valor','Motivo'],state.cashMovements.filter(m=>m.tid===tid).map(m=>[dt(m.at),esc(m.kind),fmt(m.amount),esc(m.note)])))+panel('Histórico de fechamentos',table(['Data','Operador','Esperado','Contado','Diferença'],state.closures.filter(m=>m.tid===tid).map(m=>[dt(m.at),esc(m.operator),fmt(m.expected),fmt(m.counted),fmt(m.difference)])))}
function recebimento(){return xmlImportPanel()+panel('Dados do recebimento','<div class="grid"><label>Fornecedor<select id="receiptSupplier">'+opt([['','Selecione'],...state.suppliers.map(f=>[f.id,f.name])],receiptSupplier)+'</select></label><label>Número da nota (simulado)<input id="receiptNF" value="'+esc(receiptNF)+'"></label></div>'+form('receiptItem',sel('pid','Produto',prodOptions(),'')+inp('qty','Quantidade',1,'number','min=".001" step=".001" required')+inp('cost','Novo custo (R$; opcional)',0,'number','min="0" step=".01"')+inp('lot','Lote')+inp('expiry','Validade','','date'),'Adicionar item'))+panel('Itens recebidos',table(['Produto','Qtd','Custo','Lote','Validade','Ação'],receiving.map((i,k)=>[esc(state.products.find(p=>p.id===i.pid)?.name),n(i.qty),fmt(i.cost),esc(i.lot),esc(i.expiry),btn('Remover','removeReceipt',String(k),'danger',!!xmlKey)]))+receiptFinance()+btn('Finalizar recebimento','receive','','green',!receiving.length||!!xmlPending.length))+panel('Histórico de recebimentos',table(['Data','Fornecedor','Nota','Itens'],state.receipts.map(r=>[dt(r.at),esc(state.suppliers.find(f=>f.id===r.supplier)?.name),esc(r.nf),String(r.items.length)])))}
function estoque(){return panel('Registrar movimentação',form('stock',sel('pid','Produto',prodOptions(),'')+sel('kind','Tipo',[['Entrada','Entrada'],['Saída','Saída'],['Perda','Perda / quebra'],['Inventário','Inventário (estoque contado)']],'Entrada')+inp('amount','Quantidade',1,'number','min="0" step=".001" required')+sel('supplier','Fornecedor',[['','Nenhum'],...state.suppliers.map(f=>[f.id,f.name])],'')+inp('lot','Lote')+inp('expiry','Validade','','date')+inp('note','Observação'),'Registrar movimentação'))+panel('Posição de estoque',table(['Produto','Estoque','Reserva nos caixas','Disponível','Mínimo'],state.products.map(p=>[esc(p.name),n(p.stock),n(p.stock-D.available(state,p.id,'0')),n(D.available(state,p.id,'0')),n(p.min)])))+panel('Lotes e validade',table(['Produto','Lote','Validade','Saldo'],state.lots.map(l=>[esc(l.product),esc(l.lot),esc(l.expiry),l.legacy?'Histórico':n(l.balance)]))+btn('Gerir validade e descarte','nav','validade','primary'))+panel('Fornecedores',partyForm('suppliers')+table(['Nome','Telefone','Ação'],state.suppliers.map(f=>[esc(f.name),esc(f.phone),btn('Editar','editSupplier',f.id)])))+panel('Movimentações',table(['Data','Produto','Tipo','Quantidade','Referência'],state.movements.map(m=>[dt(m.at),esc(m.product),esc(m.kind),n(m.delta),esc(m.ref||m.note)])))}
function partyForm(type){const p=partyType===type?state[type].find(x=>x.id===editParty):null;return form(type,inp('name','Nome',p?.name,'text','required')+inp('phone','Telefone fictício',p?.phone)+(type==='clients'?inp('cpf','CPF fictício (opcional)',p?.cpf)+inp('code','Código do cartão / cliente',p?.code):''),'Salvar '+(type==='clients'?'cliente':'fornecedor'))}
function clientes(){const credits=state.sales.filter(v=>!v.voided&&v.payments.some(p=>p.method==='A Receber'));return panel('Cadastrar cliente',partyForm('clients'))+panel('Clientes cadastrados',table(['Nome','Telefone','Código','Ações'],state.clients.map(c=>[esc(c.name),esc(c.phone),esc(c.code),btn('Editar','editClient',c.id)])))+panel('Contas a receber',table(['Venda','Cliente','Valor','Situação','Ação'],credits.map(v=>[esc(v.id),esc(state.clients.find(c=>c.id===v.client)?.name),fmt(v.payments.filter(p=>p.method==='A Receber').reduce((n,p)=>n+p.value,0)),v.creditPaid?'Liquidada':'Em aberto',v.creditPaid?'—':btn('Dar baixa em dinheiro','payCredit',v.id,'primary')])))}
function selectedSales(){return state.sales.filter(v=>!v.voided&&(!dateStart||v.at.slice(0,10)>=dateStart)&&(!dateEnd||v.at.slice(0,10)<=dateEnd))}
function relatorios(){const sales=selectedSales(),sum=sales.reduce((a,v)=>a+v.total,0),cost=sales.reduce((a,v)=>a+v.items.reduce((b,i)=>b+Math.round(i.cost*i.qty),0),0),payMap={},cats={},products={};for(const v of sales){for(const p of v.payments)payMap[p.method]=(payMap[p.method]||0)+p.value;for(const i of v.items){cats[i.category]=(cats[i.category]||0)+Math.round(i.price*i.qty);products[i.name]=(products[i.name]||0)+i.qty;}}
const refunds=state.returns.filter(r=>r.kind==='Cliente'&&(!dateStart||r.at.slice(0,10)>=dateStart)&&(!dateEnd||r.at.slice(0,10)<=dateEnd)),refunded=refunds.reduce((a,r)=>a+r.total,0),restored=refunds.filter(r=>r.condition==='Revenda').reduce((a,r)=>a+r.cost,0);return panel('Período',form('reports',inp('start','De',dateStart,'date')+inp('end','Até',dateEnd,'date'),'Filtrar')+'<div class="actions">'+btn('Exportar CSV (Excel)','csv')+btn('Imprimir / PDF','reportPrint')+'</div>')+'<div class="cards">'+kpi('Faturamento bruto',fmt(sum))+kpi('Devoluções',fmt(refunded))+kpi('Vendas líquidas',fmt(sum-refunded))+kpi('Custo estimado',fmt(cost-restored))+kpi('Lucro bruto estimado',fmt(sum-refunded-cost+restored))+'</div><div class="split">'+panel('Formas de pagamento',table(['Meio','Valor'],Object.entries(payMap).map(([k,v])=>[esc(k),fmt(v)])))+panel('Categorias (bruto antes de desconto)',table(['Categoria','Valor'],Object.entries(cats).map(([k,v])=>[esc(k),fmt(v)])))+panel('Produtos vendidos',table(['Produto','Quantidade'],Object.entries(products).map(([k,v])=>[esc(k),n(v)])))+panel('Estoque valorizado a custo',table(['Produto','Valor'],state.products.map(p=>[esc(p.name),fmt(Math.round(p.stock*p.cost))])))+'</div>'+panel('Vendas no período',salesTable(sales,false))+panel('Auditoria',table(['Data','Ação','Responsável','Detalhes'],state.audit.map(a=>[dt(a.at),esc(a.action),esc(a.user),esc([a.terminal?'Caixa '+a.terminal:'',a.product,a.quantity,a.value!==undefined?fmt(a.value):'',a.ref].filter(x=>x!==undefined&&x!=='').join(' · '))])))}
function config(){const x=state.settings;return panel('Dados do estabelecimento (fictícios)',form('settings',inp('name','Nome',x.name,'text','required')+inp('cnpj','CNPJ',x.cnpj)+inp('phone','Telefone',x.phone)+inp('address','Endereço',x.address)+inp('fiscal','Referência fiscal',x.fiscal)+sel('cupom','Largura do cupom',[['58','58 mm'],['80','80 mm']],x.cupom)+sel('balanca','Balança / velocidade',[['4800','4800'],['9600','9600'],['2400','2400']],x.balanca)+sel('fiado','Habilitar fiado para teste',[['false','Não'],['true','Sim']],String(x.fiado))+inp('loyaltyMin','Fidelidade: mínimo mensal (R$)',br(x.loyaltyMin),'number','min="0" step=".01"')+inp('loyaltyPercent','Fidelidade: percentual de referência',x.loyaltyPercent,'number','min="0" max="100" step=".01"'),'Salvar configurações')+'<p class="quiet">Configurações fiscais, fidelidade e periféricos são referências de teste; emissão fiscal, concessão automática e hardware não integrados.</p>')+panel('Operadores e terminais',table(['Usuário','Perfil','Terminal'],state.users.map(u=>[esc(u.name),u.role==='manager'?'Gerente / responsável':'Operador',esc(state.terminals.find(t=>t.operator===u.id)?.id||'Todos')]))+'<p>Perfis simulados. Os três operadores já estão vinculados aos caixas 01, 02 e 03. A autenticação e senhas reais ficam para o backend.</p>'+state.users.filter(u=>u.role==='operator').map(u=>'<form data-form="operator" class="actions"><input type="hidden" name="target" value="'+esc(u.id)+'">'+inp('name','Nome do operador',u.name,'text','required')+sel('active','Situação',[['true','Ativo'],['false','Inativo']],String(u.active))+'<button type="submit">Salvar</button></form>').join(''))+panel('Licença de homologação','<span class="chip open">Teste local ativo</span><p>Sem cobrança, bloqueio comercial ou integração de licenças reais.</p>')+panel('Estações de caixa dedicadas','<p>Abra um terminal com login individual ou prepare a inicialização no Windows.</p><div class="actions">'+state.terminals.map(t=>btn('Abrir estação '+t.id.padStart(2,'0'),'window',t.id,'primary')).join('')+'</div><p><a href="windows/Configurar-PDV-Estacao.ps1" download>Baixar configurador Windows (.ps1)</a> · <a href="windows/LEIA-ME.txt" target="_blank" rel="noopener">Instruções de instalação</a></p><p class="quiet">A configuração não foi instalada neste computador. Modo aplicativo do Edge, não quiosque restritivo.</p>')+panel('Base de apresentação','<p>Restaurar os dados fictícios originais não interfere em nenhuma versão anterior.</p>'+btn('Restaurar dados demonstrativos','resetDemo','','danger'))}
function renderCustomer(){const x=D.terminal(state,params.get('cliente'));$('shell').hidden=true;$('customer').hidden=false;$('customer').className='customer';document.title='Monitor do cliente — '+cashLabel(x);const tot=D.totals(x),last=x.cart.find(i=>i.pid===x.last),receipt=!x.cart.length&&x.displayReceipt&&Date.now()-Date.parse(x.displayReceipt.at)<9000?x.displayReceipt:null;$('customer').innerHTML='<div class="customer-brand"><img src="assets/interliga-tecnologia-logo.png" alt="Interliga Tecnologia"><h1>PDV Mercado · '+cashLabel(x)+'</h1></div><div class="muted">ACOMPANHE SUA COMPRA</div><div class="last">'+(receipt?'Compra concluída':last?esc(last.name)+' · '+fmt(Math.round(last.price*last.qty)):'Aguardando compra')+'</div>'+x.cart.map(i=>'<div class="line"><span>'+n(i.qty)+' × '+esc(i.name)+'</span><strong>'+fmt(Math.round(i.price*i.qty))+'</strong></div>').join('')+'<div class="line"><span>Desconto</span>'+fmt(tot.discount)+'</div><div class="total"><small>TOTAL A PAGAR</small><strong>'+fmt(receipt?receipt.total:tot.total)+'</strong></div>'+(receipt&&receipt.received?'<div class="line"><span>Recebido</span>'+fmt(receipt.received)+'</div><div class="line"><span>Troco</span>'+fmt(receipt.change)+'</div>':'')+'<div class="muted">'+(x.cart.length?'Confira os produtos e valores.':receipt?'Obrigado pela preferência!':'Aguardando atendimento.')+'</div>'}
function changeTerminal(next){if(stationMode)return;pendingWeight='';scaleSample=null;lookup=false;quantity='1';if(!isManager()&&next!==t().id)return;tid=String(next);tab='pdv';pay='PIX';search='';weight='';received='';mixed='';lastSale=null;render();$('scan')?.focus();}
function openWindow(next,customer=false){if(!customer&&!isManager())return;const u=new URL(location.href);u.search='';if(customer)u.searchParams.set('cliente',next);else{u.searchParams.set('estacao',next);}const w=window.open(u.href,'_blank','noopener');message('Janela solicitada. Se não abrir, permita pop-ups.');}
function printSale(v){if(!v)return;const popup=window.open('','_blank','width=580,height=700');if(!popup){message('Permita pop-ups para imprimir.',true);return;}const d=popup.document;d.title='Comprovante simulado';d.body.style.fontFamily='monospace';d.body.style.padding='18px';const logo=d.createElement('img');logo.src=new URL('assets/interliga-tecnologia-logo.png',location.href).href;logo.alt='Interliga Tecnologia';logo.style.width='95px';logo.style.display='block';d.body.append(logo);const pre=d.createElement('pre');pre.style.whiteSpace='pre-wrap';pre.textContent=state.settings.name+'\nCOMPROVANTE SIMULADO — SEM VALOR FISCAL\n'+v.id+' · Caixa '+v.tid+' · '+dt(v.at)+'\n'+v.items.map(i=>i.qty+' × '+i.name+'  '+fmt(Math.round(i.price*i.qty))).join('\n')+'\nSubtotal '+fmt(v.subtotal)+'\nDesconto '+fmt(v.discount)+'\nTOTAL '+fmt(v.total)+'\n'+v.payments.map(p=>p.method+' '+fmt(p.value)).join('\n')+'\nTroco '+fmt(v.change)+(v.voided?'\nESTORNADA':'');d.body.append(pre);popup.print();}
function exportCSV(){const s=selectedSales(),rows=[['Venda','Data','Caixa','Operador','Pagamento','Total (R$)'],...s.map(v=>[v.id,v.at,v.tid,v.operator,v.payments.map(p=>p.method).join('+'),br(v.total).toFixed(2).replace('.',',')])];const safe=v=>{let x=String(v);if(/^[=+\-@]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(safe).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='PDV-relatorio-simulado.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),500)}
async function clickAction(a,k){
 if(stationMode){
  if(!stationAuth)return;
  if(a==='stationLock'){await lockStation('Sessão bloqueada. Informe sua senha.');return;}
  if(a==='fullscreen'){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){message('Não foi possível usar tela cheia neste navegador.',true)}return;}
  if(!['nav','customer','add','plus','minus','cancel','pay','hold','resume','cancelHold','settle','print','lookup','scanSubmit','confirmWeight','cancelWeight','useScale','scaleConnect','details'].includes(a))return;
  if(a==='nav'&&!['pdv','caixa'].includes(k))return;
  if(a==='customer')k=stationId;
 }
 preservePDV();
 if(a==='nav'){tab=k;editProduct='';editParty='';pendingWeight='';scaleSample=null;search='';lookup=false;render();if(tab==='pdv')$('scan')?.focus();return}
 if(a==='terminal'){changeTerminal(k);return}if(a==='window'){openWindow(k);return}if(a==='customer'){openWindow(k,true);return}
 if(a==='scanSubmit')return submitScan();
 if(a==='lookup'){lookup=true;$('scan')?.focus();message('Digite nome ou código para localizar o produto.');filterProducts();return}
 if(a==='confirmWeight')return confirmWeight();
 if(a==='useScale')return confirmWeight(true);
 if(a==='cancelWeight'){pendingWeight='';weight='';scaleSample=null;render();$('scan')?.focus();return}
 if(a==='scaleConnect'){if(serialPort)return disconnectScale();return connectScale();}
 if(a==='details'){details=!details;render();return}
 if(a==='add')return addProduct(k);
 if(a==='plus'){const p=D.product(state,k);return act('add',{pid:k,amount:p.unit==='kg'?.1:1})}
 if(a==='minus'){const p=D.product(state,k);return act('cancel',{pid:k,amount:p.unit==='kg'?.1:1})}
 if(a==='cancel')return act('cancel',{pid:k});
 if(a==='pay'){pay=k;render();return}
 if(a==='hold'){if(pendingWeight){message('Finalize ou cancele a pesagem.',true);return}return act('hold');}if(a==='resume')return act('resume',{holdId:k});if(a==='cancelHold')return act('cancelHold',{holdId:k});
 if(a==='settle'){if(pendingWeight){message('Finalize ou cancele a pesagem.',true);return}const total=D.totals(t()).total;let payments=[];const amount=D.money(mixed||0);
  if(total>0){if(pay==='Misto'){if(!(amount>0&&amount<total)){message('Informe a parte em dinheiro, maior que zero e menor que o total.',true);return}payments=[{method:'Dinheiro',value:amount},{method:mixedKind,value:total-amount}]}else payments=[{method:pay,value:total}];}
  return act('settle',{payments,received:D.money(received||0),nonce:crypto.randomUUID()});
 }
 if(a==='print')return printSale(state.sales.find(v=>v.id===k));
 if(a==='void'){if(confirm('Estornar venda '+k+'? O estoque será devolvido.'))return act('voidSale',{saleId:k});return;}
 if(a==='productActive'){const p=D.product(state,k);return act('productActive',{pid:k,active:!p.active})}
 if(a==='editProduct'){editProduct=k;render();return}if(a==='newProduct'){editProduct='';render();return}
 if(a==='editClient'||a==='editSupplier'){editParty=k;partyType=a==='editClient'?'clients':'suppliers';render();return}
 if(a==='removeReceipt'){if(xmlKey){message('Para alterar uma nota importada, limpe a importação e confira novamente.',true);return}receiving.splice(Number(k),1);render();return}
 if(a==='receive'){const result=await act('receive',{supplier:receiptSupplier,nf:receiptNF,items:receiving,documentKey:xmlKey,payable:receiptPayable,due:receiptDue,invoiceTotal:D.money($('receiptTotal')?.value||0)});if(result){resetXML();render()}return}
 if(a==='sampleXML'){parseInvoice(sampleInvoice());return}
 if(a==='clearXML'){resetXML();render();return}
 if(a==='acceptXML'){if(xmlPending.some(i=>!i.pid)){message('Vincule todos os produtos.',true);return}receiving=xmlPending.map(i=>({...i}));xmlPending=[];render();return}
 if(a==='priceEdit'){pricePid=k;render();return}
 if(a==='calcPrice'){const f=document.querySelector('[data-form=pricing]');const cost=D.money(f.elements.cost.value),target=Number(f.elements.target.value);const price=D.suggested(cost,target);f.elements.price.value=br(price).toFixed(2);$('priceCalc').textContent='Preço sugerido: '+fmt(price)+' · margem '+D.margin(price,cost).toFixed(2)+'%';return}

 if(a==='payCredit')return act('payCredit',{saleId:k});
 if(a==='resetDemo'){if(!isManager()||!confirm('Restaurar somente os dados fictícios desta demonstração? As vendas simuladas feitas nesta apresentação serão substituídas.'))return;if(!navigator.locks){message('Bloqueio entre caixas indisponível.',true);return;}await navigator.locks.request(LOCK,()=>{state=D.presentationSeed();localStorage.setItem(KEY,JSON.stringify(state));});tab='dashboard';render();message('Dados de demonstração restaurados.');return;}
 if(a==='csv')return exportCSV();if(a==='reportPrint')return window.print();
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b&&!b.disabled)clickAction(b.dataset.act,b.dataset.id).catch(err=>message(err.message,true))});
document.addEventListener('input',e=>{const id=e.target.id;if(id==='scan'){search=e.target.value;filterProducts()}else if(id==='received'){received=e.target.value;updateTroco()}else if(id==='mixed'){mixed=e.target.value;updateTroco()}else if(id==='scanQty')quantity=e.target.value;else if(id==='weight')weight=e.target.value;else if(id==='receiptNF')receiptNF=e.target.value;else if(id==='receiptTotal')xmlTotal=D.money(e.target.value);});
document.addEventListener('change',e=>{const id=e.target.id,v=e.target.value;if(id==='perfil'){if(stationMode)return;pendingWeight='';scaleSample=null;lookup=false;quantity='1';uid=v;if(!isManager()){tid=state.terminals.find(t=>t.operator===uid)?.id||tid;tab='pdv';}pay='PIX';received='';mixed='';search='';weight='';render();}
 else if(id==='terminal')changeTerminal(v);else if(id==='scale'){scale=v;document.documentElement.style.setProperty('--scale',v);}else if(id==='cartClient')act('client',{client:v});else if(id==='mixedKind')mixedKind=v;else if(id==='receiptSupplier')receiptSupplier=v;else if(id==='receiptPayable')receiptPayable=v==='true';else if(id==='receiptDue')receiptDue=v;else if(id==='returnSale'){returnSale=v;render()}else if(id==='pricePid'){pricePid=v;render()}else if(e.target.dataset.import!==undefined){xmlPending[Number(e.target.dataset.import)].pid=v;}else if(id==='nfxml'){const file=e.target.files[0];if(file){if(file.size>3000000){message('Arquivo excede 3 MB.',true);return}file.text().then(parseInvoice).catch(err=>message(err.message,true));}}});
document.addEventListener('keydown',e=>{if(customerMode||stationMode&&!stationAuth||tab!=='pdv')return;
 if(e.key==='F2'){e.preventDefault();$('scan')?.focus();$('scan')?.select?.()}
 if(e.key==='F3'){e.preventDefault();clickAction('lookup')}
 if(e.key==='F4'){e.preventDefault();if(pendingWeight)$('weight')?.focus();else message('Leia o código do produto pesável primeiro.')}
 if(e.key==='F9'){e.preventDefault();document.querySelector('[data-act=settle]')?.focus()}
 if(e.key==='Enter'&&e.target.id==='scan'){e.preventDefault();submitScan()}
 if(e.key==='Enter'&&e.target.id==='weight'){e.preventDefault();confirmWeight()}
});
document.addEventListener('submit',async e=>{const f=e.target;if(!f.dataset.form)return;e.preventDefault();const o=Object.fromEntries(new FormData(f)),kind=f.dataset.form;
 try{
  if(kind==='stationLogin'){await loginStation(o);return;}
  if(stationMode){
   if(!stationAuth)return;
   if(kind==='stationOpen'){if(await act('stationOpen',{opening:D.money(o.opening)})){tab='pdv';render()}return;}
   if(kind==='stationClose'){if(await act('stationClose',{counted:D.money(o.counted)}))await lockStation('Turno encerrado. Identifique-se para abrir outro.');return;}
   if(kind!=='discount')return;
  }
  if(kind==='product'){const r={id:editProduct,name:o.name,barcode:o.barcode,category:o.category,brand:o.brand,unit:o.unit,price:D.money(o.price),promo:D.money(o.promo||0),cost:D.money(o.cost||0),stock:D.qty(o.stock),min:D.qty(o.min),ncm:o.ncm};if(await act('saveProduct',{record:r})){editProduct='';render()}}
  else if(kind==='pricing')await act('pricing',{pid:pricePid,cost:D.money(o.cost),price:D.money(o.price),promo:D.money(o.promo),start:o.start,end:o.end});
  else if(kind==='account')await act('account',{...o,amount:D.money(o.amount)});
  else if(kind==='accountPay')await act('accountPay',{...o,amount:D.money(o.amount)});
  else if(kind==='dispose')await act('dispose',{...o,amount:Number(o.amount)});
  else if(kind==='customerReturn')await act('customerReturn',{...o,saleId:returnSale,amount:Number(o.amount)});
  else if(kind==='supplierReturn')await act('supplierReturn',{...o,amount:Number(o.amount),credit:D.money(o.credit)});
  else if(kind==='discount')await act('discount',{value:D.money(o.value)});
  else if(kind==='open')await act('open',{opening:D.money(o.opening)});
  else if(kind==='close')await act('close',{counted:D.money(o.counted)});
  else if(kind==='cashmove')await act('cashMove',{kind:o.kind,amount:D.money(o.amount),note:o.note});
  else if(kind==='stock')await act('moveStock',{pid:o.pid,kind:o.kind,amount:Number(o.amount),note:o.note,lot:o.lot,expiry:o.expiry,supplier:o.supplier});
  else if(kind==='receiptItem'){if(xmlKey){message('Finalize ou limpe a nota importada antes de lançar itens manualmente.',true);return}receiving.push({pid:o.pid,qty:Number(o.qty),cost:D.money(o.cost||0),lot:o.lot,expiry:o.expiry});render();}
  else if(kind==='suppliers'||kind==='clients'){if(await act('saveParty',{type:kind,record:{id:partyType===kind?editParty:'',...o}})){editParty='';render()}}
  else if(kind==='reports'){dateStart=o.start;dateEnd=o.end;render()}
  else if(kind==='operator')await act('renameOperator',{target:o.target,name:o.name,active:o.active==='true'});
  else if(kind==='settings')await act('settings',{record:{...o,fiado:o.fiado==='true',loyaltyMin:D.money(o.loyaltyMin),loyaltyPercent:Number(o.loyaltyPercent)}});
 }catch(e){message(e.message,true)}
});
const amountInput=(name,label,value='')=>inp(name,label,value,'number','min="0" step=".01" required');
const dateInput=(name,label,value=D.today())=>inp(name,label,value,'date','required');
const supplierOpts=()=>[['','Selecione'],...state.suppliers.map(x=>[x.id,x.name])];
const partyName=id=>state.suppliers.find(x=>x.id===id)?.name||state.clients.find(x=>x.id===id)?.name||id||'—';
const lotOpts=()=>[['','Automático / sem lote específico'],...state.lots.filter(l=>!l.legacy&&l.balance>0).map(l=>[l.id,l.product+' · '+l.lot+' · '+n(l.balance)])];
const expiryStatus=l=>l.legacy?'Histórico':!l.balance?'Esgotado':D.expired(l)?'Vencido':l.expiry&&l.expiry<=new Date(Date.now()+7*86400000).toISOString().slice(0,10)?'Vence em breve':'Regular';
const tagStatus=s=>'<span class="chip '+(['Vencido','Vencida'].includes(s)?'alert':['Vence em breve','Em aberto'].includes(s)?'warn':s==='Liquidada'||s==='Regular'?'open':'')+'">'+esc(s)+'</span>';
function validade(){
 const lots=state.lots.filter(l=>!l.legacy&&l.balance>0),bad=lots.filter(l=>D.expired(l)),soon=lots.filter(l=>expiryStatus(l)==='Vence em breve');
 return '<div class="cards">'+kpi('Lotes ativos',lots.length)+kpi('Lotes vencidos',bad.length)+kpi('Vencem em 7 dias',soon.length)+kpi('Custo das perdas',fmt(D.finance(state).loss))+'</div>'+
 panel('Validade e saldo por lote',table(['Produto','Lote','Validade','Saldo','Situação'],state.lots.map(l=>[esc(l.product),esc(l.lot),esc(l.expiry||'Não informada'),l.legacy?'Histórico — saldo não rastreado':n(l.balance),tagStatus(expiryStatus(l))]))+'<p class="quiet">Lotes vencidos ficam indisponíveis para venda. Nas saídas, os lotes válidos de vencimento mais próximo são consumidos primeiro. Mercadoria sem lote permanece não rastreada.</p>')+
 panel('Registrar descarte',form('dispose',sel('pid','Produto',prodOptions(),'')+sel('lotId','Lote específico',lotOpts(),'')+inp('amount','Quantidade',1,'number','min=".001" step=".001" required')+sel('reason','Motivo',['Vencimento','Avaria','Quebra','Deterioração','Outro'].map(x=>[x,x]),'Vencimento')+inp('note','Observação'),'Registrar descarte e baixar estoque'))+
 panel('Histórico de perdas e descartes',table(['Data','Produto','Quantidade','Motivo','Custo'],state.disposals.map(x=>[dt(x.at),esc(x.product),n(x.qty),esc(x.reason),fmt(x.cost)])));
}
function financeiro(){
 const f=D.finance(state),accounts=state.accounts,overdue=accounts.filter(a=>a.paid<a.amount&&a.due<D.today()).reduce((n,a)=>n+a.amount-a.paid,0);
 return '<div class="cards">'+kpi('Vendas líquidas',fmt(f.net))+kpi('Contas a pagar',fmt(f.pendingPay))+kpi('Contas a receber',fmt(f.pendingReceive))+kpi('Títulos vencidos',fmt(overdue))+kpi('Lucro bruto estimado',fmt(f.net-f.cost))+'</div>'+
 panel('Lançar conta / despesa / receita',form('account',sel('kind','Tipo',[['Pagar','Conta a pagar / despesa'],['Receber','Conta a receber / receita']],'Pagar')+inp('description','Descrição','','text','required')+sel('party','Fornecedor ou cliente',[['','Não vinculado'],...state.suppliers.map(x=>[x.id,x.name]),...state.clients.map(x=>[x.id,x.name])],'')+inp('category','Categoria','Despesa operacional')+amountInput('amount','Valor (R$)')+dateInput('due','Vencimento'),'Lançar título'))+
 panel('Contas e vencimentos',table(['Descrição','Tipo','Pessoa','Vencimento','Valor','Saldo','Situação'],accounts.map(a=>[esc(a.description),esc(a.kind),esc(partyName(a.party)),esc(a.due),fmt(a.amount),fmt(a.amount-a.paid),tagStatus(a.paid===a.amount?'Liquidada':a.due<D.today()?'Vencida':'Em aberto')])))+
 panel('Registrar pagamento ou recebimento',form('accountPay',sel('accountId','Título em aberto',[['','Selecione'],...accounts.filter(a=>a.paid<a.amount).map(a=>[a.id,a.kind+' · '+a.description+' · '+fmt(a.amount-a.paid)])],'')+amountInput('amount','Valor da baixa (R$)')+sel('method','Forma',['PIX','Dinheiro','Boleto','Transferência','Cartão'].map(x=>[x,x]),'PIX'),'Dar baixa'))+
 '<div class="split">'+panel('Resumo financeiro acumulado',table(['Indicador','Valor'],[['Vendas brutas',fmt(f.salesGross)],['Devoluções de clientes',fmt(f.refund)],['Vendas líquidas',fmt(f.net)],['Custo das mercadorias vendidas',fmt(f.cost)],['Lucro bruto estimado',fmt(f.net-f.cost)],['Perdas contabilizadas (custo)',fmt(f.loss)],['Títulos pagos',fmt(f.paid)],['Títulos recebidos',fmt(f.received)]]))+
 panel('Baixas financeiras',table(['Data','Título','Tipo','Valor','Meio'],accounts.flatMap(a=>a.payments.map(p=>[dt(p.at),esc(a.description),esc(a.kind),fmt(p.amount),esc(p.method)]))))+'</div><p class="quiet">Valores simulados. Contas financeiras são separadas do dinheiro físico dos caixas. Fiado do PDV é liquidado na aba Clientes. Cartões e Pix não estão conciliados com bancos.</p>';
}
let returnSale='',pricePid='';
function devolucoes(){
 const sales=state.sales.filter(v=>!v.voided),v=sales.find(x=>x.id===returnSale)||sales[0];returnSale=v?.id||'';
 return '<div class="cards">'+kpi('Devoluções de clientes',state.returns.filter(r=>r.kind==='Cliente').length)+kpi('Total reembolsado',fmt(D.finance(state).refund))+kpi('Devoluções fornecedor',state.returns.filter(r=>r.kind==='Fornecedor').length)+'</div>'+
 panel('Devolução de cliente','<label>Venda original<select id="returnSale">'+opt(sales.map(x=>[x.id,x.id+' · '+fmt(x.total)+' · Caixa '+x.tid]),returnSale)+'</select></label>'+ (v?form('customerReturn',sel('pid','Item da venda',v.items.map(i=>[i.pid,i.name+' · Vendido '+n(i.qty)+' '+i.unit]),'')+inp('amount','Quantidade',1,'number','min=".001" step=".001" required')+sel('condition','Destino',[['Revenda','Voltar ao estoque (vendável)'],['Descarte','Descarte (sem revenda)']],'Revenda')+sel('method','Reembolso',['Dinheiro','PIX','Cartão','Crédito loja'].map(x=>[x,x]),'PIX')+inp('reason','Motivo','','text','required'),'Registrar devolução e reembolso simulado'):'<p>Não há vendas concluídas.</p>')+'<p class="quiet">O valor é calculado proporcionalmente ao desconto da venda. O reembolso é apenas um registro, não um pagamento real. Confirme a condição sanitária e a validade antes de colocar em revenda. O retorno vendável entra sem vínculo de lote; cadastre o lote na conferência de estoque.</p>')+
 panel('Devolução para fornecedor',form('supplierReturn',sel('supplier','Fornecedor',supplierOpts(),'')+sel('pid','Produto',prodOptions(),'')+sel('lotId','Lote específico',lotOpts(),'')+inp('amount','Quantidade',1,'number','min=".001" step=".001" required')+inp('reason','Motivo','','text','required')+amountInput('credit','Crédito a receber (R$)',0),'Registrar saída e crédito'))+
 panel('Histórico de devoluções',table(['Data','Tipo','Produto','Quantidade','Referência','Destino / motivo','Valor'],state.returns.map(r=>[dt(r.at),esc(r.kind),esc(r.product),n(r.qty),esc(r.saleId||partyName(r.supplier)),esc((r.condition||'Fornecedor')+' · '+r.reason),fmt(r.total)])));
}
function precos(){
 const p=state.products.find(x=>x.id===pricePid)||state.products[0];pricePid=p?.id||'';
 return panel('Precificação de balcão e margem','<label>Produto<select id="pricePid">'+opt(prodOptions(),pricePid)+'</select></label>'+(p?form('pricing',amountInput('cost','Custo de aquisição (R$)',br(p.cost))+amountInput('price','Preço de balcão (R$)',br(p.price))+inp('target','Margem desejada (%)',Math.max(0,D.margin(p.price,p.cost)).toFixed(2),'number','min="0" max="99.99" step=".01"')+amountInput('promo','Preço promocional (R$; 0 desativa)',br(p.promo))+inp('start','Início da promoção',p.promoStart||'','date')+inp('end','Fim da promoção',p.promoEnd||'','date'),'Salvar preço e promoção')+'<div class="actions">'+btn('Calcular preço pela margem','calcPrice')+'<strong id="priceCalc">Margem atual: '+D.margin(p.price,p.cost).toFixed(2)+'%</strong></div>':'')+'<p class="quiet">Margem bruta = (preço − custo) ÷ preço. Não inclui impostos, despesas, perdas ou taxa de cartão. O preço promocional é aplicado automaticamente no PDV durante a vigência; carrinhos já iniciados preservam o preço registrado.</p>')+
 panel('Tabela comercial',table(['Produto','Custo','Balcão','Margem balcão','Promoção vigente','Margem efetiva','Ação'],state.products.map(p=>[esc(p.name),fmt(p.cost),fmt(p.price),D.margin(p.price,p.cost).toFixed(2)+'%',D.salePrice(p)!==p.price?fmt(D.salePrice(p)):'—',D.margin(D.salePrice(p),p.cost).toFixed(2)+'%',btn('Precificar','priceEdit',p.id)])));
}
let xmlKey='',xmlName='',xmlTotal=0,receiptPayable=false,receiptDue=D.today(),xmlPending=[];
function xmlImportPanel(){return panel('Importar nota fiscal XML','<label>Arquivo XML de NF-e (local)<input type="file" accept=".xml,text/xml,application/xml" id="nfxml"></label><div class="actions">'+btn('Carregar nota fictícia para teste','sampleXML')+(xmlKey?btn('Limpar importação','clearXML','','danger'):'')+'</div>'+(xmlKey?'<p><strong>Nota:</strong> '+esc(receiptNF)+' · '+esc(xmlName)+' · '+fmt(xmlTotal)+'</p><p class="quiet">Chave: '+esc(xmlKey)+'</p>':'')+(xmlPending.length?table(['Item XML','Qtd','Custo','Vincular produto'],xmlPending.map((i,k)=>[esc(i.name+' · '+i.barcode),n(i.qty)+' '+esc(i.unit||''),fmt(i.cost),'<select aria-label="Produto para '+esc(i.name)+'" data-import="'+k+'">'+opt([['','Selecione produto cadastrado'],...prodOptions()],i.pid)+'</select>']))+btn('Adicionar itens conferidos','acceptXML','','primary'):'')+'<p class="quiet">XML é lido no navegador; não consulta SEFAZ, não valida assinatura nem emite documento fiscal. Confira a unidade comercial e conversão de embalagem. Para notas com unidades incompatíveis ou vários lotes por item, lance manualmente por lote.</p>')}
function parseInvoice(source){
 if(source.length>3000000||/<!DOCTYPE|<!ENTITY/i.test(source))throw Error('XML muito grande ou estrutura não permitida.');
 const doc=new DOMParser().parseFromString(source,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('XML inválido.');
 const find=(el,tag)=>el?.getElementsByTagNameNS('*',tag)[0],val=(el,tag)=>find(el,tag)?.textContent.trim()||'';
 const inf=find(doc,'infNFe'),ide=find(inf,'ide'),emit=find(inf,'emit');if(!inf||!ide||!emit)throw Error('Arquivo não é uma NF-e.');
 const key=(inf.getAttribute('Id')||'').replace(/^NFe/,'');if(!/^\d{44}$/.test(key))throw Error('Chave de NF-e inválida.');if(state.receipts.some(r=>r.documentKey===key))throw Error('Nota já importada.');
 const list=[...inf.getElementsByTagNameNS('*','det')].map(det=>{const prod=find(det,'prod'),rastro=find(prod,'rastro');if(prod.getElementsByTagNameNS('*','rastro').length>1)throw Error('Nota com múltiplos lotes por item: faça lançamento manual por lote.');const barcode=val(prod,'cEAN'),code=val(prod,'cProd'),name=val(prod,'xProd'),qty=Number(val(prod,'qCom')),cost=D.money(val(prod,'vUnCom'));if(!name||!(qty>0)||!(cost>=0))throw Error('Item inválido no XML.');const p=state.products.find(p=>p.barcode===barcode||p.barcode===code);return {pid:p?.id||'',name,barcode:barcode||code,qty,cost,lot:val(rastro,'nLote'),expiry:val(rastro,'dVal'),unit:val(prod,'uCom')}});
 if(!list.length)throw Error('Nota sem itens.');const total=D.money(val(find(inf,'ICMSTot'),'vNF'));if(!(total>0))throw Error('Valor da nota inválido.');
 xmlKey=key;xmlName=val(emit,'xNome');xmlTotal=total;receiptNF=val(ide,'nNF');xmlPending=list;receiving=[];receiptPayable=true;receiptDue=val(find(inf,'dup'),'dVenc')||D.today();render();message('XML carregado. Confira produtos, fornecedor e valores.');
}
function sampleInvoice(){return '<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe29261212345678000190550010000012341000012345"><ide><nNF>1234</nNF></ide><emit><xNome>Distribuidora Exemplo (Teste)</xNome></emit><det nItem="1"><prod><cProd>789000000002</cProd><cEAN>789000000002</cEAN><xProd>Feijão 1 kg</xProd><qCom>10</qCom><vUnCom>4.70</vUnCom><rastro><nLote>XML-TESTE-01</nLote><dVal>'+new Date(Date.now()+60*86400000).toISOString().slice(0,10)+'</dVal></rastro></prod></det><det nItem="2"><prod><cProd>789000000006</cProd><cEAN>789000000006</cEAN><xProd>Leite 1 L</xProd><qCom>6</qCom><vUnCom>4.20</vUnCom></prod></det><total><ICMSTot><vNF>72.20</vNF></ICMSTot></total></infNFe></NFe></nfeProc>'}
function resetXML(){xmlKey='';xmlName='';xmlTotal=0;xmlPending=[];receiptPayable=false;receiptDue=D.today();receiptNF='';receiving=[];}
function receiptFinance(){return '<div class="grid"><label>Gerar conta a pagar<select id="receiptPayable">'+opt([['false','Não'],['true','Sim']],String(receiptPayable))+'</select></label><label>Vencimento<input id="receiptDue" type="date" value="'+esc(receiptDue)+'"></label><label>Valor total da nota (R$)<input id="receiptTotal" type="number" min="0" step=".01" value="'+br(xmlTotal||receiving.reduce((n,i)=>n+Math.round(i.qty*i.cost),0))+'"></label></div>'}

function renderStationLogin(){
 $('shell').hidden=true;$('customer').hidden=true;$('stationLogin').hidden=false;
 const assigned=state.users.find(u=>u.id===t().operator&&u.active),mgr=state.users.find(u=>u.role==='manager'&&u.active);
 const users=[...(assigned?[[assigned.id,assigned.name]]:[]),...(mgr?[[mgr.id,mgr.name+' / responsável']]:[])];
 $('stationLogin').innerHTML='<div class="station-card"><div class="station-brand"><img src="assets/interliga-tecnologia-logo.png" alt="Interliga Tecnologia"><div>INTERLIGA <b>PDV</b><small>Mercado · Estação dedicada</small></div></div><div class="station-badge">'+esc(stationId?cashLabel(t()):'Terminal inválido')+'</div><h1>Acesso ao caixa</h1><p>Identifique-se para iniciar ou continuar seu turno.</p>'+(stationText?'<div role="status" class="station-message">'+esc(stationText)+'</div>':'')+(stationId&&users.length?form('stationLogin',sel('operator','Operador',users,assigned?.id)+inp('password','Senha','','password','required autocomplete="off" inputmode="numeric" maxlength="6"'),'ENTRAR NO PDV'):'<p>Solicite a configuração do terminal ao administrador.</p>')+'<div class="station-test"><strong>Somente homologação</strong><br>Senha do operador: '+(assigned?.id.match(/^op[123]$/)?'10000'+assigned.id.slice(-1):'—')+' · Gerente: 900000<br>Não utilize credenciais ou dados reais.</div><p class="quiet">Ao sair ou recarregar, será necessário entrar novamente.</p></div>';
}
async function loginStation(o){
 if(!stationMode||!stationId||stationAuth||stationLoginBusy)return;
 if(Date.now()<stationWait){stationText='Muitas tentativas. Aguarde 30 segundos.';renderStationLogin();return}
 stationLoginBusy=true;
 try{if(!navigator.locks)throw Error('Bloqueio local indisponível.');
 await navigator.locks.request(LOCK,()=>{const fresh=read();const r=D.transaction(fresh,'stationLogin',{tid:stationId,uid:o.operator,password:o.password});localStorage.setItem(KEY,JSON.stringify(r.state));state=r.state;uid=r.result.uid;});
 stationAuth=true;stationLast=Date.now();stationAttempts=0;stationWait=0;stationText='';tid=stationId;tab=t().open?'pdv':'caixa';scale='1';render();$('scan')?.focus();message('Sessão iniciada. '+(t().open?'Turno em andamento.':'Abra o caixa para vender.'));
 }catch(e){stationAttempts++;if(stationAttempts>=5){stationWait=Date.now()+30000;stationAttempts=0;stationText='Muitas tentativas. Aguarde 30 segundos.';}else stationText=e.message;renderStationLogin()}finally{stationLoginBusy=false;}
}
async function lockStation(reason){
 if(!stationMode||!stationAuth)return;
 const actor=uid;stationAuth=false;uid='';pendingWeight='';scaleSample=null;lookup=false;quantity='1';search='';weight='';received='';mixed='';lastSale=null;stationText=reason;renderStationLogin();
 try{await navigator.locks.request(LOCK,()=>{const fresh=read();const r=D.transaction(fresh,'stationLogout',{tid:stationId,uid:actor});localStorage.setItem(KEY,JSON.stringify(r.state));state=r.state;});}catch(e){}
}
function stationCash(x){return '<div class="cards">'+kpi('Terminal',cashLabel(x))+kpi('Situação',x.open?'Aberto':'Fechado')+kpi('Vendas do turno',state.sales.filter(v=>v.session===x.session&&!v.voided).length)+'</div>'+(x.open?panel('Encerrar turno',form('stationClose',inp('counted','Dinheiro contado (R$)','','number','min="0" step=".01" required'),'Encerrar turno e sair')+'<p class="quiet">Conclua ou cancele as vendas pendentes antes de fechar.</p>'+btn('Voltar à venda','nav','pdv','primary')):panel('Abrir turno',form('stationOpen',inp('opening','Fundo de troco inicial (R$)',100,'number','min="0" step=".01" required'),'ABRIR CAIXA')));}
if(stationMode){for(const ev of ['pointerdown','keydown','input'])document.addEventListener(ev,()=>{if(stationAuth)stationLast=Date.now()});setInterval(()=>{if(stationAuth&&Date.now()-stationLast>=STATION_IDLE)lockStation('Bloqueio por inatividade. Informe sua senha.');},1000);window.addEventListener('online',()=>{if(stationAuth)message('Conexão restabelecida.')});window.addEventListener('offline',()=>{if(stationAuth)message('Internet indisponível. Base local de demonstração; não há pagamentos reais.',true)});}
if(!customerMode)setInterval(()=>{if(serialPort&&tab==='pdv'&&(!stationMode||stationAuth))paintScale()},500);
init();if(customerMode)setInterval(()=>{if(state)renderCustomer()},1000);
