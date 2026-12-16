// Pointer capture works for a mouse, pen or finger. Only the handle takes over scrolling.
export function bindReorder(dialog,move) {
  let drag=null,frame=0;
  function paint() {
    frame=0;
    if(!drag)return;
    const {card,body,cards,y,offset}=drag;
    const bounds=body.getBoundingClientRect();
    const speed=Math.max(-17,Math.min(17,(y<bounds.top+46?y-bounds.top-46:y>bounds.bottom-46?y-bounds.bottom+46:0)*.32));
    const previous=body.scrollTop;
    if(speed)body.scrollTop+=speed;
    if(previous!==body.scrollTop)frame=requestAnimationFrame(paint);
    const top=drag.origin+drag.scroll-body.scrollTop;
    const dy=y-offset-top;
    card.style.transform=`translateY(${dy}px)`;
    const center=top+dy+drag.height/2;
    let target=drag.from;
    for(const [index,other] of cards.entries()){
      if(other===card)continue;
      const rect=other.getBoundingClientRect();
      if(index<drag.from&&center<rect.top+rect.height/2)target=Math.min(target,index);
      if(index>drag.from&&center>rect.top+rect.height/2)target=Math.max(target,index);
    }
    drag.target=target;
    cards.forEach((element,i)=>{
      element.classList.toggle('drop-before',i===target&&i<drag.from);
      element.classList.toggle('drop-after',i===target&&i>drag.from);
    });
  }
  function finish(commit){
    if(!drag)return;
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    const {from,target,card,handle,id,cards}=drag;
    drag=null;
    if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
    card.style.transform='';
    cards.forEach(el=>el.classList.remove('dragging','drop-before','drop-after'));
    if(commit&&from!==target)move(from,target);
  }
  dialog.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('[data-grip]');
    if(!handle||event.button!==0||drag||!event.isPrimary)return;
    const card=handle.closest('.olda-ex'),body=card.closest('.olda-session-body');
    const cards=[...card.parentElement.children],from=cards.indexOf(card);
    if(cards.length<2)return;
    event.preventDefault();
    const rect=card.getBoundingClientRect();
    handle.setPointerCapture(event.pointerId);
    drag={card,cards,handle,body,from,target:from,id:event.pointerId,scroll:body.scrollTop,origin:rect.top,
      offset:event.clientY-rect.top,height:rect.height,y:event.clientY};
    card.classList.add('dragging');
  });
  dialog.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    drag.y=event.clientY;
    if(!frame)frame=requestAnimationFrame(paint);
  });
  dialog.addEventListener('pointerup',event=>{
    if(drag?.id!==event.pointerId)return;
    if(frame)cancelAnimationFrame(frame);
    drag.y=event.clientY;
    paint();finish(true);
  });
  for(const name of ['pointercancel','lostpointercapture'])dialog.addEventListener(name,e=>{
    if(drag?.id===e.pointerId)finish(false);
  });
  dialog.addEventListener('close',()=>finish(false));
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&drag){event.preventDefault();finish(false);return;}
    const handle=event.target.closest('[data-grip]');
    if(!handle||!['ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const index=Number(handle.dataset.grip);
    move(index,index+(event.key==='ArrowUp'?-1:1));
  });
}
