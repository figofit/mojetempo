import {AREAS,OWNERS,spoluPreview} from '../../../collab.mjs';

// Kept outside the diary synchronizer and local backups. Only retain data while
// this account is viewing the private page, including its unsaved text.
export const canReadDigi=account=>account?.scope==='olda'&&account.diary?.id==='olda'&&
  account.diary.mode==='coach'&&account.user?.role==='admin'&&!!account.user.id;
const kinds={idea:'Nápad',task:'Úkol',info:'Info'};
const norm=s=>s.toLocaleLowerCase('cs').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const format=new Intl.DateTimeFormat('cs-CZ',{day:'numeric',month:'numeric',year:'numeric',timeZone:'Europe/Prague'});
const lock='<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>';
const pin='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m15 3 6 6-3 1-4 5v4l-9-9h4l5-4zM10 14l-7 7"/></svg>';
const page=`<header class="digi-head"><div><p class="eyebrow">MŮJ ZÁPISNÍK</p><h1>IT – Digi</h1></div>
  <span class="digi-lock">${lock} Jen pro mě</span></header>
  <section class="olda-card digi-compose"><form autocomplete="off">
    <label for="digi-text">Nová poznámka</label>
    <textarea id="digi-text" name="text" rows="3" maxlength="3000" required placeholder="Co mě napadlo? První řádek bude nadpis." autocomplete="off"></textarea>
    <div class="digi-tools"><div class="digi-kinds" role="group" aria-label="Typ poznámky">
      ${Object.entries(kinds).map(([id,label])=>`<label><input type="radio" name="kind" value="${id}" ${id==='idea'?'checked':''}><span>${label}</span></label>`).join('')}
    </div><button type="button" class="olda-link" data-digi="cancel" hidden>Zrušit úpravu</button><button type="submit" class="button primary">+ Přidat</button></div>
    <small>Olda sem nemá přístup. Uvidí jen to, co potvrdíš pro Spolu.</small>
  </form></section>
  <div class="digi-nav"><div><button data-digi="active" aria-pressed="true">Aktuální</button><button data-digi="archive" aria-pressed="false">Archiv</button></div>
  <input type="search" aria-label="Hledat v poznámkách" placeholder="Hledat v poznámkách" autocomplete="off"></div>
  <div class="digi-status"><span role="status">Načítám poznámky…</span><button class="olda-link" data-digi="refresh">Obnovit</button></div>
  <div class="digi-grid" aria-label="Moje poznámky"></div>
  <dialog class="digi-transfer" aria-labelledby="digi-transfer-title">
    <form autocomplete="off">
      <header><p class="eyebrow">IT – DIGI → SPOLU</p><h2 id="digi-transfer-title">Přesunout do Spolu</h2></header>
      <p>Olda uvidí jen potvrzené znění. Původní poznámka zůstane ve tvém soukromém archivu.</p>
      <div class="digi-transfer-row">
        <label>Přidat jako<select name="target"><option value="note">Poznámku</option><option value="task">Úkol</option></select></label>
        <label>Téma<select name="area"><option value="jine">Obecně</option>
          ${Object.entries(AREAS).filter(([id])=>!['trenink','jine'].includes(id)).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}
        </select></label>
      </div>
      <div class="digi-transfer-row" data-task-options hidden>
        <label>Kdo<select name="owner">${Object.entries(OWNERS).map(([id,label])=>`<option value="${id}" ${id==='spolu'?'selected':''}>${label}</option>`).join('')}</select></label>
        <label class="digi-agenda"><input type="checkbox" name="agenda" checked>Na příští setkání</label>
      </div>
      <div class="digi-preview">
        <label for="digi-preview">Text pro Oldu</label>
        <textarea id="digi-preview" aria-describedby="digi-hint" name="text" rows="5" autocomplete="off" required></textarea>
        <small id="digi-hint"></small>
      </div>
      <p role="alert"></p>
      <footer><button type="button" class="button secondary" data-digi="cancel-transfer">Zrušit</button>
        <button type="submit" class="button primary">Potvrdit přesun</button></footer>
    </form>
  </dialog>`;

function card(note){
  const element=document.createElement('article');
  element.className='olda-card digi-note is-'+note.kind;
  element.dataset.note=note.id;
  const pinText=note.pinned?'Odepnout':'Připnout';
  element.innerHTML=`<header><span>${kinds[note.kind]}</span><time>${format.format(note.createdAt)}</time>
    ${note.archived?'':`<button data-digi="pin" aria-label="${pinText}" title="${pinText}" aria-pressed="${note.pinned}">${pin}</button>`}</header>
    <div><h2></h2><p></p></div>
    <footer><button data-digi="edit">Upravit</button><button data-digi="move">${note.archived?'Vrátit z archivu':'Archivovat'}</button>
    ${note.archived?'<button data-digi="delete">Smazat</button>':'<button data-digi="transfer">Přesunout do Spolu</button>'}</footer>`;
  const [title,...lines]=note.text.split('\n');
  element.querySelector('h2').textContent=title;
  element.querySelector('p').textContent=lines.join('\n').trim();
  return element;
}

export function registerDigi(api){
  customElements.define('itfit-digi',class extends HTMLElement{
    notes=[];
    archive=false;
    editing=null;
    busy=false;
    matchesAccount(account){
      return canReadDigi(account)&&this.coach===account.user.id&&this.owner===account.diary.ownerId;
    }
    connectedCallback(){
      const account=api.getAccount();
      if(!canReadDigi(account))return;
      this.coach=account.user.id;this.owner=account.diary.ownerId;
      this.life=new AbortController();
      this.innerHTML=page;
      this.form=this.querySelector('form');
      this.query=this.querySelector('input[type="search"]');
      this.status=this.querySelector('[role=status]');
      this.grid=this.querySelector('.digi-grid');
      this.dialog=this.querySelector('dialog');
      this.preview=this.dialog.querySelector('form');
      this.dialog.oncancel=e=>{if(this.busy)e.preventDefault();};
      this.dialog.onclose=()=>{this.preview?.reset();this.selected=null;};
      this.preview.oninput=()=>this.review();
      this.preview.onsubmit=e=>{
        e.preventDefault();
        const draft=this.review();
        if(!draft||!this.selected||!this.dialog.open||this.busy)return;
        const {id,revision}=this.selected;
        this.perform('POST',{id,revision,ownerId:this.owner,confirmed:true,...draft},{transfer:true});
      };
      this.form.onsubmit=e=>{e.preventDefault();this.submitNote();};
      this.form.onkeydown=e=>{
        if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();this.form.requestSubmit();}
      };
      this.query.oninput=()=>this.draw();
      this.onclick=e=>{
        const button=e.target.closest('button[data-digi]');
        if(button&&!this.busy)this.handle(button);
      };
      window.addEventListener('pagehide',()=>this.remove(),{signal:this.life.signal});
      this.perform();
    }
    disconnectedCallback(){
      this.life?.abort();
      this.notes=[];this.editing=this.selected=null;
      this.replaceChildren();
      this.form=this.status=this.query=this.grid=this.dialog=this.preview=null;
    }
    draw(){
      const q=norm(this.query.value.trim());
      const shown=this.notes.filter(n=>n.archived===this.archive&&(!q||norm(n.text+' '+kinds[n.kind]).includes(q)));
      this.grid.replaceChildren(...shown.map(card));
      if(!shown.length){
        const p=document.createElement('p');p.className='olda-hint';
        p.textContent=q?'Nic neodpovídá hledání.':this.archive?'Archiv je zatím prázdný.':'Tady se objeví tvoje první poznámka.';
        this.grid.append(p);
      }
      for(const [key,text] of [['active','Aktuální'],['archive','Archiv']]){
        const btn=this.querySelector('[data-digi="'+key+'"]'),archived=key==='archive';
        btn.setAttribute('aria-pressed',String(archived===this.archive));
        btn.textContent=text+' · '+this.notes.filter(n=>n.archived===archived).length;
      }
    }
    edit(note){
      this.editing=note;
      this.form.elements.text.value=note?.text||'';
      this.form.elements.kind.value=note?.kind||'idea';
      this.form.querySelector('label').textContent=note?'Upravit poznámku':'Nová poznámka';
      this.form.querySelector('[type=submit]').textContent=note?'Uložit změny':'+ Přidat';
      this.form.querySelector('[data-digi=cancel]').hidden=!note;
      if(note)this.form.elements.text.focus();
    }
    review(){
      const {target,area,text,owner,agenda}=this.preview.elements,task=target.value==='task';
      const draft={text:text.value.trim(),area:area.value,target:target.value,...(task?{owner:owner.value,agenda:agenda.checked}:{})};
      this.preview.querySelector('[data-task-options]').hidden=!task;
      this.preview.querySelector('small').textContent=task?'První řádek bude název úkolu, zbytek popis.':draft.text.length+' / 1 000 znaků';
      let error='';
      try{spoluPreview(draft);}catch(e){error=e.message;}
      this.preview.querySelector('[role=alert]').textContent=error;
      this.preview.querySelector('[type=submit]').disabled=!!error;
      return error?null:draft;
    }
    handle(button){
      const command=button.dataset.digi;
      if(command==='cancel-transfer'){this.dialog.close();return;}
      if(command==='refresh')return this.perform();
      if(command==='active'||command==='archive'){this.archive=command==='archive';this.draw();return;}
      if(command==='cancel'){this.edit(null);return;}
      const note=this.notes.find(n=>n.id===button.closest('article')?.dataset.note);
      if(!note)return;
      if(command==='edit'){
        if(this.form.elements.text.value.trim()&&!confirm('Nahradit rozepsaný text vybranou poznámkou?'))return;
        this.edit(note);return;
      }
      if(this.editing?.id===note.id){this.status.textContent='Nejdřív dokonči úpravu poznámky.';return;}
      if(command==='transfer'&&!note.archived){
        this.selected=note;
        this.preview.reset();
        this.preview.elements.target.value=note.kind==='task'?'task':'note';
        this.preview.elements.text.value=note.text;
        this.review();
        this.dialog.showModal();
        return;
      }
      if(command==='delete'&&note.archived&&confirm('Trvale smazat tuto poznámku z archivu?'))return this.perform('DELETE',{id:note.id,revision:note.revision});
      if(command==='pin')return this.perform('PUT',{...note,pinned:!note.pinned});
      if(command==='move')return this.perform('PUT',{...note,archived:!note.archived});
    }
    submitNote(){
      const text=this.form.elements.text.value.trim();
      if(!text){this.form.elements.text.focus();return;}
      const base=this.editing||{id:crypto.randomUUID(),archived:false,pinned:false};
      this.perform(this.editing?'PUT':'POST',{...base,text,kind:this.form.elements.kind.value},{save:true});
    }
    async perform(method='GET',payload=null,{save=false,transfer=false}={}){
      if(this.busy||!this.matchesAccount(api.getAccount()))return;
      this.busy=true;
      const signal=this.life.signal;
      const inputs=this.querySelectorAll('form button,form input,form textarea,form select');
      inputs.forEach(e=>e.disabled=true);
      if(transfer)this.preview.querySelector('small').textContent='Přesouvám do Spolu…';
      const request=async(verb,data)=>{
        const path=transfer&&verb==='POST'?'/api/coach-notes/transfer':'/api/coach-notes';
        const response=await fetch(path,{method:verb,credentials:'same-origin',cache:'no-store',
          headers:{'X-Tempo-Account':this.coach,'X-Tempo-Diary':'olda',...(data?{'Content-Type':'application/json'}:{})},
          body:data?JSON.stringify(data):undefined,signal:AbortSignal.any([signal,AbortSignal.timeout(25000)])});
        if(!this.isConnected||!this.matchesAccount(api.getAccount()))throw new Error();
        if([401,403].includes(response.status)||(verb==='GET'&&response.status===409)){
          this.dialog.close();
          this.notes=[];this.query.value='';this.edit(null);this.draw();
          throw new Error('Zkontroluj přihlášení do svého účtu.');
        }
        if(!response.ok)throw new Error((await response.json()).error);
        return response.json();
      };
      let saved=false;
      try{
        if(method!=='GET'){
          await request(method,payload);
          if(signal.aborted)return;
          saved=true;
          if(transfer){
            this.dialog.close();
            this.notes=this.notes.map(n=>n.id===payload.id?{...n,archived:true,revision:n.revision+1}:n);
            this.draw();
            this.status.textContent='Přesunuto do Spolu. Původní verzi máš v archivu.';
            // Pull in the new shared revision through the normal diary merge.
            // A sync already in flight may have read the preceding revision.
            if(api.getAccount().status==='Synchronizuji…')await api.syncCloud();
            if(signal.aborted||!this.matchesAccount(api.getAccount()))return;
            await api.syncCloud();
            if(signal.aborted||!this.matchesAccount(api.getAccount()))return;
            const link=document.createElement('a');
            link.href='#together';link.textContent='Otevřít Spolu';
            this.status.append(' ',link);
            return;
          }
          if(save){this.archive=payload.archived;this.query.value='';this.edit(null);}
        }
        const data=await request('GET');
        if(signal.aborted||!this.matchesAccount(api.getAccount()))return;
        this.notes=data.notes;this.draw();
        this.status.textContent=saved?(method==='DELETE'?'Poznámka smazána.':'Uloženo jen pro tebe.'):'';
      }catch(error){
        if(signal.aborted)return;
        if(transfer&&this.dialog.open){
          this.preview.querySelector('small').textContent='';
          this.preview.querySelector('[role=alert]').textContent=error.name==='Error'&&error.message?error.message:
            'Přesun se nepodařilo ověřit. Zkontroluj připojení a obnov seznam.';
          return;
        }
        this.status.textContent=saved&&transfer?'Přesunuto. Po připojení obnov Spolu.':saved?'Uloženo. Obnov seznam, aby se změna zobrazila.':
          error.name==='Error'&&error.message?error.message:'Zkontroluj připojení. Pro soukromé poznámky potřebuješ internet.';
      }finally{
        this.busy=false;
        inputs.forEach(e=>e.disabled=false);
      }
    }
  });
  window.addEventListener('pageshow',event=>{if(event.persisted&&location.hash==='#it-digi')api.render();});
}
