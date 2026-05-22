let showStartText = true;

let colorPalette = [];
let paletteReady = false;

let soundFile;
let fft;
let fftReady = false;

let shapes = [];
let currentShapeType = "sphere";

let nextShapeDefaults = {
  sizeMult: 1,
  cwSpeed: 0,
  ccwSpeed: 0,
  paletteColor: null,
  alpha: 200,
  xShiftRange: 0
};

let mic;

let lastGlobalSpawn = 0;
const GLOBAL_SPAWN_DELAY = 2000; // 2 seconds

let lastFFTTrigger = {
  low: 0,
  mid: 0,
  high: 0
};

const FFT_COOLDOWN = 600; // ms


function preload() {
  soundFile = loadSound("theAA.mp3");
}



function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(RGB);
  noStroke();
  background(0);

  // Build palette AFTER p5 is initialized
  colorPalette = [
    color(42, 59, 117),
    color(51, 79, 116),
    color(28, 86, 136),
    color(6, 142, 177),
    color(98, 8, 114),
    color(150, 95, 165),
    color(149, 96, 162),
    color(165, 90, 142),
    color(197, 90, 122),
    color(133, 162, 124),
    color(38, 128, 68),
    color(46, 82, 64)
  ];
  paletteReady = true;

  // FFT setup
  fft = new p5.FFT(0.8, 1024);
  fft.setInput(soundFile);
  fftReady = true;

  mic = new p5.AudioIn();
mic.start();

}



function mousePressed() {
if (showStartText){ 
  showStartText = false; 
  userStartAudio(); 
  soundFile.loop();
  return; 
}
  spawnShape(getShapeFromIndex(floor(random(10))));
}


function draw() {
  
  if (showStartText) {
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(32);
  text("Please click to start", width / 2, height / 2);
  return; // stop draw() until user clicks
}

  if (!paletteReady || !fftReady) return;

  // Background fade
  fill(24, 6);
  rect(0, 0, width, height);



  // FFT triggers
  let spectrum = fft.analyze();
  let low = fft.getEnergy(20, 200) / 255;
  let mid = fft.getEnergy(200, 2000) / 255;
  let high = fft.getEnergy(2000, 8000) / 255;
  let now = millis(); // ← add this line

 if (low > 0.25 && now - lastFFTTrigger.low > FFT_COOLDOWN) {
  spawnShape(getShapeFromIndex(floor(random(0, 3)))); // sphere, box, cone
  lastFFTTrigger.low = now;
}

if (mid > 0.22 && now - lastFFTTrigger.mid > FFT_COOLDOWN) {
  spawnShape(getShapeFromIndex(floor(random(3, 7)))); // torus, ellipsoid, cylinder, plane
  lastFFTTrigger.mid = now;
}

if (high > 0.18 && now - lastFFTTrigger.high > FFT_COOLDOWN) {
  spawnShape(getShapeFromIndex(floor(random(7, 10)))); // tetra, gradient, linedot
  lastFFTTrigger.high = now;
}

  let micLevel = mic.getLevel();
micLevel = constrain(micLevel, 0, 0.25);

// mic overlays
if (micLevel < 0.01) drawLowPassNoise2D();
else if (micLevel > 0.06) drawHighPassLines2D();


  // Draw shapes
  for (let i = shapes.length - 1; i >= 0; i--) {
    let s = shapes[i];
    let age = millis() - s.createdAt;
    let lifeFrac = constrain(age / s.lifespan, 0, 1);
    let fadeAmt = 1 - lifeFrac;

    push();

    // jitter
    let phaseJ = s.jitterPhase + s.jitterFreq * frameCount;
    let ampJ = s.jitterAmp * (1 - 0.25 * lifeFrac);
    let jitterX = sin(phaseJ) * ampJ * (1 - lifeFrac);
    let jitterY = cos(phaseJ * 1.23) * ampJ * (1 - lifeFrac);

    translate(s.pos.x + jitterX, s.pos.y + jitterY);

    // rotation
    s.rot += s.rotSpeed * (1 + lifeFrac * 0.4);
    rotate(s.rot);

    // size
    let baseSize = 48 + 120 * (1 - lifeFrac);
    let finalSize = baseSize * (s.sizeMult || 1);

    // color
    let fillCol = s.baseCol;
    fill(red(fillCol), green(fillCol), blue(fillCol), 200 * fadeAmt);

    draw2DShape(s.type, finalSize, s);
    pop();

    if (fadeAmt <= 0) shapes.splice(i, 1);
  }
}


function spawnShape(type) {
  if (!paletteReady || !fftReady) return;

  
 // Always pick a fresh color for each new shape
nextShapeDefaults.paletteColor = random(colorPalette);
  let now = millis();
if (now - lastGlobalSpawn < GLOBAL_SPAWN_DELAY) {
  return; // too soon to spawn another shape
}
lastGlobalSpawn = now;



  let baseCol = nextShapeDefaults.paletteColor || random(colorPalette);
  if (!baseCol) baseCol = color(255, 0, 0); // emergency fallback

  // random position
  let x = random(width);
  let y = random(height);
  let pos = createVector(x, y);

  let lifespan = random(4000, 10000);
  let createdAt = millis();

  let jitterAmp = random(6, 28);
  let jitterPhase = random(TWO_PI);
  let jitterFreq = TWO_PI / 80;

  let shape = {
    type,
    pos,
    createdAt,
    lifespan,
    baseCol,
    rot: random(-PI, PI),
    rotSpeed: random(-0.01, 0.01),
   sizeMult: random(0.4, 2.8), // vary size per shape
    jitterAmp,
    jitterPhase,
    jitterFreq
  };

  shapes.push(shape);
}



function getShapeFromIndex(i) {
  const shapesList = [
    'sphere', 'box', 'cone', 'torus',
    'ellipsoid', 'cylinder', 'plane', 'tetra',
    'gradient', 'linedot'
  ];
  return shapesList[i % shapesList.length];
}



function draw2DShape(type, sSize, sObj) {
  switch (type) {
    case 'sphere':
      ellipse(0, 0, sSize, sSize);
      break;
    case 'box':
      rectMode(CENTER);
      rect(0, 0, sSize, sSize * 0.88, 8);
      break;
    case 'cone':
      push();
      rotate(-PI / 2);
      triangle(-sSize * 0.45, sSize * 0.55, sSize * 0.45, sSize * 0.55, 0, -sSize * 0.6);
      pop();
      break;
    case 'torus':
      ellipse(0, 0, sSize, sSize);
      fill(24, 18);
      ellipse(0, 0, sSize * 0.46, sSize * 0.46);
      break;
    case 'ellipsoid':
      ellipse(0, 0, sSize * 1.3, sSize * 0.78);
      break;
    case 'cylinder':
      rectMode(CENTER);
      rect(0, 0, sSize * 0.62, sSize * 1.18, sSize * 0.18);
      break;
    case 'plane':
      rectMode(CENTER);
      rect(0, 0, sSize * 1.12, sSize * 0.78, 14);
      break;
    case 'tetra':
      push();
      rotate(sObj.rot * 0.45);
      triangle(-sSize * 0.6, sSize * 0.45, 0, -sSize * 0.78, sSize * 0.6, sSize * 0.45);
      pop();
      break;
    case 'gradient':
      push();
      let h = sSize * 1.8;
      for (let y = -h / 2; y <= h / 2; y += 6) {
        let c1 = random(colorPalette);
        let c2 = random(colorPalette);
        let c = lerpColor(c1, c2, (sin(frameCount * 0.01 + y * 0.01) + 1) / 2);
        stroke(red(c), green(c), blue(c), 160);
        line(-sSize, y, sSize, y);
      }
      pop();
      break;
    case 'linedot':
      push();
      for (let i = 0; i < 20; i++) {
        let c = random(colorPalette);
        fill(red(c), green(c), blue(c), random(60, 200));
        ellipse(random(-sSize, sSize), random(-sSize, sSize), random(2, 8));
      }
      pop();
      break;
  }
}

function drawLowPassNoise2D() {
  push();
  for (let i = 0; i < 40; i++) {
    fill(255, 8);
    noStroke();
    ellipse(random(width), random(height), random(1, 6));
  }
  pop();
}

function drawHighPassLines2D() {
  push();
  stroke(240, random(18, 120));
  strokeWeight(random(0.6, 1.6));
  for (let i = 0; i < 18; i++) {
    line(random(width), random(height), random(width), random(height));
  }
  pop();
}

