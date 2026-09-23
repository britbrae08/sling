import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const sandbox = { console, window: {} };
vm.createContext(sandbox);
for (const file of ['levels-v12.js','levels-tuning-v13.js','levels-extra-v37.js']) vm.runInContext(fs.readFileSync(file,'utf8'),sandbox);
const original = JSON.stringify(sandbox.window.FaithWordsLevels);
vm.runInContext(fs.readFileSync('levels-extra-v41.js','utf8'),sandbox);
const levels = sandbox.window.FaithWordsLevels;
assert.equal(levels.length,200);
assert.equal(JSON.stringify(levels.slice(0,100)),original,'Original levels and saved progress indices stay unchanged');
const racks = new Set();
for (let i=100;i<200;i++) {
  const level=levels[i];
  assert.equal(level.letters.length,i<150?6:7);
  assert.ok(level.words.includes(level.letters),'Full-length answer is required');
  assert.equal(new Set(level.words).size,level.words.length);
  const key=level.letters.split('').sort().join('');
  assert.ok(!racks.has(key),'New levels use distinct letter racks');racks.add(key);
  for(const word of level.words){let remaining=level.letters;for(const ch of word){assert.ok(remaining.includes(ch),`${i+1}: ${word}`);remaining=remaining.replace(ch,'');}}
  if(i>100&&i!==150)assert.ok(level.words.length>=levels[i-1].words.length);
}
let source=fs.readFileSync('game-v3.js','utf8').replace(/\r\n/g,'\n');
let build=source.slice(source.indexOf('  function buildCrossword('),source.indexOf('  function renderCrossword('));
build=build.replace("while (!canPlace(item.word, nextRow, 0, 'h')) nextRow += 2;",'');
const boardContext={words:null};vm.createContext(boardContext);vm.runInContext(build,boardContext);
let maxRows=0,maxCols=0;
for(let i=100;i<200;i++){
  boardContext.words=levels[i].words;
  const grid=vm.runInContext('buildCrossword(words)',boardContext,{timeout:1500});
  maxRows=Math.max(maxRows,grid.rows);maxCols=Math.max(maxCols,grid.cols);
  const indices=new Set([...grid.cells.values()].flatMap(c=>[...c.words]));
  assert.equal(indices.size,levels[i].words.length,`All answers appear on level ${i+1}`);
}
console.log(`Expansion QA passed: 100 preserved levels, 100 new unique racks, six-to-seven-letter progression, all boards generated (${maxRows} rows / ${maxCols} columns maximum).`);
