const assert=require('node:assert/strict'),D=require('./domain');let s=D.seed();const go=(a,x)=>{s=D.transaction(s,a,{uid:'gerente',...x}).state};const doc='12345678000100';
go('saveParty',{type:'suppliers',record:{name:'Fornecedor teste',cnpj:'12.345.678/0001-00',uf:'ba',contact:'Teste'}});
const f=s.suppliers.find(f=>f.cnpj===doc);assert(f&&f.uf==='BA');console.log('1 cadastro e normalização');
go('saveParty',{type:'suppliers',record:{id:f.id,name:'Fornecedor editado',cnpj:doc,uf:'BA'}});assert.equal(s.suppliers.find(x=>x.id===f.id).name,'Fornecedor editado');console.log('2 edição preserva identificador');
assert.throws(()=>go('saveParty',{type:'suppliers',record:{name:'Duplicado',cnpj:doc}}),/já cadastrado/);console.log('3 CNPJ duplicado recusado');
assert.throws(()=>go('saveParty',{type:'suppliers',record:{name:'Inválido',cnpj:'123'}}),/14 dígitos/);console.log('4 CNPJ incompleto recusado');
assert.throws(()=>go('saveParty',{uid:'op1',type:'suppliers',record:{name:'Sem acesso'}}));console.log('5 operador não cadastra fornecedor');
go('receive',{supplier:f.id,nf:'TESTE',items:[{pid:'1',qty:2,cost:1900}],payable:true,due:'2099-01-01',invoiceTotal:3800});assert.equal(s.receipts.at(-1).supplier,f.id);assert.equal(s.accounts.at(-1).party,f.id);console.log('6 recebimento e conta vinculados');
go('supplierReturn',{pid:'1',amount:1,reason:'Teste',supplier:f.id,credit:1900});assert(s.accounts.some(a=>a.party===f.id&&a.kind==='Receber'));console.log('7 devolução e crédito vinculados');
