/*
MINIMAL IMAGE → SOUND TOOL (p5.js + p5.sound)

Purpose:
- Upload one image
- Translate it into a simple grid
- Turn each column into a musical step
- Play / stop with one button
- Built to stay lightweight and phone-friendly

Use:
- Upload image
- Tap "Enable Audio" once on phone
- Press Play

Files needed:
- p5.js
- p5.sound.js
*/

let img;
let grid = [];
let cols = 16;
let rows = 10;

let fileInput, playBtn, audioBtn;
let isPlaying = false;
let currentStep = 0;
let lastStepTime = 0;
let bpm = 90;

let synth;
let audioReady = false;

function setup() {
  createCanvas(min(windowWidth, 900), min(windowHeight, 700));
  pixelDensity(1);
  noStroke();
  textFont('sans-serif');

  synth = new p5.PolySynth();

  fileInput = createFileInput(handleFile);
  fileInput.position(12, 12);

  audioBtn = createButton('Enable Audio');
  audioBtn.position(12, 42);
  audioBtn.mousePressed(enableAudio);

  playBtn = createButton('Play');
  playBtn.position(110, 42);
  playBtn.mousePressed(togglePlay);

  createPlaceholder();
  buildGrid();
}

function draw() {
  background(255);

  drawGridVisual();
  drawLabels();

  if (isPlaying && audioReady) {
    runSequencer();
  }
}

function createPlaceholder() {
  img = createGraphics(320, 320);
  img.pixelDensity(1);
  img.background(255);
  img.fill(0);
  img.textAlign(CENTER, CENTER);
  img.textSize(24);
  img.text('UPLOAD\nIMAGE', 160, 160);
}

function handleFile(file) {
  if (file.type === 'image') {
    loadImage(file.data, loaded => {
      // keep it small for reliability
      if (loaded.width > 500) loaded.resize(500, 0);
      if (loaded.height > 500) loaded.resize(0, 500);
      img = loaded;
      buildGrid();
      currentStep = 0;
    });
  }
}

async function enableAudio() {
  await userStartAudio();
  audioReady = true;
}

function togglePlay() {
  if (!audioReady) return;
  isPlaying = !isPlaying;
  if (isPlaying) {
    currentStep = 0;
    lastStepTime = millis();
  }
}

function buildGrid() {
  grid = [];

  let temp = createGraphics(cols, rows);
  temp.pixelDensity(1);
  temp.noSmooth();
  temp.background(255);
  temp.image(img, 0, 0, cols, rows);
  temp.loadPixels();

  for (let y = 0; y < rows; y++) {
    let rowData = [];
    for (let x = 0; x < cols; x++) {
      let idx = (x + y * cols) * 4;
      let r = temp.pixels[idx];
      let g = temp.pixels[idx + 1];
      let b = temp.pixels[idx + 2];
      let a = temp.pixels[idx + 3] / 255;

      let brightness = (r + g + b) / 3 / 255;
      let signal = (1 - brightness) * a; // darker = stronger
      rowData.push(constrain(signal, 0, 1));
    }
    grid.push(rowData);
  }
}

function drawGridVisual() {
  let box = getImageBox();
  let cw = box.w / cols;
  let ch = box.h / rows;

  fill(0);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let v = grid[y][x];
      if (v <= 0.05) continue;

      let s = min(cw, ch) * v * 0.95;
      rect(
        box.x + x * cw + (cw - s) * 0.5,
        box.y + y * ch + (ch - s) * 0.5,
        s,
        s
      );
    }
  }

  // playhead
  if (isPlaying) {
    noFill();
    stroke(255, 0, 0);
    strokeWeight(2);
    rect(box.x + currentStep * cw, box.y, cw, box.h);
    noStroke();
  }

  // border
  noFill();
  stroke(0);
  strokeWeight(1);
  rect(box.x, box.y, box.w, box.h);
  noStroke();
}

function getImageBox() {
  let margin = 80;
  let topUI = 90;
  let w = width - margin * 2;
  let h = height - topUI - margin;
  let x = margin;
  let y = topUI;
  return { x, y, w, h };
}

function runSequencer() {
  let stepLength = (60 / bpm) * 1000;

  if (millis() - lastStepTime >= stepLength) {
    playColumn(currentStep);
    currentStep = (currentStep + 1) % cols;
    lastStepTime = millis();
  }
}

function playColumn(col) {
  let notesPlayed = 0;

  for (let y = 0; y < rows; y++) {
    let v = grid[y][col];

    if (v > 0.28 && notesPlayed < 4) {
      let midi = rowToMidi(y);
      let freq = midiToFreq(midi);
      let velocity = map(v, 0.28, 1, 0.05, 0.22);

      synth.play(freq, velocity, 0, 0.18);
      notesPlayed++;
    }
  }
}

function rowToMidi(row) {
  // simple minor pentatonic
  let scale = [0, 3, 5, 7, 10];
  let reversed = rows - 1 - row;
  let octave = floor(reversed / scale.length);
  let degree = reversed % scale.length;
  return 48 + octave * 12 + scale[degree]; // base C3
}

function drawLabels() {
  fill(0);
  textSize(13);
  textAlign(LEFT, TOP);

  let status = audioReady ? (isPlaying ? 'Playing' : 'Ready') : 'Tap Enable Audio';
  text('Image → Sound Tool', 12, 72);
  text('Status: ' + status, 12, height - 40);
  text('Cols: ' + cols + '  Rows: ' + rows + '  BPM: ' + bpm, 12, height - 22);
}

function windowResized() {
  resizeCanvas(min(windowWidth, 900), min(windowHeight, 700));
}