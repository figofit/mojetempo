/** Olda's optional medieval look ("Středověk"). Eras follow the joint sessions, every fiftieth
    session from the 150th raises a wonder, and the colours are derived from the regular palette.
    Words and artwork are original; nothing is taken from any existing game. */

export const ERAS=Object.freeze([{at:0,name:'Osada'},{at:50,name:'Tvrz'},{at:100,name:'Hrad'},{at:150,name:'Království'}]);
export const FIRST_WONDER=150,WONDER_STEP=50;

/** The era of a joint-session count and the next milestone: the next era, then a wonder every 50. */
export function realm(count) {
  const n=Math.max(0,Math.floor(Number(count))||0);
  const index=ERAS.reduce((found,era,i)=>n>=era.at?i:found,0),era=ERAS[index],next=ERAS[index+1]||null;
  const wonders=n>=FIRST_WONDER?1+Math.floor((n-FIRST_WONDER)/WONDER_STEP):0;
  const wonderAt=FIRST_WONDER+wonders*WONDER_STEP;
  // Before the kingdom the goal is the next era (the kingdom starts with the first wonder).
  const goalAt=next?next.at:wonderAt,from=next?era.at:wonderAt-WONDER_STEP;
  const goal=next?(next.at===FIRST_WONDER?'Div světa':next.name):'další Div světa';
  return {count:n,era:era.name,index,next:next?.name||null,goal,goalAt,left:goalAt-n,progress:Math.min(1,Math.max(0,(n-from)/(goalAt-from))),wonders,wonderAt};
}

/** A wonder is raised exactly by the 150th, 200th, 250th … joint session. */
export const raisesWonder=ordinal=>Number.isInteger(ordinal)&&ordinal>=FIRST_WONDER&&(ordinal-FIRST_WONDER)%WONDER_STEP===0;

const ROMAN=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
export function roman(value) {
  let n=Math.floor(Number(value));
  if(!Number.isFinite(n)||n<1||n>3999)return '';
  let out='';
  for(const [size,mark] of ROMAN)while(n>=size){out+=mark;n-=size;}
  return out;
}

// --- Palette ----------------------------------------------------------------------------------

const toHsl=(r,g,b)=>{
  r/=255;g/=255;b/=255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2;
  if(max===min)return [0,0,l];
  const d=max-min,s=l>.5?d/(2-max-min):d/(max+min);
  const h=max===r?((g-b)/d+(g<b?6:0)):max===g?(b-r)/d+2:(r-g)/d+4;
  return [h*60,s,l];
};
const toRgb=(h,s,l)=>{
  const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));
  return [f(0),f(8),f(4)].map(v=>Math.round(v*255));
};

/** Moss and lime become wood, parchment and torch gold; gold becomes vermilion; blue becomes lapis. */
export function medievalColor(r,g,b,a=1) {
  const [h,s,l]=toHsl(r,g,b);
  let next=[h,s,l];
  if(s<.08)next=[34,Math.min(.14,s+.06),l];
  else if(h>=55&&h<170)next=l>.55&&s>.45?[40,.74,Math.min(l,.66)]:[32,Math.min(s,.4)*.85,l];
  else if(h>=35&&h<55&&s>.6)next=[8,.7,Math.min(Math.max(l,.5),.64)];
  else if(h>=185&&h<235)next=[220,Math.min(s,.65),l];
  const [R,G,B]=toRgb(...next);
  return a<1?`rgba(${R}, ${G}, ${B}, ${Math.round(a*1000)/1000})`:`rgb(${R}, ${G}, ${B})`;
}

// One pass over hex and rgb() colours, so a mapped colour is never mapped again.
const COLOR=/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d*\.?\d+)(%?))?\s*\)/gi;
/** Maps every hex and rgb() colour inside one CSS value; everything else stays untouched. */
export function medievalValue(value) {
  return String(value).replace(COLOR,(_,hex,r,g,b,a,percent)=>{
    if(hex){
      const full=hex.length<=4?[...hex].map(c=>c+c).join(''):hex;
      const [R,G,B]=[0,2,4].map(i=>parseInt(full.slice(i,i+2),16));
      return medievalColor(R,G,B,full.length===8?parseInt(full.slice(6,8),16)/255:1);
    }
    return medievalColor(Number(r),Number(g),Number(b),a===undefined?1:Number(a)/(percent?100:1));
  });
}
export const hasColor=value=>/#[0-9a-f]{3,8}\b|rgba?\(/i.test(String(value));
