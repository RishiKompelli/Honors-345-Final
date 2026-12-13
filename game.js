// Still Building — a small, original pixel-art narrative platformer.
// Controls: A/D or arrows, Space to jump, Shift to dash, E to interact.
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const titleScreen = document.querySelector('#title-screen');
const dialogue = document.querySelector('#dialogue');
const puzzleLayer = document.querySelector('#puzzle');
const cadReview = document.querySelector('#cad-review');
const signalHud = document.querySelector('#signal-hud');
const cadStepLabel = document.querySelector('#cad-step-label');
const cadTargetWindow = document.querySelector('#cad-target-window');
const cadNeedle = document.querySelector('#cad-needle');
const signalValue = document.querySelector('#signal-value');
const signalMeterFill = document.querySelector('#signal-meter-fill');
const signalSampleMarks = [...document.querySelectorAll('#signal-samples span')];
const standardControls = [...document.querySelectorAll('.standard-control')];
const cadDriveControls = document.querySelector('#cad-drive-controls');
const caption = document.querySelector('#caption');
const endingScreen = document.querySelector('#ending-screen');
const replayButton = document.querySelector('#replay-button');
const keys = new Set();
const W = canvas.width, H = canvas.height;

let scene = 'opening';
let started = false;
let camera = 0;
let lastTime = 0;
let captionTime = 0;
let modalOpen = false;
let cycle = 0;
let dialogueAction = null;
let labOpened = false;
let bridgeBuilt = false;
let bridgePuzzleOpened = false;
let creekCrossed = false;
let robotBeat = 0;
let robotHitCooldown = 0;
let robotGoalHint = false;
let robotTime = 0;
let robotStage = 0;
let cadPuzzleOpened = false;
let cadPuzzleComplete = false;
let cadDriveActive = false;
let cadDriveScore = false;
let cadTimingActive = false;
let cadTimingTime = 0;
let cadTimingStep = 0;
let teachStep = 0;
let labComplete = false;
let labConclusion = false;
let gameEnded = false;
let labPulseTime = 0;
let labPerfectSamples = 0;
let labPhase = 'survey';
let bridgeIntroShown = false;
let bridgeAttemptSeen = false;
const player = { x:620, y:366, w:20, h:34, vx:0, vy:0, grounded:true, facing:1, coyote:0, jumpBuffer:0, dashTime:0, dashCooldown:0, invuln:0 };
const worldWidth = 1600;
const inventory = { branchA:false, branchB:false, grass:false };
const bridgeItems = [
  { id:'branchA', x:290, label:'Long branch' },
  { id:'branchB', x:660, label:'Another branch' },
  { id:'grass', x:1030, label:'Long grass' }
];
const thorns = [480, 860, 1220];
const labSamples = [false,false,false];
const labPositions = [230,490,750];
const labValues = [null,null,null];
const matchActions = [
  {x:410,label:'SET DEFENSE'},
  {x:900,label:'CLEAR THE LANE'},
  {x:1400,label:'SCORE A POINT'}
];

const clamp = (n,a,b) => Math.max(a, Math.min(b,n));
function say(message, seconds=4) { caption.textContent=message; captionTime=seconds; }
const levelMechanics=window.levelMechanics;
function interact() {
  if (!started || modalOpen || !dialogue.hidden) return;
  if(scene==='cad'&&cadTimingActive) {
    const target=levelMechanics.cad.targets[cadTimingStep];
    if(Math.abs(levelMechanics.cad.needle(cadTimingTime)-target)<.075) {
      cadTimingStep++;
      if(cadTimingStep===3) {
        cadTimingActive=false;cadPuzzleComplete=true;
        say('Three constraints locked. The model holds together, and the rookie wants to try the next step.',5);
      } else say(['Frame constrained. Now catch the wheel alignment.','Wheels constrained. One more timing pass for the lift.'][cadTimingStep-1],3);
    } else say(levelMechanics.cad.needle(cadTimingTime)<target?'Too early. Let the moving node reach the amber window.':'Too late. Wait for the next pass through the amber window.',2);
    return;
  }
  if(scene==='robot'&&robotStage<matchActions.length&&Math.abs(player.x-matchActions[robotStage].x)<64) {
    robotStage++;
    if(robotStage===matchActions.length) {
      showDialogue('Competition day','One point, with the robot we had','We stopped chasing the plan that failed. We played defense, opened a lane, and scored one clean point with a simpler machine. It was enough to win, and it taught us what to build next.','See what came next',enterCad);
    } else say(`${matchActions[robotStage-1].label} complete. Keep moving; the next job is ahead.`,3);
    return;
  }
  if(scene==='cad'&&cadPuzzleComplete&&!cadDriveActive&&!cadDriveScore&&!cadTimingActive&&Math.abs(player.x-1210)<100) {
    cadDriveActive=true;player.x=100;player.y=270;player.vx=0;player.vy=0;camera=0;
    say('Test drive: W/S move downfield and reverse, A/D steer. Reach the basket and press Space to lift-score.',5);
    return;
  }
  if(scene==='cad'&&cadDriveScore&&Math.abs(player.x-1210)<100) { teachRookie(); return; }
  if(scene==='lab'&&labPhase==='report'&&player.x>780&&player.x<950) {
    labVerifyIndex=labValues.indexOf(Math.max(...labValues));
    labVerifyCount=0;labPhase='verify';
    player.x=labPositions[labVerifyIndex];player.y=366;player.vx=0;player.vy=0;
    say(`The strongest was marker ${labVerifyIndex+1}. Return to it and sample two more peaks to see if the result holds.`,5);
    return;
  }
  if(scene==='lab'&&labPhase==='verify') {
    const nearest=labPositions.reduce((best,x,index)=>Math.abs(x-player.x)<Math.abs(labPositions[best]-player.x)?index:best,0);
    if(nearest!==labVerifyIndex||Math.abs(labPositions[nearest]-player.x)>48) { say('Return to the strongest marker before verifying it.',2.5); return; }
    const sample=levelMechanics.signal.sample(nearest,labPulseTime);
    if(!sample.close&&!sample.peak) { say('The signal is still climbing. Wait for the amber peak, then press E.',2); return; }
    labVerifyCount++;
    say(`Verification ${labVerifyCount}/2: ${sample.value} dBm at marker ${nearest+1}.`,2.5);
    if(labVerifyCount===2) {labPhase='final-report';say('The strongest point held through both checks. Return to the console and finish the log.',4);}
    return;
  }
  if(scene==='lab'&&labPhase==='final-report'&&player.x>780&&player.x<950) {
    labConclusion=true;
    showDialogue('The signal hunt','The strongest signal was at marker '+(labVerifyIndex+1),'I checked the strongest reading twice, and it held. The data did not hand me a perfect answer; it gave me evidence to test. That is how the bridge, the robot, and my confidence were built: try, learn, and make the next attempt together.','Finish the story',showEnding);
    return;
  }
  if(scene==='creek' && !Object.values(inventory).every(Boolean)) {
    const item=bridgeItems.filter(candidate=>!inventory[candidate.id]).sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
    if(item && Math.abs(item.x-player.x)<56) {
      inventory[item.id]=true;
      const collectionText={branchA:'Long branch found. It will need support before it can be a bridge.',branchB:'Second branch found. Together, these pieces can span more than one branch could.',grass:'Grass ties found. We can use them to hold the crossing together.'};
      say(collectionText[item.id],3);
      return;
    }
    if(item) { say('Move close to the material marked E to pick it up.',2.4); return; }
  }
  if (scene==='lab' && !labOpened && player.x>155 && player.x<260) {
    labOpened=true; player.x=labPositions[0]; player.y=366; player.vx=0;
    say('Signal hunt: move with A/D. Press E at each marker, compare the readings, then report at the signal console.',5);
  }
  else if (scene==='lab' && !labOpened) say('Move beside the rail marker and press E to start the signal hunt.',2.5);
  else if (scene==='lab' && labOpened && labPhase==='survey') recordLabReading();
  else if (scene==='creek' && !Object.values(inventory).every(Boolean)) say('Move beside a material and press E to pick it up.',2.4);
}

function showDialogue(kicker,title,message,button,action) {
  document.querySelector('#dialogue-kicker').textContent=kicker;
  document.querySelector('#dialogue-title').textContent=title;
  document.querySelector('#dialogue-text').textContent=message;
  document.querySelector('#dialogue-button').textContent=button;
  dialogueAction=action; dialogue.hidden=false; modalOpen=true;
}
document.querySelector('#dialogue-button').addEventListener('click',()=>{
  dialogue.hidden=true; modalOpen=false; const action=dialogueAction; dialogueAction=null; if(action) action();
});
document.querySelector('#start-button').addEventListener('click',()=>{
  started=true; titleScreen.hidden=true;
  showDialogue('The present','Construction','The bridge was gone. All that remained was a city sign: “Construction.” In this scene, I am standing at the place where the crossing used to be.', 'Turn back through memory',()=>say('Walk left down the trail. The screen will rewind to when the creek and the bridge were still there.',4));
});

function openBridgePuzzle() {
  if(bridgeAttemptSeen) return;
  bridgeAttemptSeen=true;
  showDialogue('Creek memory · first attempt','It looked strong enough','My friend and I balanced one big branch across two fallen logs. I stepped onto it. The branch snapped, and I fell into the fast, cold water.', 'Test the first idea',()=>{
    say('The branch gives way. For a moment, I laugh so no one sees how disappointed I am.',3.5);
    showDialogue('After the fall','Okay. That did not work.','I was mad at the broken plan, but I was already looking for another way across. I knew a better bridge would need more than one branch.', 'Build the crossing together',openBridgeBuilder);
  });
}

const bridgeCanvas=document.querySelector('#bridge-builder');
const bridgeCtx=bridgeCanvas.getContext('2d');
let bridgeParts=[];
let draggedBridgePart=null;
let bridgeDragOffset={x:0,y:0};
function openBridgeBuilder() {
  modalOpen=true;
  document.querySelector('#puzzle-kicker').textContent='The creek · build it together';
  document.querySelector('#puzzle-title').textContent='Make a way across';
  document.querySelector('#puzzle-description').textContent='There are no perfect parts here. Build a crossing from what we found: lay the two logs in a straight line across the gap, place the branch across their center, then tie both joints with grass.';
  bridgeCanvas.hidden=false;
  const feedback=document.querySelector('#puzzle-feedback');
  const done=document.querySelector('#puzzle-done');
  feedback.textContent='Pick up a material below and place it across the water.';
  done.textContent='Test the bridge'; done.hidden=true;
  bridgeParts=[
    {id:'logA',kind:'log',x:20,y:256,sourceX:20,sourceY:256,w:126,h:17,targetX:180,targetY:132,target:{x:180,y:121,w:200,h:38},placed:false},
    {id:'logB',kind:'log',x:164,y:256,sourceX:164,sourceY:256,w:126,h:17,targetX:380,targetY:132,target:{x:380,y:121,w:200,h:38},placed:false},
    {id:'brace',kind:'branch',x:316,y:247,sourceX:316,sourceY:247,w:64,h:14,targetX:348,targetY:128,target:{x:330,y:120,w:160,h:38},placed:false},
    {id:'tieA',kind:'grass',x:410,y:253,sourceX:410,sourceY:253,w:35,h:13,targetX:363,targetY:127,target:{x:357,y:122,w:27,h:27},placed:false},
    {id:'tieB',kind:'grass',x:520,y:253,sourceX:520,sourceY:253,w:35,h:13,targetX:382,targetY:127,target:{x:376,y:122,w:27,h:27},placed:false}
  ];
  done.onclick=()=>{
    bridgeCanvas.hidden=true;
    puzzleLayer.hidden=true; modalOpen=false; bridgeBuilt=true;
    player.x=1220; player.y=320; player.vx=0; player.vy=0;
    say('The bridge shivers under my weight. This time, it holds.',4);
    showDialogue('The test','It held','We crossed it together, fixed it, and crossed it again. The bridge looked homemade, but it changed what felt possible.', 'Go to the far bank',()=>say('Walk across the repaired bridge. The memory will jump forward when the crossing is complete.',4));
  };
  puzzleLayer.hidden=false;
  drawBridgeBuilder();
}
function bridgePointerPosition(event) {
  const bounds=bridgeCanvas.getBoundingClientRect();
  return {x:(event.clientX-bounds.left)*bridgeCanvas.width/bounds.width,y:(event.clientY-bounds.top)*bridgeCanvas.height/bounds.height};
}
bridgeCanvas.addEventListener('pointerdown',event=>{
  const point=bridgePointerPosition(event);
  draggedBridgePart=[...bridgeParts].reverse().find(part=>!part.placed&&point.x>=part.x&&point.x<=part.x+part.w&&point.y>=part.y-6&&point.y<=part.y+part.h+6);
  if(!draggedBridgePart) return;
  bridgeDragOffset={x:point.x-draggedBridgePart.x,y:point.y-draggedBridgePart.y};
  bridgeCanvas.setPointerCapture(event.pointerId);
});
bridgeCanvas.addEventListener('pointermove',event=>{
  if(!draggedBridgePart) return;
  const point=bridgePointerPosition(event);
  draggedBridgePart.x=point.x-bridgeDragOffset.x; draggedBridgePart.y=point.y-bridgeDragOffset.y;
  drawBridgeBuilder();
});
bridgeCanvas.addEventListener('pointerup',event=>{
  if(!draggedBridgePart) return;
  const part=draggedBridgePart, point=bridgePointerPosition(event);
  const centerX=point.x-bridgeDragOffset.x+part.w/2, centerY=point.y-bridgeDragOffset.y+part.h/2;
  const target=part.target;
  if(centerX>=target.x&&centerX<=target.x+target.w&&centerY>=target.y&&centerY<=target.y+target.h) {
    part.x=part.targetX; part.y=part.targetY; part.placed=true;
    document.querySelector('#puzzle-feedback').textContent='That piece is in. Keep building the crossing.';
  } else {
    part.x=part.sourceX; part.y=part.sourceY;
    document.querySelector('#puzzle-feedback').textContent='Not quite. Try laying it across the gap or at a joint.';
  }
  draggedBridgePart=null;
  const complete=bridgeParts.every(piece=>piece.placed);
  document.querySelector('#puzzle-done').hidden=!complete;
  if(complete) document.querySelector('#puzzle-feedback').textContent='The bridge is together. Ready to test it?';
  drawBridgeBuilder();
});
function drawBridgeBuilder() {
  const g=bridgeCtx.createLinearGradient(0,0,0,300);g.addColorStop(0,'#9ccbd4');g.addColorStop(1,'#d7c89e');
  bridgeCtx.fillStyle=g;bridgeCtx.fillRect(0,0,760,300);
  bridgeCtx.fillStyle='#315746';bridgeCtx.fillRect(0,100,180,126);bridgeCtx.fillStyle='#709367';bridgeCtx.fillRect(0,100,180,13);
  bridgeCtx.fillStyle='#315746';bridgeCtx.fillRect(580,100,180,126);bridgeCtx.fillStyle='#709367';bridgeCtx.fillRect(580,100,180,13);

  // Far-bank park details: a blue park gate and simple trees make the destination visible.
  bridgeCtx.fillStyle='#f1ddbd';bridgeCtx.fillRect(612,132,92,64);
  bridgeCtx.fillStyle='#63816d';bridgeCtx.fillRect(620,140,76,48);
  bridgeCtx.fillStyle='#eef0cf';bridgeCtx.fillRect(629,149,58,30);
  bridgeCtx.fillStyle='#5d8cb1';bridgeCtx.fillRect(637,157,42,22);
  bridgeCtx.fillStyle='#2f5148';
  bridgeCtx.fillRect(594,112,7,64);bridgeCtx.fillRect(586,125,23,8);bridgeCtx.fillRect(589,116,17,10);
  bridgeCtx.fillRect(732,118,7,58);bridgeCtx.fillRect(724,130,23,8);bridgeCtx.fillRect(727,121,17,10);

  bridgeCtx.save();bridgeCtx.beginPath();bridgeCtx.rect(180,96,400,130);bridgeCtx.clip();
  for(let i=0;i<10;i++) {
    const x=180+((i*47+performance.now()*.045)%390), y=112+(i%4)*27;
    bridgeCtx.fillStyle=i%2?'#8bd0d088':'#a2ded177';
    bridgeCtx.fillRect(x,y,26,2);bridgeCtx.fillRect(x+8,y+3,13,1);
  }
  bridgeCtx.restore();
  bridgeCtx.fillStyle='#594d3a';bridgeCtx.fillRect(0,226,760,74);bridgeCtx.fillStyle='#846d4b';bridgeCtx.fillRect(0,226,760,5);
  bridgeCtx.fillStyle='#344a43';bridgeCtx.font='bold 10px monospace';bridgeCtx.fillText('NEAR BANK',28,122);bridgeCtx.fillText('FAR BANK',633,122);
  bridgeCtx.fillStyle='#fff0c9';bridgeCtx.font='11px monospace';bridgeCtx.fillText('MATERIALS',20,246);
  bridgeCtx.fillStyle='#d5c28d';bridgeCtx.fillRect(20,274,720,1);
  bridgeCtx.fillStyle='#6b8c50';bridgeCtx.fillText('BRANCH',318,290);bridgeCtx.fillText('GRASS TIES',435,290);

  bridgeCtx.globalAlpha=.3;
  bridgeCtx.fillStyle='#d4b27a';bridgeCtx.fillRect(180,132,200,11);bridgeCtx.fillRect(380,132,200,11);
  bridgeCtx.fillStyle='#a98256';bridgeCtx.fillRect(348,128,64,14);
  bridgeCtx.fillStyle='#76583d';bridgeCtx.fillRect(1352-camera,362,13,44);bridgeCtx.fillRect(1336-camera,383,46,8);
  bridgeCtx.fillStyle='#bfd07c';bridgeCtx.fillRect(1328-camera,351,22,4);bridgeCtx.fillRect(1367-camera,351,22,4);
  bridgeCtx.strokeStyle='#d5dfad';bridgeCtx.lineWidth=3;
  bridgeCtx.beginPath();bridgeCtx.ellipse(369,136,6,9,0,0,Math.PI*2);bridgeCtx.ellipse(391,136,6,9,0,0,Math.PI*2);bridgeCtx.stroke();
  bridgeCtx.globalAlpha=1;

  for(const part of bridgeParts) {
    const x=Math.round(part.x),y=Math.round(part.y);
    if(part.kind==='log') {
      const length=part.placed?200:part.w;
      bridgeCtx.fillStyle='#5e4937';bridgeCtx.fillRect(x,y+3,length,part.h-3);bridgeCtx.fillStyle='#a98256';bridgeCtx.fillRect(x,y,length,part.h-5);
      bridgeCtx.fillStyle='#d2ad75';for(let stripe=18;stripe<length;stripe+=37)bridgeCtx.fillRect(x+stripe,y+3,3,7);
    } else if(part.kind==='branch') {
      bridgeCtx.fillStyle='#74583d';
      if(part.placed) {
        bridgeCtx.fillRect(x,y,64,14);
        bridgeCtx.fillStyle='#b69260';bridgeCtx.fillRect(x+4,y+3,56,4);
      } else {
        bridgeCtx.fillRect(x,y,64,14);
        bridgeCtx.fillStyle='#b69260';bridgeCtx.fillRect(x+4,y+3,56,4);
      }
    } else {
      bridgeCtx.fillStyle='#6b8c50';
      if(part.placed) {bridgeCtx.beginPath();bridgeCtx.ellipse(x+8,y+10,5,10,0,0,Math.PI*2);bridgeCtx.ellipse(x+8,y+10,2,7,0,0,Math.PI*2);bridgeCtx.fill();}
      else {bridgeCtx.fillRect(x,y+5,part.w,5);bridgeCtx.fillRect(x+5,y,4,13);bridgeCtx.fillRect(x+15,y+2,4,11);bridgeCtx.fillRect(x+26,y+1,4,12);}
    }
  }
}

function enterRobot() {
  scene='robot';camera=0;robotBeat=0;robotHitCooldown=0;robotGoalHint=false;robotTime=0;robotStage=0;resetPlayer(80);
  showDialogue('A few days before competition','The mechanism would not work','Our planned mechanism failed with days left. Instead of rebuilding everything, we made a simpler match plan: set defense, clear a lane, and finish with one reliable point.','Run the match',()=>say('Jump or dash through the field blockers. Stop at each marked station and press E for the next play.',4));
}
function enterCad() {
  scene='cad';camera=0;cadPuzzleOpened=false;cadPuzzleComplete=false;cadDriveActive=false;cadDriveScore=false;cadTimingActive=false;cadTimingTime=0;cadTimingStep=0;teachStep=0;resetPlayer(80);
  showDialogue('After competition','A screen full of parts','The experienced CAD students had graduated. I had no idea how to constrain a model. Each part moved, but the assembly would not hold.','Open the live model',()=>say('Move right to the workbench. Watch each node and press E when it reaches the amber window.',4));
}
function openCadPuzzle() {
  cadTimingActive=true;cadTimingTime=0;cadTimingStep=0;
  cadReview.hidden=false;
  player.x=800;player.vx=0;player.vy=0;
  say('Live CAD review: press E when each moving node enters the amber alignment window.',5);
}
function teachRookie() {
  const moments=[
    'I showed one small step: start at the frame, not the flashing toolbars.',
    'They added the wheels, and we checked whether the whole robot stayed centered.',
    'They tried the slide. It caught because the part was not fully constrained.',
    'We fixed the fit together, then checked the arm and claw against the bumper.',
    'The rookie moved the final piece themselves. I was not just teaching CAD; I was remembering how I learned.'
  ];
  if(teachStep>=moments.length) {
    showDialogue('Later','Now I can pass it on','I went from not knowing where to start to helping lead the hardware team. Teaching made the distance between those moments feel real.','Head to the lab',enterLab);
    return;
  }
  say(moments[teachStep],4);
  teachStep++;
  if(teachStep===moments.length) say('One more pass: talk through the finished robot, then press E to finish teaching.',5);
}
function enterLab() { scene='lab';camera=0;labOpened=false;labComplete=false;labConclusion=false;labPhase='survey';labVerifyIndex=0;labVerifyCount=0;labPulseTime=0;labPerfectSamples=0;labSamples.fill(false);labValues.fill(null);resetPlayer(80);say('Final challenge: follow the live signal, sample all three markers near a peak, then verify the strongest result.',5); }
function recordLabReading() {
  const nearest=labPositions.reduce((best,x,index)=>Math.abs(x-player.x)<Math.abs(labPositions[best]-player.x)?index:best,0);
  if(Math.abs(labPositions[nearest]-player.x)>48) { say('Move close to a rail marker before taking a reading.',2.5); return; }
  if(labSamples[nearest]) { say('You already recorded this spot. Try another marker.',2.2); return; }
  labSamples[nearest]=true;
  const sample=levelMechanics.signal.sample(nearest,labPulseTime);
  if(sample.peak)labPerfectSamples++;
  labValues[nearest]=sample.value;
  say(`${sample.value} dBm sampled${sample.peak?' at the signal peak!':sample.close?' — close to the peak.':'.'}`,3);
  if(labSamples.every(Boolean)) {
    labComplete=true;labPhase='report';
    say(`Three readings logged. ${labPerfectSamples} peak sample${labPerfectSamples===1?'':'s'} captured. Compare them, then report at the console.`,5);
  }
}
function loopBack() {
  cycle++; scene='creek'; camera=0; bridgeBuilt=false; bridgePuzzleOpened=false; creekCrossed=false; bridgeAttemptSeen=false;
  inventory.branchA=false; inventory.branchB=false; inventory.grass=false; resetPlayer(205);
  showDialogue('Another pass','The sign is still there','The creek is familiar now. The bridge is still gone, and I still want to see what I can make.','Look around',()=>say('The water keeps moving. The trail is still here.',3));
}
function resetPlayer(x) { player.x=x; player.y=366; player.vx=0; player.vy=0; player.grounded=true; player.coyote=0; player.jumpBuffer=0; player.dashTime=0; player.dashCooldown=0; }

function onKeyDown(e) {
  if(gameEnded) return;
  const k=e.code==='Space'?' ':e.key.toLowerCase();
  if(['arrowleft','arrowright','arrowup','arrowdown',' ','shift','e','a','d','w','s'].includes(k)) e.preventDefault();
  if(keys.has(k)) return;
  keys.add(k);
  if(k===' '&&scene==='cad'&&cadDriveActive) {
    if(player.x>1370&&player.x<1510&&player.y>205&&player.y<340) {
      cadDriveActive=false;cadDriveScore=true;player.x=1210;player.y=366;player.vx=0;player.vy=0;camera=0;
      showDialogue('First test','One point. The robot held together.','The model was more than a picture now. It could drive, clear the lane, and score. The rookie looked at the mechanism, then at me, ready to try it for themselves.','Bring it back to the workbench',()=>say('Return to the rookie and press E. Show them the same first step someone showed you.',5));
    } else say('Line up inside the scoring lane, then press Space to lift-score.',2.5);
    return;
  }
  if((k===' '||k==='arrowup'||k==='w') && started && !modalOpen && !(scene==='cad'&&cadDriveActive)) {
    player.jumpBuffer=.14;
    if(player.grounded||player.coyote>0) {
      player.vy=-510; player.grounded=false; player.coyote=0; player.jumpBuffer=0;
    }
  }
  if(k==='e') interact();
  if(k==='shift' && started && !modalOpen && player.dashCooldown<=0) {
    const dir=(keys.has('arrowleft')||keys.has('a'))?-1:(keys.has('arrowright')||keys.has('d'))?1:player.facing;
    player.vx=dir*600; player.vy=0; player.dashTime=.14; player.dashCooldown=.55; player.facing=dir;
  }
}
window.addEventListener('keydown',onKeyDown); window.addEventListener('keyup',e=>keys.delete(e.code==='Space'?' ':e.key.toLowerCase()));

function update(dt) {
  if(!started||modalOpen||gameEnded) return;
  dt=Math.min(dt,.033);
  if(scene==='cad'&&cadTimingActive) {
    cadTimingTime+=dt;
    captionTime=Math.max(0,captionTime-dt);
    return;
  }
  if(scene==='lab'&&labOpened&&(labPhase==='survey'||labPhase==='verify'))labPulseTime+=dt;
  if(scene==='robot')robotTime+=dt;
  if(scene==='cad'&&cadDriveActive) {
    const forward=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0);
    const steer=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0);
    const oldX=player.x,oldY=player.y;
    player.vx=forward?clamp(player.vx+forward*520*dt,-145,245):player.vx*Math.pow(.12,dt);
    player.vy=steer?clamp(player.vy+steer*620*dt,-220,220):player.vy*Math.pow(.08,dt);
    player.x=clamp(player.x+player.vx*dt,55,worldWidth-55);
    player.y=clamp(player.y+player.vy*dt,100,440);
    const barriers=[{x:420,y:90,w:54,h:185},{x:760,y:265,w:54,h:190},{x:1085,y:90,w:54,h:185}];
    for(const wall of barriers) if(player.x+25>wall.x&&player.x-25<wall.x+wall.w&&player.y+18>wall.y&&player.y-18<wall.y+wall.h) {
      player.x=oldX;player.y=oldY;player.vx=-55;player.vy=0;say('The chassis clipped the barrier. Steer through the open side.',2.2);break;
    }
    camera+=(clamp(player.x-350,0,worldWidth-W)-camera)*Math.min(1,dt*7);
    captionTime=Math.max(0,captionTime-dt);
    return;
  }
  if(player.grounded) player.coyote=.11; else player.coyote=Math.max(0,player.coyote-dt);
  player.jumpBuffer=Math.max(0,player.jumpBuffer-dt);
  player.dashCooldown=Math.max(0,player.dashCooldown-dt); player.dashTime=Math.max(0,player.dashTime-dt);
  const left=keys.has('arrowleft')||keys.has('a'), right=keys.has('arrowright')||keys.has('d');
  const input=(right?1:0)-(left?1:0);
  if(scene==='lab'&&labOpened&&(labPhase==='survey'||labPhase==='verify')) {
    player.vx=0; player.x=clamp(player.x+input*210*dt,labPositions[0],labPositions[2]); player.y=366; player.vy=0; player.grounded=true;
  } else if(player.dashTime<=0) {
    const acceleration=player.grounded?1750:1200;
    if(input) { player.vx=clamp(player.vx+input*acceleration*dt,-270,270); player.facing=input; }
    else player.vx*=Math.pow(player.grounded?.0001:.24,dt);
  }
  if(player.jumpBuffer>0 && player.coyote>0 && !(scene==='lab'&&labOpened&&!labComplete)) { player.vy=-510; player.grounded=false; player.coyote=0; player.jumpBuffer=0; }
  // Variable jump height and a gentle, controllable fall replace the previous floaty drop.
  const holdingJump=keys.has(' ')||keys.has('arrowup')||keys.has('w');
  let gravity=holdingJump&&player.vy<0?1150:1550;
  if(scene==='lab'&&labOpened&&!labComplete) gravity=0;
  if(player.dashTime>0) player.vy=0;
  else player.vy=Math.min(player.vy+gravity*dt,560);
  if(!holdingJump && player.vy< -180) player.vy=-180;
  if(scene!=='lab' || !labOpened || labComplete) player.x=clamp(player.x+player.vx*dt,8,worldWidth-player.w-8);
  const oldY=player.y; player.y+=player.vy*dt;
  player.grounded=false;
  const floor=400;
  const creekGap=scene==='creek'&&player.x+player.w>1210&&player.x<1515;
  if(!creekGap || bridgeBuilt) {
    const surface=creekGap?365:floor;
    if(player.y+player.h>=surface) { player.y=surface-player.h; player.vy=0; player.grounded=true; }
  } else if(player.y>H) {
    player.x=1148; player.y=floor-player.h; player.vx=0; player.vy=0; say('Cold water. The far bank is still waiting.',2.5);
  }
  // A few safe ledges make the creek route feel like a short platforming climb.
  let ledges=[];
  if(scene==='creek') ledges=[{x:595,y:345,w:95},{x:1035,y:320,w:110}];
  else if(scene==='robot') ledges=[{x:420,y:340,w:100},{x:780,y:320,w:110},{x:1120,y:345,w:130}];
  else if(scene==='cad') ledges=[{x:340,y:325,w:100},{x:680,y:290,w:130},{x:1010,y:330,w:120}];
  for(const p of ledges) if(player.x+player.w>p.x && player.x<p.x+p.w && oldY+player.h<=p.y && player.y+player.h>=p.y && player.vy>=0) { player.y=p.y-player.h; player.vy=0; player.grounded=true; }
  if(scene==='creek') {
    for(const thorn of thorns) if(Math.abs(player.x-thorn)<20 && player.y+player.h>=floor-1) {
      player.x=Math.max(8,thorn-32); player.vx=-1; player.invuln=.45; say('A thorn catches your sleeve. You shake it off and try the jump again.',2.6);
    }
    if(Object.values(inventory).every(Boolean) && !bridgePuzzleOpened && !modalOpen && dialogue.hidden) {bridgePuzzleOpened=true;openBridgePuzzle();}
    if(bridgeBuilt && player.x>1515 && !creekCrossed) {
      creekCrossed=true;
      scene='opening'; camera=0; resetPlayer(620);
      showDialogue('Months later','The bridge was gone again','All those months of work had disappeared. I was back beside the familiar sign, frustrated, but already wondering what I could build next.','Continue the story',enterRobot);
    }
  }
  if(scene==='opening'&&player.x<390) {
    scene='creek';camera=0;resetPlayer(80);
    bridgeIntroShown=true;
    showDialogue('Memory rewind','Before the bridge disappeared','This is earlier: the creek was still crossed only in the way we imagined it could be. Push through the bushes and find useful pieces for a first bridge.', 'Enter the memory',()=>say('The farther you go, the thicker the blackberry bushes become.',3.5));
  }
  if(scene==='robot') {
    const beats=[330,700,1080];
    const messages=['We had days left.','A chassis, a lift, and no working original plan.','We tested one small strategy, then changed it when it failed.'];
    if(robotBeat<3&&player.x>beats[robotBeat]) {say(messages[robotBeat],2.7);robotBeat++;}
    robotHitCooldown=Math.max(0,robotHitCooldown-dt);
    for(const [index,hazard] of [520,920,1280].entries()) if(robotHitCooldown<=0&&Math.abs(player.x-hazard)<24&&player.grounded) {
      const warning=levelMechanics.match.blockerLit(robotTime,index);
      const dashed=player.dashTime>0;
      if(dashed&&warning) {
        robotHitCooldown=.45;
        say('Timed break! The blocker was open.',1.8);
      } else {
        player.x=Math.max(80,hazard-54);player.vx=-90;player.invuln=.3;player.dashTime=0;robotHitCooldown=.8;
        say(dashed?'The blocker is closed. Wait for its gold flash, then Shift.':'That approach fails. Jump over it or wait for the gold flash, then Shift.',2.5);
      }
    }
  }
  if(scene==='cad') {
    if(player.x>800&&!cadPuzzleOpened&&!cadPuzzleComplete) {cadPuzzleOpened=true;openCadPuzzle();}
    if(cadPuzzleComplete&&player.x>1130&&player.x<1340&&captionTime<=0) say('The rookie is waiting. Press E to teach one step.',1.8);
  }
  if(scene==='lab'&&labConclusion&&player.x>1480) {
    player.x=1450;
    say('The story is complete. Every answer can become someone else’s starting point.',5);
  }
  player.invuln=Math.max(0,player.invuln-dt);
  camera+=(clamp(player.x-350,0,worldWidth-W)-camera)*Math.min(1,dt*7);
  captionTime=Math.max(0,captionTime-dt);
}

function drawMountainLayer(color,base,amplitude,step,parallax) {
  ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(0,H);
  for(let x=-step;x<=W+step;x+=step) {
    const worldX=x+camera*parallax;
    const peak=base+Math.sin(worldX*.007)*amplitude+Math.sin(worldX*.017)*amplitude*.34;
    ctx.lineTo(x,peak);
  }
  ctx.lineTo(W,H); ctx.closePath(); ctx.fill();
}
function drawSky() {
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#75b8d1');g.addColorStop(.68,'#c6d7c5');g.addColorStop(1,'#e4c99f');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  for(let i=0;i<5;i++) {
    const x=((i*242-camera*.18)%(W+180)+W+180)%(W+180)-70, y=52+(i%3)*42;
    ctx.fillStyle='#e9eee0aa';ctx.fillRect(x,y,42,6);ctx.fillRect(x+12,y-5,28,6);ctx.fillRect(x+24,y+6,27,5);
  }
  drawMountainLayer('#9bbcc0',270,75,85,.12); drawMountainLayer('#668c91',330,62,75,.24); drawMountainLayer('#426a71',365,45,66,.4);
}
function drawPine(x,y,scale,color) {
  x=Math.round(x);ctx.fillStyle=color;
  ctx.fillRect(x-2,y,4,22*scale);ctx.fillRect(x-13*scale,y+7*scale,26*scale,5*scale);
  ctx.fillRect(x-10*scale,y+2*scale,20*scale,5*scale);ctx.fillRect(x-7*scale,y-3*scale,14*scale,6*scale);
}
function drawOpening() {
  drawSky();
  for(let i=0;i<18;i++) drawPine(i*68-(camera*.5%68),314+(i%3)*8,.9+(i%3)*.13,'#315b57');
  ctx.fillStyle='#445649';ctx.fillRect(0,395,W,145);ctx.fillStyle='#a08a68';ctx.fillRect(0,415,W,24);
  ctx.fillStyle='#d4c69c';ctx.fillRect(478-camera,286,94,105);ctx.fillStyle='#817c67';ctx.fillRect(487-camera,295,76,64);
  drawPixelText('CONSTRUCTION',525-camera,320,9,'#273438');
  ctx.fillStyle='#455542';ctx.fillRect(560-camera,386,5,46);
}
function drawCreek() {
  drawSky();
  for(let i=0;i<22;i++) drawPine(i*58-(camera*.66%58),325+(i%4)*7,.8+(i%4)*.12,'#2c574e');
  // creek gap, broken branches, and the opposite park
  ctx.fillStyle='#3f5c50';ctx.fillRect(0,397,W,143);
  ctx.fillStyle='#d4c69c';ctx.fillRect(82-camera,288,92,102);ctx.fillStyle='#817c67';ctx.fillRect(90-camera,297,76,62);
  drawPixelText('CONSTRUCTION',94-camera,319,7,'#273438');ctx.fillStyle='#455542';ctx.fillRect(124-camera,386,5,39);
  ctx.fillStyle='#286f83';ctx.fillRect(1210-camera,357,390,183);
  ctx.fillStyle='#6cb6bf'; for(let i=0;i<12;i++) ctx.fillRect(1225+i*34-camera,376+(i%4)*25,24,3);
  if(bridgeBuilt) {
    ctx.fillStyle='#5e4937';ctx.fillRect(1206-camera,357,310,13);ctx.fillStyle='#a98256';ctx.fillRect(1206-camera,352,310,10);
    ctx.fillStyle='#76583d';ctx.fillRect(1352-camera,362,13,44);ctx.fillRect(1336-camera,383,46,8);
    ctx.fillStyle='#bfd07c';ctx.fillRect(1328-camera,351,22,4);ctx.fillRect(1367-camera,351,22,4);
  }
  ctx.fillStyle='#b5d3c4';ctx.fillRect(1515-camera,345,92,195);
  for(let i=0;i<9;i++) drawPine(1530+i*28-camera,375+(i%2)*14,.65,'#4b8067');
  ctx.fillStyle='#705b43';ctx.fillRect(1198-camera,379,20,18);ctx.fillRect(1174-camera,386,29,5);
  // thorny brambles
  for(const t of thorns) {
    const x=t-camera;ctx.fillStyle='#29433d';ctx.fillRect(x-22,385,44,14);
    for(let i=0;i<5;i++){ctx.fillStyle=i%2?'#344f45':'#566d50';ctx.fillRect(x-19+i*9,376-(i%2)*5,9,12);ctx.fillStyle='#c5d18f';ctx.fillRect(x-12+i*9,373-(i%2)*5,2,3);}
  }
  for(const item of bridgeItems) if(!inventory[item.id]) {
    const x=item.x-camera;ctx.fillStyle=item.id==='grass'?'#a4c87a':'#9e7953';
    if(item.id==='grass'){ctx.fillRect(x-13,387,26,4);ctx.fillRect(x-4,379,3,12);ctx.fillRect(x+5,381,3,10);}
    else {ctx.fillRect(x-18,386,36,6);ctx.fillRect(x-15,383,30,3);}
    ctx.fillStyle='#f4dda0';ctx.fillRect(x-2,368,4,4);
  }
  for(const p of [{x:595,y:345,w:95},{x:1035,y:320,w:110}]) {ctx.fillStyle='#926f4b';ctx.fillRect(p.x-camera,p.y,p.w,7);}
}
function drawRobot() {
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#f2bd72');g.addColorStop(1,'#d77759');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  drawMountainLayer('#ac7772',300,50,90,.18);
  ctx.fillStyle='#624d50';ctx.fillRect(0,400,W,140);
  // field tiles and simple robot illustration
  for(let i=0;i<6;i++){ctx.fillStyle=i%2?'#d7c278':'#eee1aa';ctx.fillRect(i*170-camera*.25,380,170,20);}
  ctx.fillStyle='#9b7962';ctx.fillRect(130-camera,368,64,10);ctx.fillRect(155-camera,348,8,22);ctx.fillStyle='#cf9d69';ctx.fillRect(140-camera,356,28,8);
  ctx.fillStyle='#425b68';ctx.fillRect(610-camera,330,120,50);ctx.fillStyle='#708b8a';ctx.fillRect(624-camera,314,92,22);
  ctx.fillStyle='#262f38';ctx.fillRect(624-camera,371,28,20);ctx.fillRect(688-camera,371,28,20);
  ctx.fillStyle='#e7d6aa';ctx.fillRect(1460-camera,340,86,12);ctx.fillRect(1468-camera,352,8,36);ctx.fillRect(1530-camera,352,8,36);
  ctx.strokeStyle='#e9dcaa';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(1503-camera,340);ctx.lineTo(1503-camera,310);ctx.lineTo(1542-camera,310);ctx.stroke();
  for(let i=0;i<matchActions.length;i++) {
    const station=matchActions[i],x=station.x-camera,done=i<robotStage,active=i===robotStage;
    ctx.fillStyle=done?'#91bda0':active?'#f1d392':'#b8b8a0';
    ctx.fillRect(x-18,366,36,5);ctx.fillRect(x-3,337,6,29);ctx.fillRect(x-24,326,48,13);
    ctx.fillStyle='#263b39';ctx.font='bold 8px monospace';ctx.textAlign='center';ctx.fillText(String(i+1),x,335);ctx.textAlign='left';
  }
  for(const [index,x] of [520,920,1280].entries()) {
    const warning=levelMechanics.match.blockerLit(robotTime,index);
    ctx.fillStyle='#705d57';ctx.fillRect(x-camera-18,354,36,26);ctx.fillStyle='#d17e62';ctx.fillRect(x-camera-13,342,26,12);
    ctx.fillStyle=warning?'#ffe39a':'#aa554b';ctx.fillRect(x-camera-7,361,5,5);ctx.fillRect(x-camera+3,361,5,5);
    ctx.fillStyle='#f0c98e';ctx.fillRect(x-camera-20,333,40,3);
  }
  ctx.fillStyle='#f5e3be';ctx.fillRect(16,16,198,30);drawPixelText('MATCH DAY',30,28,9,'#33404a');
  ctx.fillStyle='#f1d392';ctx.font='bold 10px monospace';ctx.fillText(`MATCH PLAN ${robotStage}/3`,16,58);
}
function drawCad() {
  ctx.fillStyle='#17263b';ctx.fillRect(0,0,W,H);
  for(let x=0;x<W;x+=32){ctx.fillStyle='#243b50';ctx.fillRect(x,0,1,H);}for(let y=0;y<H;y+=32){ctx.fillStyle='#243b50';ctx.fillRect(0,y,W,1);}
  drawMountainLayer('#2c4b5d',330,45,90,.12);
  ctx.fillStyle='#26394b';ctx.fillRect(0,400,W,140);
  // floating bright CAD parts in a dark screen-like space
  ctx.fillStyle='#7db5ba';ctx.fillRect(180-camera,230,115,58);ctx.fillRect(205-camera,211,65,19);
  ctx.fillStyle='#e2b36b';ctx.fillRect(410-camera,197,80,88);ctx.fillRect(432-camera,177,35,20);
  ctx.fillStyle='#bf827a';ctx.fillRect(608-camera,248,110,38);ctx.fillRect(624-camera,232,78,16);
  ctx.fillStyle='#e8d8a6';ctx.fillRect(342-camera,316,272,6);ctx.fillRect(475-camera,286,6,85);
  ctx.fillStyle='#d0d7bd';ctx.fillRect(718-camera,313,27,72);ctx.fillRect(708-camera,302,48,16);
  ctx.fillStyle='#ecd79c';ctx.fillRect(770-camera,180,120,56);ctx.fillStyle='#5f7480';ctx.fillRect(779-camera,190,88,3);ctx.fillRect(779-camera,202,72,3);ctx.fillRect(779-camera,214,99,3);
  ctx.fillStyle='#617f8a';ctx.fillRect(1200-camera,346,26,44);ctx.fillStyle='#dba77d';ctx.fillRect(1204-camera,329,18,18);ctx.fillStyle='#d57768';ctx.fillRect(1195-camera,343,34,6);
}
function drawCadDrive() {
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#d7d2a6');g.addColorStop(1,'#78917d');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#42634e';ctx.fillRect(0,70,W,470);
  ctx.fillStyle='#52765a';ctx.fillRect(0,92,W,426);
  for(let x=-camera%80;x<W;x+=80) {ctx.fillStyle='#ffffff0b';ctx.fillRect(x,92,38,426);}
  ctx.strokeStyle='#e2d79c';ctx.lineWidth=3;ctx.setLineDash([18,16]);ctx.beginPath();ctx.moveTo(0,294);ctx.lineTo(W,294);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#d8d0a2';ctx.fillRect(0,78,W,14);ctx.fillRect(0,518,W,14);
  const barriers=[{x:420,y:90,w:54,h:185},{x:760,y:265,w:54,h:190},{x:1085,y:90,w:54,h:185}];
  for(const wall of barriers) {
    ctx.fillStyle='#394c4a';ctx.fillRect(wall.x-camera,wall.y,wall.w,wall.h);
    ctx.fillStyle='#d17e62';for(let stripe=0;stripe<wall.h;stripe+=22)ctx.fillRect(wall.x-camera,wall.y+stripe,wall.w,5);
    ctx.fillStyle='#f0dfa9';ctx.fillRect(wall.x-camera-4,wall.y-5,wall.w+8,5);ctx.fillRect(wall.x-camera-4,wall.y+wall.h,wall.w+8,5);
  }
  ctx.fillStyle='#d9c58d';ctx.fillRect(1370-camera,205,140,135);
  ctx.fillStyle='#344d52';ctx.fillRect(1380-camera,215,120,115);
  ctx.strokeStyle='#edcf81';ctx.lineWidth=5;ctx.strokeRect(1395-camera,230,90,82);
  ctx.fillStyle='#f3e7c9';ctx.font='bold 11px monospace';ctx.textAlign='center';ctx.fillText('SCORE ZONE',1440-camera,253);ctx.fillText('SPACE: LIFT',1440-camera,290);ctx.textAlign='left';
  ctx.fillStyle='#f5e3be';ctx.fillRect(18,16,230,32);drawPixelText('CAD TEST FIELD · 1 POINT',30,27,9,'#33404a');
}
function drawCadDriveRobot() {
  const x=Math.round(player.x-camera),y=Math.round(player.y);
  ctx.fillStyle='#17282e77';ctx.fillRect(x-25,y-17,52,38);
  ctx.fillStyle='#202b30';for(const wheelX of [-23,13])for(const wheelY of [-15,8])ctx.fillRect(x+wheelX,y+wheelY,10,8);
  ctx.fillStyle='#67b9b6';ctx.fillRect(x-18,y-13,36,26);
  ctx.fillStyle='#c2dfd0';ctx.fillRect(x-12,y-8,24,16);
  ctx.fillStyle='#d0b66e';ctx.fillRect(x+5,y-4,17,8);
  ctx.fillStyle='#d88e82';ctx.fillRect(x+18,y-7,8,14);
}
function drawLab() {
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#c7d8d3');g.addColorStop(1,'#b4b8a6');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  drawMountainLayer('#98b1aa',310,35,100,.1);
  ctx.fillStyle='#777e77';ctx.fillRect(0,402,W,138);
  // shelves and scattered projects
  ctx.fillStyle='#637974';ctx.fillRect(75-camera,178,174,118);ctx.fillStyle='#d6ddd0';ctx.fillRect(92-camera,195,140,83);
  ctx.fillStyle='#647b83';ctx.fillRect(286-camera,266,83,130);ctx.fillStyle='#293e48';ctx.fillRect(300-camera,284,55,76);
  ctx.fillStyle='#8a8774';ctx.fillRect(623-camera,244,150,30);ctx.fillRect(640-camera,274,14,84);ctx.fillRect(741-camera,274,14,84);
  // antenna rail
  ctx.fillStyle='#495953';ctx.fillRect(205-camera,374,586,7);
  for(const x of [230,490,750]) {ctx.fillStyle='#d3b877';ctx.fillRect(x-camera,360,5,32);}
  const antennaX=labOpened?clamp(player.x,labPositions[0],labPositions[2]):490;
  ctx.fillStyle='#364f55';ctx.fillRect(antennaX-camera-4,319,8,56);ctx.fillRect(antennaX-camera-1,319,32,4);
  ctx.fillStyle='#d47765';ctx.fillRect(antennaX-camera-4,312,8,8);
  if(labOpened) for(let i=0;i<labPositions.length;i++) {
    ctx.fillStyle=labSamples[i]?'#e78270':'#f1dd9b';ctx.fillRect(labPositions[i]-camera-4,354,9,10);
  }
  ctx.fillStyle='#344d52';ctx.fillRect(820-camera,342,72,48);ctx.fillStyle='#9fc8bb';ctx.fillRect(828-camera,350,56,28);
  ctx.fillStyle='#dfad69';ctx.fillRect(840-camera,356,7,5);ctx.fillRect(852-camera,362,7,5);ctx.fillRect(864-camera,352,7,5);
  ctx.fillStyle='#263f45';ctx.fillRect(790-camera,150,156,135);ctx.strokeStyle='#667f79';ctx.strokeRect(790-camera,150,156,135);
  ctx.fillStyle='#f0dfa9';ctx.font='bold 10px monospace';ctx.fillText('SIGNAL LOG',802-camera,166);
  ctx.strokeStyle='#73918a';ctx.beginPath();ctx.moveTo(807-camera,252);ctx.lineTo(931-camera,252);ctx.stroke();
  for(let i=0;i<3;i++) {
    const x=817+i*40-camera;
    ctx.fillStyle='#76847c';ctx.fillRect(x,187,20,65);
    if(labValues[i]!==null) {
      const barHeight=clamp(100+labValues[i],12,60);
      ctx.fillStyle=['#7cc5a8','#d4c779','#e28d73'][i];ctx.fillRect(x,252-barHeight,20,barHeight);
      drawPixelText(String(labValues[i]),x-1,258,7,'#edf0da');
    } else {
      ctx.fillStyle='#c1cdbd';ctx.fillRect(x+8,236,4,4);
      drawPixelText(`P${i+1}`,x+3,258,7,'#edf0da');
    }
  }
  ctx.fillStyle='#384f4d';ctx.fillRect(30,17,215,29);drawPixelText('SENSOR SYSTEMS LAB',42,28,8,'#e1e4d5');
}
function drawPixelText(string,x,y,size,color) {
  ctx.fillStyle=color;ctx.font=`bold ${size}px monospace`;ctx.textBaseline='top';ctx.fillText(string,Math.round(x),Math.round(y));ctx.textBaseline='alphabetic';
}
function drawInteractPrompt(text,x,y) {
  const label=`E  ${text}`;
  const scale=Math.max(1,W/canvas.getBoundingClientRect().width);
  const unit=Math.max(1,Math.round(scale));
  ctx.font=`bold ${11*scale}px monospace`;
  const width=ctx.measureText(label).width+18*scale,height=21*scale;
  const left=Math.round(x-width/2),top=Math.round(y-23*scale);
  ctx.fillStyle='#172a2be8';ctx.fillRect(left,top,width,height);
  ctx.strokeStyle='#e7d49c';ctx.lineWidth=unit;ctx.strokeRect(left+.5,top+.5,width-1,height-1);
  ctx.fillStyle='#f4d98d';ctx.fillText('E',left+7*scale,top+14*scale);
  ctx.fillStyle='#f4f0dc';ctx.fillText(text,left+22*scale,top+14*scale);
}
function drawInteractionPrompts() {
  if(scene==='creek') {
    const item=bridgeItems.filter(candidate=>!inventory[candidate.id]).sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
    if(item&&Math.abs(item.x-player.x)<56)drawInteractPrompt('PICK UP',item.x-camera,364);
  } else if(scene==='robot'&&robotStage<matchActions.length&&Math.abs(player.x-matchActions[robotStage].x)<64) {
    drawInteractPrompt('PLAY',matchActions[robotStage].x-camera,311);
  } else if(scene==='cad'&&cadPuzzleComplete&&!cadDriveActive&&!cadDriveScore&&Math.abs(player.x-1210)<100) {
    drawInteractPrompt('TEST DRIVE',1210-camera,317);
  } else if(scene==='cad'&&cadDriveScore&&Math.abs(player.x-1210)<100) {
    drawInteractPrompt('TEACH',1210-camera,317);
  } else if(scene==='lab') {
    if(!labOpened&&player.x>155&&player.x<260)drawInteractPrompt('START',205-camera,305);
    else if(labOpened&&labPhase==='survey') {
      const nearest=labPositions.reduce((best,x,index)=>Math.abs(x-player.x)<Math.abs(labPositions[best]-player.x)?index:best,0);
      if(Math.abs(labPositions[nearest]-player.x)<48&&!labSamples[nearest])drawInteractPrompt('SAMPLE',labPositions[nearest]-camera,301);
    } else if(labPhase==='verify'&&Math.abs(player.x-labPositions[labVerifyIndex])<48) {
      drawInteractPrompt(`VERIFY ${labVerifyCount+1}/2`,labPositions[labVerifyIndex]-camera,301);
    } else if((labPhase==='report'||labPhase==='final-report')&&Math.abs(player.x-850)<100) {
      drawInteractPrompt(labPhase==='report'?'COMPARE':'FINISH LOG',850-camera,145);
    }
  }
}
function drawPlayer() {
  if(player.invuln>0 && Math.floor(performance.now()/65)%2===0) return;
  const x=Math.round(player.x-camera), y=Math.round(player.y);
  const moving=player.grounded&&Math.abs(player.vx)>25;
  const stride=moving?Math.floor(performance.now()/75)%2:0;

  ctx.fillStyle='#17282e55';ctx.fillRect(x+1,y+33,19,4);

  // Simple darker-skinned character
  ctx.fillStyle='#202d38';
  ctx.fillRect(x+3,y+29+stride,8,7);ctx.fillRect(x+13,y+29+(1-stride),8,7);
  ctx.fillStyle='#34414b';
  ctx.fillRect(x+5,y+21+stride,6,10);ctx.fillRect(x+12,y+21+(1-stride),6,10);

  ctx.fillStyle='#263743';ctx.fillRect(x+(player.facing>0?0:16),y+10,6,17);
  ctx.fillStyle='#182b3b';ctx.fillRect(x+4,y+8,15,16);
  ctx.fillStyle='#355667';ctx.fillRect(x+(player.facing>0?5:12),y+9,6,14);

  ctx.fillStyle='#805139';
  ctx.fillRect(x+(player.facing>0?1:18),y+11,4,12);ctx.fillRect(x+(player.facing>0?18:1),y+12,4,11);

  ctx.fillStyle='#79503a';ctx.fillRect(x+8,y+6,8,5);
  ctx.fillStyle='#794b35';ctx.fillRect(x+5,y,13,10);
  ctx.fillStyle='#b47a55';ctx.fillRect(x+(player.facing>0?5:16),y+4,2,4);
  ctx.fillStyle='#302923';ctx.fillRect(x+4,y-3,14,5);ctx.fillRect(x+3,y,5,4);ctx.fillRect(x+15,y+1,4,6);

  ctx.fillStyle='#161b1d';ctx.fillRect(x+(player.facing>0?13:8),y+4,2,2);

  // Static gold detail instead of moving red clothing or effects
  ctx.fillStyle='#d9bc7b';ctx.fillRect(x+9,y+10,5,2);
}
function drawHud() {
  if(captionTime>0) return;
  if(scene==='opening') caption.textContent='The bridge is gone. Turn back down the trail.';
  else if(scene==='creek') {
    const count=Object.values(inventory).filter(Boolean).length;
    caption.textContent=count
      ?`Creek memory · ${count} of 3 pieces found. We need enough useful parts to rebuild the crossing.`
      :(cycle?'Creek memory · the bridge is not gone yet. Find useful pieces along the trail.':'Creek memory · find branches and grass before trying a safe way across.');
  } else if(scene==='lab' && !labOpened) caption.textContent='Move near the rail and press E to begin.';
  else if(scene==='lab'&&labPhase==='report') caption.textContent='Three samples logged. Return to the console and press E to compare.';
  else if(scene==='lab'&&labPhase==='verify') caption.textContent=`Verify marker ${labVerifyIndex+1}: wait for the peak, then press E (${labVerifyCount}/2).`;
  else if(scene==='lab'&&labPhase==='final-report') caption.textContent='The result held. Return to the console and press E to finish the log.';
  else if(scene==='lab'&&labPhase==='survey') caption.textContent=`Samples: ${labSamples.filter(Boolean).length}/3. Watch the live meter; press E near its peak.`;
  else if(scene==='robot') caption.textContent=`Match plan ${robotStage}/3. Jump or dash the blockers, then press E at ${matchActions[robotStage]?.label||'the score station'}.`;
  else if(scene==='cad'&&cadDriveActive) caption.textContent='Test drive: W/S move downfield, A/D steer, Space lift-scores inside the basket.';
  else if(scene==='cad'&&cadPuzzleComplete&&!cadDriveScore) caption.textContent='The robot is assembled. Return to the controller and press E for a test drive.';
  else if(scene==='cad'&&cadDriveScore&&player.x>1130&&player.x<1340) caption.textContent='The rookie is waiting. Press E to show them one step.';
  else caption.textContent='';
}
function updateLevelPanels() {
  const stageOrder=['opening','creek','robot','cad','lab'];
  const currentIndex=stageOrder.indexOf(scene);
  document.querySelectorAll('#story-progress [data-stage]').forEach((step,index)=>{
    step.classList.toggle('current',index===currentIndex);
    step.classList.toggle('completed',index<currentIndex);
  });
  standardControls.forEach(control=>control.hidden=scene==='cad'&&cadDriveActive);
  cadDriveControls.hidden=!(scene==='cad'&&cadDriveActive);
  cadReview.hidden=!cadTimingActive;
  if(cadTimingActive) {
    const target=levelMechanics.cad.targets[cadTimingStep];
    cadStepLabel.textContent=`CONSTRAINT ${cadTimingStep+1} / 3  ·  ${['FRAME','WHEELS','LIFT'][cadTimingStep]}`;
    cadTargetWindow.style.left=`${(target-.075)*100}%`;
    cadTargetWindow.style.width='15%';
    cadNeedle.style.left=`${levelMechanics.cad.needle(cadTimingTime)*100}%`;
  }
  signalHud.hidden=!(scene==='lab'&&labOpened&&(labPhase==='survey'||labPhase==='verify'));
  if(!signalHud.hidden) {
    const pulse=levelMechanics.signal.pulse(labPulseTime);
    signalValue.textContent=`${Math.round(-60+pulse*18)} dBm`;
    signalMeterFill.style.width=`${pulse*100}%`;
    signalSampleMarks.forEach((mark,index)=>mark.classList.toggle('recorded',labSamples[index]));
  }
}
function draw() {
  ctx.clearRect(0,0,W,H);
  if(scene==='opening') drawOpening(); if(scene==='creek') drawCreek(); if(scene==='robot') drawRobot(); if(scene==='cad') cadDriveActive?drawCadDrive():drawCad(); if(scene==='lab') drawLab();
  if(scene==='cad'&&cadDriveActive)drawCadDriveRobot();else drawPlayer();
  drawInteractionPrompts();drawHud();updateLevelPanels();
  if(!bridgeCanvas.hidden) drawBridgeBuilder();
}
function loop(now) {
  const dt=(now-lastTime)/1000||0; lastTime=now; update(dt); draw(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const endingMessages=[
  'Still building: every answer can become someone else’s starting point.',
  'The bridge was gone. All that remained was a city sign: “Construction.”',
  'In this scene, I am standing at the place where the crossing used to be.',
  'Walk left down the trail. The screen will rewind to when the creek and the bridge were still there.'
];
let endingStep=0;
function showEnding() {
  modalOpen=true;
  endingScreen.hidden=false;
  endingStep=0;
  captionTime=0;
  drawEnding();
}
function drawEnding() {
  const message=endingMessages[endingStep];
  ctx.fillStyle='#17263b';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#e4c99f';ctx.font='bold 24px monospace';ctx.textAlign='center';
  ctx.fillText(message,Math.round(W/2),Math.round(H/2));
}
document.querySelector('#ending-screen').addEventListener('click',()=>{
  endingStep++;
  if(endingStep===endingMessages.length) {
    endingScreen.hidden=true;
    return;
  }
  drawEnding();
});
