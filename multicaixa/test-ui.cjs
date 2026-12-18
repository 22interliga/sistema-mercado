const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),D=require('./domain.js');
const app=fs.readFileSync('app.js','utf8'),elements={};let persisted=JSON.stringify(D.seed());
const el=id=>elements[id]??=( {textContent:'',innerHTML:'',value:'',hidden:false,disabled:false,className:'',style:{setProperty(){}},focus(){}} );
const document={getElementById:el,documentElement:{style:{setProperty(){}}},addEventListener(){},querySelector(){return null}};
const win={PDV:D,addEventListener(){}};const ctx=vm.createContext({window:win,document,URLSearchParams,URL,location:{search:'',href:'https://example.test/'},localStorage:{getItem(){return persisted},setItem(k,v){persisted=v}},navigator:{locks:{request(k,cb){return cb()}}},crypto:globalThis.crypto,console,setTimeout,clearTimeout,setInterval:()=>0,Date});
vm.runInContext(app,ctx);const run=s=>vm.runInContext(s,ctx);
const expected={dashboard:'Operação dos três caixas',pdv:'TOTAL A PAGAR',produtos:'Cadastrar produto',caixa:'Caixas simultâneos',recebimento:'Dados do recebimento',fornecedores:'Cadastrar fornecedor',estoque:'Registrar movimentação',clientes:'Contas a receber',relatorios:'Faturamento',config:'Operadores e terminais',validade:'Registrar descarte',devolucoes:'Devolução de cliente',precos:'Tabela comercial',financeiro:'Contas e vencimentos'};
for(const [tab,text] of Object.entries(expected)){run('tab='+JSON.stringify(tab)+';render()');assert.ok(el('view').innerHTML.includes(text),tab+' did not render');console.log('Renderização lógica:',tab)}
run("uid='op2';tid='2';tab='pdv';render()");assert(!el('nav').innerHTML.includes('Configurações'));assert(el('terminal').disabled);console.log('Perfis: operador restrito ao caixa');
run("uid='gerente';tab='dashboard';render()");for(const id of ['01','02','03'])assert(el('view').innerHTML.includes('Caixa '+id));console.log('Painel contém 3 caixas');
run("params.set('cliente','2');renderCustomer()");assert(el('customer').innerHTML.includes('Caixa 02'));assert(!el('customer').innerHTML.includes('Custo'));console.log('Monitor: somente informações públicas');
