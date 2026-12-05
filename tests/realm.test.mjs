import test from 'node:test';
import assert from 'node:assert/strict';
import {realm,raisesWonder,roman,medievalColor,medievalValue,hasColor} from '../realm.mjs';

test('eras follow the joint sessions and the first wonder stands at the 150th', () => {
  assert.deepEqual([0,49,50,99,100,149,150,199,200].map(n=>realm(n).era),['Osada','Osada','Tvrz','Tvrz','Hrad','Hrad','Království','Království','Království']);
  const now=realm(132);
  assert.equal(now.goal,'Div světa');assert.equal(now.left,18);assert.equal(Math.round(now.progress*100),64);
  assert.equal(realm(30).goal,'Tvrz');assert.equal(realm(30).left,20);
  const kingdom=realm(173);
  assert.equal(kingdom.wonders,1);assert.equal(kingdom.goal,'další Div světa');assert.equal(kingdom.goalAt,200);assert.equal(kingdom.left,27);
  assert.equal(realm(200).wonders,2);assert.equal(realm(-5).era,'Osada');
  assert.deepEqual([149,150,175,200,250,null].map(raisesWonder),[false,true,false,true,true,false]);
});

test('roman numerals cover the joint counter', () => {
  assert.deepEqual([1,4,9,14,40,90,133,150,1999].map(roman),['I','IV','IX','XIV','XL','XC','CXXXIII','CL','MCMXCIX']);
  assert.equal(roman(0),'');assert.equal(roman(4000),'');
});

test('the palette maps every colour once: lime to gold, gold to vermilion, moss to wood', () => {
  assert.equal(medievalValue('#d7f878'),'rgb(232, 190, 104)');
  assert.equal(medievalValue('#ffd166'),'rgb(227, 116, 99)');
  assert.equal(medievalValue('rgba(215, 248, 120, 0.1)'),'rgba(232, 190, 104, 0.1)');
  assert.equal(medievalValue('rgb(255 209 102 / 50%)'),'rgba(227, 116, 99, 0.5)');
  // A gradient keeps its geometry; only the colours change, each exactly once.
  assert.equal(medievalValue('linear-gradient(160deg, rgb(37, 50, 27), #1a2115 62%)'),'linear-gradient(160deg, rgb(48, 39, 29), rgb(32, 27, 22) 62%)');
  assert.equal(medievalValue('transparent'),'transparent');assert.equal(medievalValue('#fff'),'rgb(255, 255, 255)');
  // Backgrounds stay dark and text stays light, so contrast is kept.
  const lightness=([r,g,b])=>(Math.max(r,g,b)+Math.min(r,g,b))/510;
  const parse=value=>value.match(/\d+/g).slice(0,3).map(Number);
  assert.ok(lightness(parse(medievalColor(17,20,15)))<.1);
  assert.ok(lightness(parse(medievalColor(240,242,231)))>.9);
  assert.ok(hasColor('1px solid #3e4a33'));assert.ok(!hasColor('12px var(--line)'));
});
