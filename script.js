// Cute Claw Machine — starter game logic with realistic grab chances
// Works with press-and-hold buttons or keyboard arrows.
// Assets: put your PNG plushies in /assets/plushies and update the list below if you add more.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const DPR = Math.max(1, window.devicePixelRatio || 1);

// logical size kept at attributes; scale drawing for HiDPI
const WIDTH = canvas.width;
const HEIGHT = canvas.height;
canvas.style.imageRendering = "pixelated";
ctx.imageSmoothingEnabled = false;

// Colors
const PURPLE = "#7a64e6";
const LAVENDER = "#e8dcff";

// Prize box outside canvas
const prizeImg = document.getElementById("prizeImg");
const prizeBox = document.getElementById("prizeBox");
const prizeEmpty = prizeBox.querySelector(".prize-empty");

// Buttons
const btnLeft = document.getElementById("btnLeft");
const btnRight = document.getElementById("btnRight");
const btnDrop = document.getElementById("btnDrop");
const btnReset = document.getElementById("btnReset");

// Machine geometry
const topBarY = 12;
const glassInset = 10;
const playArea = {
  x: glassInset, y: glassInset + 24,
  w: WIDTH - glassInset*2, h: HEIGHT - (glassInset + 24) - 84
};

const slot = { x: 16, y: playArea.y + playArea.h + 10, w: 96, h: 56 };

// Claw with grab chance mechanics
const claw = {
  x: WIDTH/2 - 18, y: playArea.y - 2, w: 36, h: 20,
  speed: 2.2,
  dropSpeed: 3,
  riseSpeed: 3.2,
  carrying: null,
  state: "idle", // idle | moving | dropping | rising | toSlot | lowerSlot | raiseFromSlot
  grabStrength: 0.65, // base 65% chance to grab
  dropChance: 0.15 // 15% chance to drop while carrying
};

// Plushies with individual grab difficulties
const plushImagePaths = [
  "assets/plushies/plush_yellow.png",
  "assets/plushies/plush_pink.png",
  "assets/plushies/plush_blue.png",
  "assets/plushies/plush_green.png",
  "assets/plushies/plush_cat.png",
  "assets/plushies/plush_red.png"
];
const plushies = [];
const images = {};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// place plushies at random non-overlapping positions on the bottom half
function placePlushes() {
  const padding = 8;
  for (let i = 0; i < plushImagePaths.length; i++) {
    const img = images[plushImagePaths[i]];
    const w = 50, h = 50;
    let x, y, tries = 0, ok = false;
    while (!ok && tries++ < 100) {
      x = playArea.x + padding + Math.random()*(playArea.w - w - padding*2);
      y = playArea.y + playArea.h - h - 10 - Math.random()*50;
      ok = !plushies.some(p => Math.abs(p.x - x) < w && Math.abs(p.y - y) < h);
    }
    
    // Assign random difficulty to each plushie
    const difficulty = 0.7 + Math.random() * 0.4; // between 0.7 and 1.1
    
    plushies.push({ 
      x, y, w, h, img, 
      caught: false, 
      inSlot: false,
      difficulty: difficulty, // affects grab chance
      falling: false,
      fallSpeed: 0,
      horizontalVelocity: 0
    });
  }
}

// Calculate grab success chance based on position and plushie difficulty
function calculateGrabChance(plushie) {
  const clawCenterX = claw.x + claw.w/2;
  const plushCenterX = plushie.x + plushie.w/2;
  const distance = Math.abs(clawCenterX - plushCenterX);
  
  // Perfect alignment gives full strength, misalignment reduces it
  const alignmentBonus = Math.max(0, 1 - (distance / 30)); // 30px tolerance
  
  // Base chance modified by alignment and plushie difficulty
  let grabChance = claw.grabStrength * alignmentBonus / plushie.difficulty;
  
  // Ensure it's within reasonable bounds
  return Math.max(0.1, Math.min(0.9, grabChance));
}

// Drop a plushie and make it fall with physics
function dropPlushie(plushie) {
  plushie.caught = false;
  plushie.falling = true;
  plushie.fallSpeed = 0;
  plushie.fallAcceleration = 0.3;
  // Add some horizontal spread when dropping
  plushie.horizontalVelocity = (Math.random() - 0.5) * 2;
  claw.carrying = null;
}

// Reset game to initial state
function resetGame() {
  console.log("Resetting game...");
  
  // Reset claw
  claw.x = WIDTH/2 - 18;
  claw.y = playArea.y - 2;
  claw.carrying = null;
  claw.state = "idle";
  
  // Stop any movement
  moveDir = 0;
  
  // Reset prize display
  prizeEmpty.style.display = "block";
  prizeImg.style.display = "none";
  prizeImg.src = "";
  
  // Clear all plushies and regenerate
  plushies.length = 0;
  placePlushes();
}

// Input handling (press-and-hold)
let moveDir = 0; // -1 left, +1 right
function setMoveDir(dir) {
  if (claw.state === "idle" || claw.state === "moving") {
    moveDir = dir;
    claw.state = dir === 0 ? "idle" : "moving";
  }
}

function press(btn, on, off) {
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); on(); });
  window.addEventListener("pointerup", () => off());
  btn.addEventListener("touchstart", (e) => { e.preventDefault(); on(); });
  window.addEventListener("touchend", () => off());
}
press(btnLeft, () => setMoveDir(-1), () => setMoveDir(0));
press(btnRight, () => setMoveDir(1), () => setMoveDir(0));

btnDrop.addEventListener("click", () => tryDrop());
btnReset.addEventListener("click", () => resetGame());

// keyboard support
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") setMoveDir(-1);
  if (e.key === "ArrowRight") setMoveDir(1);
  if (e.key === " " || e.key === "Enter") tryDrop();
});
window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" && moveDir < 0) setMoveDir(0);
  if (e.key === "ArrowRight" && moveDir > 0) setMoveDir(0);
});

function tryDrop() {
  if (["idle","moving"].includes(claw.state)) {
    claw.state = "dropping";
  }
}

// Game loop
let last = performance.now();
function loop(now) {
  const dt = Math.min(32, now - last);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function update(dt) {
  // Horizontal movement only when allowed
  if (claw.state === "moving") {
    claw.x += moveDir * claw.speed * (dt/16);
    const minX = playArea.x + 8;
    const maxX = playArea.x + playArea.w - claw.w - 8;
    claw.x = Math.max(minX, Math.min(maxX, claw.x));
  }

  if (claw.state === "dropping") {
    claw.y += claw.dropSpeed * (dt/16);
    // Check for plush grab while dropping
    if (!claw.carrying) {
      const target = collidingPlush();
      if (target) {
        // Calculate grab success chance
        const grabChance = calculateGrabChance(target);
        const random = Math.random();
        
        console.log(`Grab attempt: ${(grabChance * 100).toFixed(1)}% chance, rolled ${(random * 100).toFixed(1)}%`);
        
        if (random < grabChance) {
          // Successful grab!
          target.caught = true;
          claw.carrying = target;
          claw.state = "rising";
        } else {
          // Failed grab - claw closes on nothing
          console.log("Grab failed!");
        }
      }
    }
    // Stop at floor
    const floor = playArea.y + playArea.h - 4 - claw.h;
    if (claw.y >= floor) {
      claw.y = floor;
      claw.state = "rising";
    }
  }

  if (claw.state === "rising") {
    // Check for random drop while rising
    if (claw.carrying && Math.random() < claw.dropChance * (dt/1000)) {
      console.log("Plushie dropped during transport!");
      dropPlushie(claw.carrying);
    }
    
    claw.y -= claw.riseSpeed * (dt/16);
    if (claw.y <= playArea.y - 2) {
      claw.y = playArea.y - 2;
      claw.state = "toSlot";
    }
  }

  if (claw.state === "toSlot") {
    // Check for drop while moving to slot (less likely)
    if (claw.carrying && Math.random() < claw.dropChance * 0.5 * (dt/1000)) {
      console.log("Plushie dropped while moving to slot!");
      dropPlushie(claw.carrying);
    }
    
    // auto-move to slot center
    const targetX = slot.x + slot.w/2 - claw.w/2;
    const dir = Math.sign(targetX - claw.x);
    claw.x += dir * (claw.speed * 1.3) * (dt/16);
    if (Math.abs(targetX - claw.x) < 1.2) {
      claw.x = targetX;
      claw.state = "lowerSlot";
    }
  }

  if (claw.state === "lowerSlot") {
    const targetY = slot.y - claw.h - 6;
    if (claw.y < targetY) {
      claw.y += claw.dropSpeed * (dt/16);
    } else {
      // release plush into slot
      if (claw.carrying) {
        claw.carrying.inSlot = true;
        claw.carrying.caught = false;
        // park the plush inside the slot
        const p = claw.carrying;
        p.x = slot.x + slot.w/2 - p.w/2;
        p.y = slot.y + slot.h - p.h - 6;
        // update prize panel
        prizeEmpty.style.display = "none";
        prizeImg.src = p.img.src;
        prizeImg.style.display = "block";
        claw.carrying = null;
        console.log("Prize won!");
      }
      claw.state = "raiseFromSlot";
    }
  }

  if (claw.state === "raiseFromSlot") {
    claw.y -= claw.riseSpeed * (dt/16);
    if (claw.y <= playArea.y - 2) {
      claw.y = playArea.y - 2;
      setMoveDir(0);
      claw.state = "idle";
    }
  }

  // Carry plush under the claw if any
  if (claw.carrying) {
    claw.carrying.x = claw.x + claw.w/2 - claw.carrying.w/2;
    claw.carrying.y = claw.y + claw.h - 2;
  }

  // Handle falling plushies
  for (const p of plushies) {
    if (p.falling && !p.inSlot) {
      // Apply gravity
      p.fallSpeed += p.fallAcceleration * (dt/16);
      p.y += p.fallSpeed * (dt/16);
      
      // Apply horizontal movement with friction
      p.x += p.horizontalVelocity * (dt/16);
      p.horizontalVelocity *= 0.98; // friction
      
      // Keep within play area bounds
      const minX = playArea.x + 8;
      const maxX = playArea.x + playArea.w - p.w - 8;
      p.x = Math.max(minX, Math.min(maxX, p.x));
      
      // Stop falling when hitting the ground
      const ground = playArea.y + playArea.h - p.h - 10;
      if (p.y >= ground) {
        p.y = ground;
        p.falling = false;
        p.fallSpeed = 0;
        p.horizontalVelocity = 0;
        
        // Check for collision with other plushies and adjust position
        let adjusted = false;
        for (let attempts = 0; attempts < 10; attempts++) {
          let collision = false;
          for (const other of plushies) {
            if (other !== p && !other.falling && !other.caught && !other.inSlot) {
              if (Math.abs(p.x - other.x) < p.w && Math.abs(p.y - other.y) < p.h) {
                // Move slightly to avoid overlap
                p.x += (Math.random() - 0.5) * 20;
                p.x = Math.max(minX, Math.min(maxX, p.x));
                collision = true;
                break;
              }
            }
          }
          if (!collision) break;
        }
      }
    }
  }
}

function collidingPlush() {
  // small grab zone below the claw
  const gx = claw.x, gy = claw.y + claw.h - 4, gw = claw.w, gh = 6;
  for (const p of plushies) {
    if (p.caught || p.inSlot) continue;
    if (gx < p.x + p.w && gx + gw > p.x && gy < p.y + p.h && gy + gh > p.y) {
      return p;
    }
  }
  return null;
}

function drawMachine() {
  // machine frame
  ctx.fillStyle = LAVENDER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // top bar
  ctx.fillStyle = PURPLE;
  ctx.fillRect(0, topBarY, WIDTH, 8);
  // glass box
  ctx.strokeStyle = PURPLE;
  ctx.lineWidth = 4;
  ctx.strokeRect(playArea.x, playArea.y, playArea.w, playArea.h);
  // slot
  ctx.strokeRect(slot.x, slot.y, slot.w, slot.h);
  ctx.fillStyle = "rgba(122,100,230,0.1)";
  ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
}

function drawClaw() {
  // rope
  ctx.fillStyle = "#777";
  ctx.fillRect(claw.x + claw.w/2 - 2, topBarY + 8, 4, claw.y - (topBarY + 8));

  // head
  ctx.fillStyle = "#bfc4ce";
  ctx.fillRect(claw.x, claw.y, claw.w, claw.h);
  ctx.strokeStyle = "#6b7180";
  ctx.lineWidth = 2;
  ctx.strokeRect(claw.x, claw.y, claw.w, claw.h);

  // simple arms
  ctx.beginPath();
  ctx.moveTo(claw.x + 2, claw.y + claw.h);
  ctx.lineTo(claw.x + 8, claw.y + claw.h + 12);
  ctx.moveTo(claw.x + claw.w - 2, claw.y + claw.h);
  ctx.lineTo(claw.x + claw.w - 8, claw.y + claw.h + 12);
  ctx.stroke();
}

function drawPlushes() {
  for (const p of plushies) {
    if (p.inSlot) continue; // slot plush drawn later
    ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
  }

  // plush being carried
  if (claw.carrying) {
    const p = claw.carrying;
    ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
  }

  // draw the one in slot (topmost)
  for (const p of plushies) {
    if (p.inSlot) {
      ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
    }
  }
}

function draw() {
  ctx.clearRect(0,0,WIDTH,HEIGHT);
  drawMachine();
  drawPlushes();
  drawClaw();
}

// Boot
(async function init(){
  // load images
  for (const src of plushImagePaths) {
    images[src] = await loadImage(src).catch(() => null);
    if (!images[src]) {
      // fallback if image can't load
      const cnv = document.createElement("canvas");
      cnv.width = 64; cnv.height = 64;
      const c = cnv.getContext("2d");
      c.fillStyle = "#ccc"; c.fillRect(0,0,64,64);
      images[src] = cnv;
    }
  }
  placePlushes();
  requestAnimationFrame(loop);
})();