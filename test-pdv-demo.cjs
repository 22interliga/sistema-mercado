const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('homologacao-pdv.html','utf8');
class El{
 constructor(tag='div'){this.tagName=tag;this.style={display:'',setProperty:(k,v)=>this.style[k]=v};this.children=[];this.listeners={};this.attrs={};this.dataset={};this.value='';this.textContent='';this.hidden=false;this.closed=false;}
 append(...xs){this.children.push(...xs);}
 replaceChildren(...xs){this.children=[...xs];this.textContent='';}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
 dispatchEvent(e){e.target=this;for(const fn of this.listeners[e.type]||[])fn(e);}
 focus(){}
 click(){this.onclick?.();this.dispatchEvent({type:'click',target:this,preventDefault(){}})}
}
function doc(){const map=new Map();const d={head:new El('head'),body:new El('body'),createElement:t=>{const e=new El(t);Object.defineProperty(e,'id',{get(){return this._id},set(v){this._id=v;map.set(v,this)}});return e;},getElementById:id=>map.get(id),querySelectorAll:()=>pay,addEventListener(){}};return d;}
const pay=['Dinheiro','PIX','Débito','Crédito','A Receber'].map(v=>{let e=new El('button');e.dataset.pay=v;return e});
const document=doc();for(const m of html.matchAll(/\bid="([^"]+)"/g)){const e=document.createElement('div');e.id=m[1];}document.getElementById('comandaPagamento').value='PIX';document.getElementById('comandaDesconto').value='0';
const win={document,addEventListener(){},open(){const w={document:doc(),closed:false,close(){this.closed=true},focus(){}};win.popup=w;return w;}};
let tick;const ctx=vm.createContext({document,window:win,console,Event:class{constructor(type){this.type=type}},setInterval:fn=>{tick=fn;return 1},clearInterval:()=>{tick=null}});
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],ctx);
const get=id=>document.getElementById(id);const run=s=>vm.runInContext(s,ctx);const norm=s=>s.replace(/\s/g,'');
const total=n=>assert.equal(norm(get('comandaTotal').textContent),norm(n));
total('R$ 0,00'); console.log('01 estado inicial');
run('selecionar(catalogo[0])');total('R$ 24,90');console.log('02 catálogo');
get('comandaCodigoBarras').value='789000000002';get('comandaCodigoBarras').dispatchEvent({type:'keydown',key:'Enter',preventDefault(){}});total('R$ 32,89');console.log('03 código de barras');
get('comandaItensLista').children[0].children[3].children[1].click();total('R$ 57,79');console.log('04 quantidade');
get('comandaDesconto').value='7.79';get('comandaDesconto').dispatchEvent({type:'input'});total('R$ 50,00');console.log('05 desconto');
get('pdvAbrirCliente').click();assert.equal(norm(win.popup.document.getElementById('total').textContent),'R$50,00');console.log('06 criação de display e total');
pay[0].click();get('pdvRecebido').value='60';get('pdvRecebido').dispatchEvent({type:'input'});assert.equal(norm(get('pdvTroco').textContent),'R$10,00');assert.match(win.popup.document.getElementById('troco').textContent,/10,00/);console.log('07 dinheiro e troco em ambos');
run('selecionar(catalogo[3])');total('R$ 54,59');assert.match(win.popup.document.getElementById('total').textContent,/54,59/);console.log('08 sincronização');
get('btnFinalizarVenda').click();total('R$ 0,00');assert.match(win.popup.document.getElementById('mensagem').textContent,/Obrigado/);console.log('09 conclusão simulada');
run('selecionar(catalogo[4])');get('comandaQtdInput').value='0.5';get('btnConfirmarPeso').click();total('R$ 2,75');console.log('10 peso');
get('pdvEscala').value='1.5';get('pdvEscala').dispatchEvent({type:'change'});assert.equal(get('screen-comanda').style['--pdv-scale'],'1.5');console.log('11 controle de escala');
win.popup.close();tick();assert.match(get('pdvClienteStatus').textContent,/fechado/);console.log('12 encerramento do display');
run('selecionar(catalogo[0])');total('R$ 27,65');
get('demoPerfil').value='operador';get('demoPerfil').dispatchEvent({type:'change'});
assert.equal(get('comandaItensLista').children[1].children[3].children[2].disabled,true);assert.equal(run('cancelarDemo(1,0)'),false);total('R$ 27,65');
assert.equal(run('cancelamentos.length'),0);console.log('13 operador não cancela');
get('demoPerfil').value='gerente';get('demoPerfil').dispatchEvent({type:'change'});assert.equal(get('comandaItensLista').children[1].children[3].children[2].disabled,false);
get('pdvAbrirCliente').click();
get('comandaItensLista').children[1].children[3].children[2].click();total('R$ 2,75');
assert.equal(norm(win.popup.document.getElementById('total').textContent),'R$2,75');
assert.equal(run('cancelamentos.length'),1);assert.equal(get('demoCancelCount').textContent,'1');console.log('14 gerente cancela imediatamente e monitor sincroniza');
get('comandaItensLista').children[0].children[3].children[0].click();total('R$ 0,00');assert.equal(run('cancelamentos.length'),2);assert.equal(run('cancelamentos[1].qtd'),0.5);assert.equal(run('cancelamentos[1].valor'),2.75);console.log('15 redução registra quantidade e valor');
