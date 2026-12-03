(function(root){
const names=['Number Trail','Quick Chain','Symbol Scales','Who Is Who?','Mini Grid','60-Second Sprint','Multiplication Maze','Missing Factor','Fraction Finder','Percent Power','Square Quest','Cube Challenge','Prime Hunter','Odd One Out','Letter Ladder','Reverse Alphabet','Clock Math','Calendar Count','Money Matters','Ratio Race','Average Ace','Remainder Run','Shape Count','Binary Basics','Logic Detective'];
const descriptions=['Find the next number','Follow a chain of operations','Decode hidden symbol values','Compare clues to find a person','Complete a magic sum row','Race the clock with mixed arithmetic','Multiply two numbers','Find the missing multiplier','Calculate a fraction','Work out percentages','Identify a square','Identify a cube','Spot the prime number','Find the number breaking the rule','Continue a letter pattern','Count backwards through letters','Calculate elapsed time','Work out the weekday','Calculate change','Divide in a ratio','Find the average','Find the remainder','Count polygon sides','Convert binary to decimal','Reason from explicit clues'];
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function make(seed,type=seed%25,level=1){let r=random(seed),n=(a,b)=>a+Math.floor(r()*(b-a+1)),a=n(2,5+level*4),b=n(2,5+level*3),c=n(2,5),q,answer,ex,options;const set=(s,v,e,o)=>{q=s;answer=v;ex=e;options=o};const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ',days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];switch(type){
case 0:set(Array.from({length:5},(_,i)=>a+b*i).join(', ')+', ?',a+5*b,'Add '+b+' each time.');break;
case 1:set('Start with '+a+'. Add '+b+', multiply by '+c+', then subtract '+b+'.',(a+b)*c-b,'('+a+' + '+b+') × '+c+' − '+b);break;
case 2:set('★ + ★ = '+2*a+'; ★ + ◆ = '+(a+b)+'. What is ◆?',b,'★ = '+a+', so ◆ = '+(a+b)+' − '+a+'.');break;
case 3:{let people=['Mia','Leo','Sam','Ava'];let i=n(0,3),p=people[i],other=people.filter(x=>x!==p);set(other[0]+' is taller than '+other[1]+'. '+other[1]+' is taller than '+p+'. '+other[2]+' is taller than '+other[0]+'. Who is shortest?',p,'The order from shortest is '+[p,other[1],other[0],other[2]].join(', ')+'.',people);break}
case 4:set('Each row must total '+(a+b+c)+'. Complete: '+a+' | ? | '+c,b,'Subtract '+a+' and '+c+' from the row total.');break;
case 5:set(a+' × '+b+' + '+c,a*b+c,'Multiply before adding.');break;
case 6:set(a+' × '+b+' = ?',a*b,'Multiply '+a+' by '+b+'.');break;
case 7:set(a+' × ? = '+a*b,b,'Divide '+a*b+' by '+a+'.');break;
case 8:set('What is 1/'+c+' of '+a*c+'?',a,'Divide '+a*c+' by '+c+'.');break;
case 9:set('What is '+(c*10)+'% of '+a*100+'?',a*c*10,'Multiply '+a*100+' by '+c/10+'.');break;
case 10:set(a+'² = ?',a*a,'Square means '+a+' × '+a+'.');break;
case 11:set(c+'³ = ?',c**3,'Cube means '+c+' × '+c+' × '+c+'.');break;
case 12:{let p=[2,3,5,7,11,13,17,19,23,29][n(0,9)];set('Which number is prime?',p,p+' has exactly two positive factors.',[p,4*a,4*b+2,4*a+4*b+4]);break}
case 13:set('Which number is odd? '+[2*a,2*b+1,2*c,2*(a+b+c)].join(', '),2*b+1,'Odd numbers are not divisible by 2.',[2*a,2*b+1,2*c,2*(a+b+c)]);break;
case 14:{let x=n(0,7),d=n(1,3);set(Array.from({length:4},(_,i)=>letters[x+i*d]).join(', ')+', ?',letters[x+4*d],'Move forward '+d+' letters each time.',[letters[x+4*d],letters[x+4*d+1],letters[x+4*d+2],letters[x+4*d+3]]);break}
case 15:{let x=n(16,25),d=n(1,3);set(Array.from({length:4},(_,i)=>letters[x-i*d]).join(', ')+', ?',letters[x-4*d],'Move back '+d+' letters each time.',[letters[x-4*d],letters[x-4*d+1],letters[x-4*d+2],letters[x-4*d+3]]);break}
case 16:set('A movie begins at 2:00 PM and lasts '+(a*10)+' minutes. How many minutes after 2:00 PM does it end?',a*10,'The duration is '+a*10+' minutes.');break;
case 17:{let x=n(0,6),v=(x+b)%7;set('Today is '+days[x]+'. What day is it '+b+' days later?',days[v],'Count '+b+' days forward.',[0,1,2,3].map(i=>days[(v+i)%7]));break}
case 18:set('You pay $'+(a*b+a)+' for an item costing $'+a*b+'. What change do you receive in dollars?',a,'Subtract the cost from the amount paid.');break;
case 19:set('Share '+a*(b+c)+' points in ratio '+b+':'+c+'. How many points go to the first group?',a*b,'Divide by '+(b+c)+' parts, then multiply by '+b+'.');break;
case 20:set('Average of '+a+', '+(a+b)+', '+(a+2*b)+'?',a+b,'Add the three values and divide by 3.');break;
case 21:set('What is the remainder when '+(a*b+1)+' is divided by '+b+'?',1,'The quotient is '+a+' with 1 left over.');break;
case 22:{let shapes=['triangles','squares','pentagons','hexagons'],x=n(0,3);set('How many sides in total on '+a+' separate '+shapes[x]+'?',a*(x+3),'Each shape has '+(x+3)+' sides.');break}
case 23:set('Binary '+a.toString(2)+' equals what decimal number?',a,'Add the powers of two represented by the 1 digits.');break;
case 24:{let p=n(0,3),items=['red','blue','green','yellow'],others=items.filter(x=>x!==items[p]);set('A key is in one of four boxes. It is not in the '+others.join(', ')+ ' box. Which color holds it?',items[p],'Eliminate the three named colors.',items);break}
}if(!options)options=[answer,answer+1,answer+b+1,answer+b+2];if(new Set(options).size!==4){if(typeof answer==='number')options=[answer,answer+1,answer+2,answer+3];else throw Error('Duplicate choices')}for(let i=3;i>0;i--){let j=n(0,i);[options[i],options[j]]=[options[j],options[i]]}return {q,answer,ex,options,type}}
function daily(date,level=1){let seed=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);return Array.from({length:25},(_,i)=>make(seed*25+i,i,level))}
const api={names,descriptions,make,daily};if(typeof module!=='undefined')module.exports=api;else root.Engine=api})(globalThis);