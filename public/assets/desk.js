const el = id => document.getElementById(id);
const lang = document.documentElement.lang;
const words = ({
 en:['Private support link','Save this link to read replies and continue your conversation.','Open request','Client','ARF Support','Open','In progress','Resolved','Your reply','Send reply','Refresh','Your support request','Request received','Working…'],
 pt:['Ligação privada de suporte','Guarde esta ligação para ler as respostas e continuar a conversa.','Abrir pedido','Cliente','Suporte ARF','Aberto','Em curso','Resolvido','A sua resposta','Enviar resposta','Actualizar','O seu pedido de suporte','Pedido recebido','A processar…'],
 fr:['Lien privé de suivi','Conservez ce lien pour lire les réponses et poursuivre la conversation.','Ouvrir la demande','Client','Assistance ARF','Ouvert','En cours','Résolu','Votre réponse','Envoyer','Actualiser','Votre demande','Demande reçue','En cours…'],
 sw:['Kiungo cha faragha','Hifadhi kiungo hiki ili kusoma majibu na kuendelea na mazungumzo.','Fungua ombi','Mteja','Usaidizi wa ARF','Wazi','Linaendelea','Limetatuliwa','Jibu lako','Tuma jibu','Onyesha upya','Ombi lako','Ombi limepokelewa','Subiri…']
})[lang] || [];
const states = ['Open','In progress','Resolved'];
function element(tag, text) { const node=document.createElement(tag);node.textContent=text;return node; }
async function api(action, data={}) {
 const response=await fetch('/api/support',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})});
 const value=await response.json().catch(()=>({error:'Support desk unavailable.'}));
 if(!response.ok) throw Object.assign(new Error(value.error),{status:response.status});
 return value;
}
const note=el('notice');
function busy(button, task) {
 return async event=>{
  event.preventDefault();button.disabled=true;note.textContent=words[13];
  try{await task();if(note.textContent===words[13])note.textContent='';}catch(error){note.textContent=error.message;}finally{button.disabled=false;}
 };
}
const intake=document.querySelector('form[data-intake]');
if(intake){
 intake.onsubmit=busy(intake.querySelector('button'),async()=>{
  const {id,key}=await api('create',Object.fromEntries(new FormData(intake)));
  const url=new URL('support.html',location.href);url.hash=id+'.'+key;
  const link=element('a',words[2]);link.href=url;link.className='btn btn-primary';
  const address=element('input','');address.value=url;address.readOnly=true;address.setAttribute('aria-label',words[0]);address.onclick=()=>address.select();
  const confirmation=element('div','');confirmation.append(element('h3',words[12]),element('p',words[1]),address,link);
  intake.replaceWith(confirmation);note.textContent=words[12];link.focus();
 });
}
const desk=el('desk');
if(desk){
 const admin=desk.dataset.mode==='admin';
 const [id,key]=location.hash.slice(1).split('.');
 let selected=admin?null:id,offset=0;
 const auth=el('auth'),inbox=el('inbox'),thread=el('thread');
 async function showThread(ticket){
  const data=await api('read',{id:ticket,key:admin?undefined:key});
  selected=ticket;thread.hidden=false;el('subject').textContent=data.interest;
  el('details').textContent=[data.name,data.company,admin&&data.email,admin&&data.phone,admin&&data.country].filter(Boolean).join(' · ');
  el('state').textContent=words[5+states.indexOf(data.status)];
  el('messages').replaceChildren(...data.messages.map(msg=>{
   const entry=element('article','');entry.className=msg.role==='Client'?'message':'message staff';
   entry.append(element('strong',msg.role==='Client'?words[3]:words[4]),element('small',new Date(msg.date).toLocaleString(lang)),element('p',msg.text));return entry;
  }));
  if(admin)el('status').value=data.status;
 }
 async function list(){
  const {items}=await api('list',{offset});
  auth.hidden=true;inbox.hidden=false;
  el('items').replaceChildren(...items.map(item=>{
   const button=element('button','');button.className='ticket';
   button.append(element('strong',item.company||item.name),element('span',item.interest),element('small',item.status));
   button.onclick=busy(button,async()=>{await showThread(item.id);thread.scrollIntoView({block:'start'});});return button;
  }));
  if(!items.length)el('items').append(element('p','No requests on this page.'));
  el('prev').hidden=offset===0;el('next').hidden=items.length<25;
 }
 el('reply').onsubmit=busy(el('send'),async()=>{
  await api('reply',{id:selected,key:admin?undefined:key,message:el('response').value});el('response').value='';await showThread(selected);if(admin)await list();
 });
 el('refresh').onclick=busy(el('refresh'),()=>showThread(selected));
 if(admin){
  auth.onsubmit=busy(el('signin'),async()=>{await api('login',{password:el('password').value});el('password').value='';await list();});
  el('logout').onclick=busy(el('logout'),async()=>{await api('logout');location.reload();});
  el('reload').onclick=busy(el('reload'),list);
  el('prev').onclick=busy(el('prev'),async()=>{offset=Math.max(0,offset-25);await list();});
  el('next').onclick=busy(el('next'),async()=>{offset+=25;await list();});
  el('save').onclick=busy(el('save'),async()=>{await api('status',{id:selected,status:el('status').value});await showThread(selected);await list();});
  list().catch(e=>{if(e.status!==401)note.textContent=e.message;});
 }else if(id&&key){showThread(id).catch(e=>note.textContent=e.message);}
 else note.textContent=words[0]+' — '+words[1];
}
