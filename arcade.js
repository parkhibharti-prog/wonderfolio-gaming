(function(root){
const names=['Number Trail','Quick Chain','Symbol Scales','Who’s Who','Mini Grid','Missing Number','Times Table','Division Dash','Percent Power','Fraction Match','Square Quest','Prime Hunt','Odd One Out','Fibonacci Trail','Letter Ladder','Alphabet Code','Reverse Words','Anagram Mix','Word Length','Shape Count','Clock Challenge','Calendar Logic','Money Math','Compare It','60-Second Sprint'];
const groups=['Numbers','Numbers','Logic','Logic','Logic','Numbers','Numbers','Numbers','Numbers','Numbers','Numbers','Logic','Logic','Numbers','Words','Words','Words','Words','Words','Logic','Everyday','Everyday','Everyday','Numbers','Speed'];
const words=['PLANET','GARDEN','PUZZLE','ORANGE','SILVER','FOREST','MARKET','FLOWER','CASTLE','PENCIL'];
function make(type,seed,level=1){let state=seed>>>0;function r(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n)}let a=2+r(8*level),b=2+r(5*level),c=2+r(4*level),q,answer,ex,opts;const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';const w=words[r(words.length)];const pick=(question,ans,explain,options)=>{q=question;answer=ans;ex=explain;opts=options};switch(type){
case 0:pick([a,a+b,a+2*b,a+3*b].join(', ')+', ?',a+4*b,'Add '+b+' each time.');break;
case 1:pick('('+a+' + '+b+') × '+c+' = ?', (a+b)*c,'Add first, then multiply.');break;
case 2:pick('◆ + ◆ = '+2*a+'. ◆ + ● = '+(a+b)+'. What is ●?',b,'The diamond is '+a+'; subtract it from '+(a+b)+'.');break;
case 3:{let people=['Ava','Ben','Mia'];let j=r(3);let p=people[j],other=people[(j+1)%3],last=people[(j+2)%3];pick(p+' has the red bag. '+other+' has the blue bag. Who has the green bag?',last,'Only '+last+' remains.',people);break}
case 4:{let j=r(3);let rows=[[1,2,3],[2,3,1],[3,1,2]];let k=r(3);let grid=rows.map((row,i)=>row.map((v,l)=>i===j&&l===k?'?':v).join('  ')).join('\n');pick('Complete the grid. Each row and column contains 1, 2, 3 once.\n'+grid,rows[j][k],'The missing value is '+rows[j][k]+'.',[1,2,3]);break}
case 5:pick(a+' + ? = '+(a+b),b,'Subtract '+a+' from '+(a+b)+'.');break;
case 6:pick(a+' × '+b+' = ?',a*b,'Multiply '+a+' by '+b+'.');break;
case 7:pick(a*b+' ÷ '+a+' = ?',b,'Divide '+a*b+' by '+a+'.');break;
case 8:pick('What is '+a*5+'% of '+b*100+'?',a*b*5,'Multiply '+b*100+' by '+a*5+'/100.');break;
case 9:pick('Which fraction equals '+a+'/'+(a+b)+'?',(a*2)+'/'+((a+b)*2),'Multiply numerator and denominator by 2.',[(a*2)+'/'+((a+b)*2),(a*2+1)+'/'+((a+b)*2),(a*2)+'/'+((a+b)*2+1),(a*2-1)+'/'+((a+b)*2)]);break;
case 10:pick(a+'² = ?',a*a,'Multiply '+a+' by itself.');break;
case 11:{let primes=[11,13,17,19,23,29,31,37,41,43,47];let p=primes[r(primes.length)];pick('Which number is prime?',p,'Only '+p+' has exactly two positive divisors.',[p,2*a,3*b,5*c].filter((v,i,arr)=>arr.indexOf(v)===i));break}
case 12:pick('Which number is odd?',2*a+1,'Odd numbers are not divisible by 2.',[2*a+1,2*a,2*a+2,2*a+4]);break;
case 13:{let x=[a,b];while(x.length<6)x.push(x.at(-1)+x.at(-2));pick(x.slice(0,5).join(', ')+', ?',x[5],'Add the previous two numbers.');break}
case 14:{let start=r(12),step=1+r(3);pick([0,1,2,3].map(i=>letters[start+i*step]).join(', ')+', ?',letters[start+4*step],'Move '+step+' letters forward.',[letters[start+4*step],letters[start+4*step+1],letters[start+4*step-1],letters[start+4*step+2]].filter(Boolean));break}
case 15:{let j=r(26);pick('If A=1, B=2, … Z=26, what is '+letters[j]+'?',j+1,'Count the letters from A.');break}
case 16:pick('Reverse the letters in '+w+'.',w.split('').reverse().join(''),'Read the letters from right to left.',[w.split('').reverse().join(''),w,w.slice(1)+w[0],w.slice(0,-1)]);break;
case 17:{let shuffled=w.slice(2)+w.slice(0,2);pick('Which word can be formed using all letters in '+shuffled+'?',w,'Rearrange the letters to form '+w+'.',[w,...words.filter(x=>x!==w&&x.split('').sort().join('')!==w.split('').sort().join('')).slice(0,3)]);break}
case 18:{let ws=['CAT','HOUSE','PLANET','ELEPHANT','BUTTERFLY','WONDERFUL'];let x=ws[r(ws.length)];pick('How many letters are in '+x+'?',x.length,'Count each letter.');break}
case 19:{let x=r(5)+2,y=r(5)+2;pick('How many corners in '+x+' triangles and '+y+' squares?',3*x+4*y,'Triangles have 3 corners; squares have 4.');break}
case 20:{let h=r(12)+1,m=r(4)*15,add=15*(r(4)+1);let total=h*60+m+add;let format=t=>((Math.floor(t/60)-1)%12+1)+':'+String(t%60).padStart(2,'0');pick('It is '+format(h*60+m)+'. What time is it '+add+' minutes later?',format(total),'Add '+add+' minutes.',[total,total+15,total+30,total+45].map(format));break}
case 21:{let days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];let j=r(7),n=1+r(12);pick('What day is '+n+' days after '+days[j]+'?',days[(j+n)%7],'Count forward '+n+' days.',[0,1,2,3].map(k=>days[(j+n+k)%7]));break}
case 22:pick('You pay $'+a*b+' for '+a+' identical items. Price per item?',b,'Divide total price by quantity.');break;
case 23:{let x=a*b,y=(a+1)*b;pick('Which value is greater?',y,'Compare the two products.',[x,y]);break}
case 24:pick(a+' + '+b+' + '+c+' = ?',a+b+c,'Add all three numbers.');break;
default:throw Error('Invalid game')}
if(!opts)opts=[answer,answer+1,answer+2,Math.max(0,answer-1)];opts=[...new Set(opts)];for(let i=opts.length-1;i>0;i--){let j=r(i+1);[opts[i],opts[j]]=[opts[j],opts[i]]}return {type,q,answer,ex,options:opts}}
function daily(date){let seed=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);return names.map((_,i)=>make(i,seed*101+i*137))}
const api={names,groups,make,daily};if(typeof module!=='undefined')module.exports=api;else root.Arcade=api;
})(globalThis);