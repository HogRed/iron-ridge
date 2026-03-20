// ============================================================
// GAME.JS - Engine, Player, Dialogue, Mini-games, Main Loop
// ============================================================
var IR = window.IR || {};

(function() {
  var S = IR.Sprites;
  var W = IR.World;
  var TILE = S.TILE_SIZE;
  var SCALE = S.SCALE;

  // Canvas setup
  var canvas = document.getElementById('gameCanvas');
  var ctx = canvas.getContext('2d');
  var LOGICAL_W = 320;
  var LOGICAL_H = 240;
  canvas.width = LOGICAL_W * SCALE;
  canvas.height = LOGICAL_H * SCALE;
  ctx.imageSmoothingEnabled = false;

  // ============================================================
  // INPUT SYSTEM
  // ============================================================
  var keys = {};
  var keysJustPressed = {};
  var mouseX = 0, mouseY = 0, mouseDown = false, mouseJustClicked = false;

  window.addEventListener('keydown', function(e) {
    if (!keys[e.key]) keysJustPressed[e.key] = true;
    keys[e.key] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Enter','Escape'].indexOf(e.key) >= 0) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', function(e) {
    keys[e.key] = false;
  });
  canvas.addEventListener('mousemove', function(e) {
    var rect = canvas.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) / SCALE;
    mouseY = (e.clientY - rect.top) / SCALE;
  });
  canvas.addEventListener('mousedown', function(e) {
    mouseDown = true;
    mouseJustClicked = true;
  });
  canvas.addEventListener('mouseup', function(e) {
    mouseDown = false;
  });

  function clearInputFrame() {
    keysJustPressed = {};
    mouseJustClicked = false;
  }

  function justPressed(key) {
    return keysJustPressed[key];
  }

  // ============================================================
  // GAME STATE
  // ============================================================
  var STATE = {
    TITLE: 'title',
    INTRO: 'intro',
    EXPLORE: 'explore',
    DIALOGUE: 'dialogue',
    MINIGAME: 'minigame',
    TRANSITION: 'transition',
    COMPLETE: 'complete',
  };

  var gameState = STATE.TITLE;
  var currentArea = 'dusty_trail';
  var camera = { x: 0, y: 0 };

  // Player state
  var player = {
    x: 2 * TILE,
    y: 7 * TILE,
    dir: 'right',
    frame: 0,
    animTimer: 0,
    speed: 2,
    moving: false,
  };

  // Game progress
  var progress = {
    metPete: false,
    tokens: {
      clustering: false,
      decisionTree: false,
      classification: false,
      reinforcement: false,
      neuralNet: false,
      gradientDescent: false,
    },
    gameComplete: false,
  };

  // Dialogue state
  var dialogue = {
    active: false,
    lines: [],
    currentLine: 0,
    displayedChars: 0,
    charTimer: 0,
    onComplete: null,
  };

  // Transition state
  var transition = {
    alpha: 0,
    fadeIn: false,
    target: null,
    tx: 0, ty: 0,
    timer: 0,
  };

  // Active minigame
  var activeMinigame = null;

  // Canyon gradient descent tracking
  var canyonCompleted = false;

  // ============================================================
  // RENDERING HELPERS
  // ============================================================
  function drawScaled(spriteCanvas, x, y) {
    if (!spriteCanvas) return;
    ctx.drawImage(spriteCanvas, 0, 0, spriteCanvas.width, spriteCanvas.height,
      Math.floor((x - camera.x) * SCALE), Math.floor((y - camera.y) * SCALE),
      spriteCanvas.width * SCALE, spriteCanvas.height * SCALE);
  }

  function drawRect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x * SCALE), Math.floor(y * SCALE),
      Math.floor(w * SCALE), Math.floor(h * SCALE));
  }

  function drawRectWorld(x, y, w, h, color) {
    drawRect(x - camera.x, y - camera.y, w, h, color);
  }

  function drawText(text, x, y, color, size, align) {
    ctx.fillStyle = color || '#ecf0f1';
    ctx.font = (size || 8) * SCALE + 'px monospace';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(text, Math.floor(x * SCALE), Math.floor(y * SCALE));
  }

  function drawTextShadow(text, x, y, color, size, align) {
    drawText(text, x + 1, y + 1, '#1a1c2c', size, align);
    drawText(text, x, y, color, size, align);
  }

  // Screen-space sprite draw (no camera offset)
  function drawSprite(spriteCanvas, x, y, s) {
    if (!spriteCanvas) return;
    s = s || 1;
    ctx.drawImage(spriteCanvas, 0, 0, spriteCanvas.width, spriteCanvas.height,
      Math.floor(x * SCALE), Math.floor(y * SCALE),
      Math.floor(spriteCanvas.width * s * SCALE), Math.floor(spriteCanvas.height * s * SCALE));
  }

  // Five-pointed star shape
  function drawStar(cx, cy, outerR, innerR) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var r = (i % 2 === 0) ? outerR : innerR;
      var angle = (i * Math.PI / 5) - Math.PI / 2;
      var x = cx + Math.cos(angle) * r;
      var y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // ============================================================
  // CAMERA
  // ============================================================
  function updateCamera() {
    var area = W.areas[currentArea];
    var mapW = area.width * TILE;
    var mapH = area.height * TILE;

    camera.x = player.x + TILE / 2 - LOGICAL_W / 2;
    camera.y = player.y + TILE / 2 - LOGICAL_H / 2;

    // Clamp camera
    if (camera.x < 0) camera.x = 0;
    if (camera.y < 0) camera.y = 0;
    if (camera.x > mapW - LOGICAL_W) camera.x = Math.max(0, mapW - LOGICAL_W);
    if (camera.y > mapH - LOGICAL_H) camera.y = Math.max(0, mapH - LOGICAL_H);
  }

  // ============================================================
  // PLAYER MOVEMENT & COLLISION
  // ============================================================
  function isBlocked(px, py) {
    var area = W.areas[currentArea];
    // Check all four corners of a slightly inset hitbox
    var inset = 3;
    var corners = [
      { x: px + inset, y: py + inset + 6 },
      { x: px + TILE - inset - 1, y: py + inset + 6 },
      { x: px + inset, y: py + TILE - inset - 1 },
      { x: px + TILE - inset - 1, y: py + TILE - inset - 1 },
    ];
    for (var i = 0; i < corners.length; i++) {
      var tx = Math.floor(corners[i].x / TILE);
      var ty = Math.floor(corners[i].y / TILE);
      if (tx < 0 || ty < 0 || tx >= area.width || ty >= area.height) continue;
      if (area.collision[ty] && area.collision[ty][tx]) return true;
    }
    // Check NPC collision
    var areaNpcs = W.npcs[currentArea] || [];
    for (var i = 0; i < areaNpcs.length; i++) {
      var npc = areaNpcs[i];
      var nx = npc.x * TILE, ny = npc.y * TILE;
      if (px + TILE - inset > nx && px + inset < nx + TILE &&
          py + TILE - inset > ny && py + inset < ny + TILE) {
        return true;
      }
    }
    return false;
  }

  function updatePlayer() {
    if (gameState !== STATE.EXPLORE) return;

    var dx = 0, dy = 0;
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) dx = -1;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) dx = 1;
    if (keys['ArrowUp'] || keys['w'] || keys['W']) dy = -1;
    if (keys['ArrowDown'] || keys['s'] || keys['S']) dy = 1;

    player.moving = (dx !== 0 || dy !== 0);

    if (player.moving) {
      if (dx < 0) player.dir = 'left';
      if (dx > 0) player.dir = 'right';
      if (dy < 0) player.dir = 'up';
      if (dy > 0) player.dir = 'down';

      var newX = player.x + dx * player.speed;
      var newY = player.y + dy * player.speed;

      if (!isBlocked(newX, player.y)) player.x = newX;
      if (!isBlocked(player.x, newY)) player.y = newY;

      // Clamp to area bounds
      var area = W.areas[currentArea];
      if (player.x < -TILE/2) player.x = -TILE/2;
      if (player.y < -TILE/2) player.y = -TILE/2;
      if (player.x > area.width * TILE - TILE/2) player.x = area.width * TILE - TILE/2;
      if (player.y > area.height * TILE - TILE/2) player.y = area.height * TILE - TILE/2;

      player.animTimer++;
      if (player.animTimer >= 12) {
        player.animTimer = 0;
        player.frame = 1 - player.frame;
      }
    } else {
      player.animTimer = 0;
      player.frame = 0;
    }

    // Check transitions
    checkTransitions();

    // Check interact
    if (justPressed(' ') || justPressed('Enter')) {
      tryInteract();
    }
  }

  function checkTransitions() {
    var trans = W.transitions[currentArea] || [];
    var pcx = Math.floor((player.x + TILE/2) / TILE);
    var pcy = Math.floor((player.y + TILE/2) / TILE);

    for (var i = 0; i < trans.length; i++) {
      var t = trans[i];
      if (pcx >= t.x && pcx < t.x + t.w && pcy >= t.y && pcy < t.y + t.h) {
        startTransition(t.target, t.tx * TILE, t.ty * TILE);
        return;
      }
    }
  }

  function startTransition(target, tx, ty) {
    gameState = STATE.TRANSITION;
    transition.fadeIn = true;
    transition.alpha = 0;
    transition.target = target;
    transition.tx = tx;
    transition.ty = ty;
    transition.timer = 0;
  }

  function updateTransition() {
    transition.timer++;
    if (transition.fadeIn) {
      transition.alpha = Math.min(1, transition.alpha + 0.05);
      if (transition.alpha >= 1) {
        // Switch area
        currentArea = transition.target;
        player.x = transition.tx;
        player.y = transition.ty;
        transition.fadeIn = false;

        // Special: Canyon triggers gradient descent
        if (currentArea === 'canyon' && !progress.tokens.gradientDescent) {
          // Will be triggered after fade-out
        }
      }
    } else {
      transition.alpha = Math.max(0, transition.alpha - 0.05);
      if (transition.alpha <= 0) {
        gameState = STATE.EXPLORE;

        // Check if canyon needs gradient descent minigame
        if (currentArea === 'canyon' && !progress.tokens.gradientDescent && !canyonCompleted) {
          canyonCompleted = true;
          startMinigame('minigame_gradient_descent');
        }
      }
    }
  }

  // ============================================================
  // NPC INTERACTION
  // ============================================================
  function tryInteract() {
    var areaNpcs = W.npcs[currentArea] || [];
    var px = player.x + TILE / 2;
    var py = player.y + TILE / 2;

    for (var i = 0; i < areaNpcs.length; i++) {
      var npc = areaNpcs[i];
      var nx = npc.x * TILE + TILE / 2;
      var ny = npc.y * TILE + TILE / 2;
      var dist = Math.sqrt((px - nx) * (px - nx) + (py - ny) * (py - ny));

      if (dist < TILE * 2) {
        startDialogue(npc.dialogueKey);
        return;
      }
    }
  }

  // ============================================================
  // DIALOGUE SYSTEM
  // ============================================================
  function startDialogue(key) {
    var dialogueList = W.dialogues[key];
    if (!dialogueList) return;

    // Find first matching dialogue
    for (var i = 0; i < dialogueList.length; i++) {
      if (dialogueList[i].condition(progress)) {
        dialogue.active = true;
        dialogue.lines = dialogueList[i].lines;
        dialogue.currentLine = 0;
        dialogue.displayedChars = 0;
        dialogue.charTimer = 0;
        dialogue.onComplete = dialogueList[i].onComplete || null;
        gameState = STATE.DIALOGUE;
        return;
      }
    }
  }

  function updateDialogue() {
    if (!dialogue.active) return;

    var line = dialogue.lines[dialogue.currentLine];
    if (!line) return;

    // Typewriter effect
    if (dialogue.displayedChars < line.text.length) {
      dialogue.charTimer++;
      if (dialogue.charTimer >= 2) {
        dialogue.charTimer = 0;
        dialogue.displayedChars++;
      }
    }

    // Advance on space/enter
    if (justPressed(' ') || justPressed('Enter')) {
      if (dialogue.displayedChars < line.text.length) {
        // Show full line immediately
        dialogue.displayedChars = line.text.length;
      } else {
        // Next line
        dialogue.currentLine++;
        dialogue.displayedChars = 0;
        dialogue.charTimer = 0;

        if (dialogue.currentLine >= dialogue.lines.length) {
          // Dialogue complete
          dialogue.active = false;
          var result = null;
          if (dialogue.onComplete) {
            result = dialogue.onComplete(progress);
          }
          if (typeof result === 'string' && result.startsWith('minigame_')) {
            startMinigame(result);
          } else {
            gameState = STATE.EXPLORE;
          }
        }
      }
    }
  }

  function drawDialogue() {
    if (!dialogue.active) return;

    var line = dialogue.lines[dialogue.currentLine];
    if (!line) return;

    var boxH = 60;
    var boxY = LOGICAL_H - boxH - 4;

    // Draw dialogue box background
    drawRect(4, boxY, LOGICAL_W - 8, boxH, 'rgba(26, 28, 44, 0.92)');
    drawRect(5, boxY + 1, LOGICAL_W - 10, boxH - 2, 'rgba(44, 62, 80, 0.95)');

    // Border
    ctx.strokeStyle = '#c49a6c';
    ctx.lineWidth = SCALE;
    ctx.strokeRect(4 * SCALE, boxY * SCALE, (LOGICAL_W - 8) * SCALE, boxH * SCALE);

    // Speaker name
    drawTextShadow(line.speaker, 10, boxY + 6, '#f1c40f', 7);

    // Text with typewriter
    var displayText = line.text.substring(0, dialogue.displayedChars);
    // Word wrap
    var words = displayText.split(' ');
    var lineStr = '';
    var ty = boxY + 20;
    var maxW = LOGICAL_W - 24;

    for (var i = 0; i < words.length; i++) {
      var testLine = lineStr + (lineStr ? ' ' : '') + words[i];
      ctx.font = (6 * SCALE) + 'px monospace';
      if (ctx.measureText(testLine).width / SCALE > maxW && lineStr) {
        drawText(lineStr, 10, ty, '#ecf0f1', 6);
        ty += 12;
        lineStr = words[i];
      } else {
        lineStr = testLine;
      }
    }
    if (lineStr) {
      drawText(lineStr, 10, ty, '#ecf0f1', 6);
    }

    // Continue indicator
    if (dialogue.displayedChars >= line.text.length) {
      var blink = Math.floor(Date.now() / 400) % 2;
      if (blink) {
        drawText('v', LOGICAL_W - 16, boxY + boxH - 14, '#f1c40f', 7);
      }
    }
  }

  // ============================================================
  // HUD
  // ============================================================
  function drawHUD() {
    // Area name
    var areaName = W.areaNames[currentArea] || currentArea;
    drawTextShadow(areaName, LOGICAL_W / 2, 4, '#f1c40f', 7, 'center');

    // Token count
    var count = 0;
    for (var k in progress.tokens) {
      if (progress.tokens[k]) count++;
    }
    drawTextShadow('Tokens: ' + count + '/6', LOGICAL_W - 4, 4, '#ecf0f1', 6, 'right');

    // Music indicator
    var musicLabel = IR.Music.isMuted() ? '[M] Music OFF' : '[M] Music ON';
    drawText(musicLabel, LOGICAL_W - 4, 14, '#8b5e34', 4, 'right');

    // Interact hint when near NPC
    if (gameState === STATE.EXPLORE) {
      var areaNpcs = W.npcs[currentArea] || [];
      var px = player.x + TILE / 2;
      var py = player.y + TILE / 2;
      for (var i = 0; i < areaNpcs.length; i++) {
        var npc = areaNpcs[i];
        var nx = npc.x * TILE + TILE / 2;
        var ny = npc.y * TILE + TILE / 2;
        var dist = Math.sqrt((px - nx) * (px - nx) + (py - ny) * (py - ny));
        if (dist < TILE * 2) {
          drawTextShadow('[SPACE] Talk', LOGICAL_W / 2, LOGICAL_H - 20, '#ecf0f1', 6, 'center');
          break;
        }
      }
    }
  }

  // ============================================================
  // AREA RENDERING
  // ============================================================
  function drawArea() {
    var area = W.areas[currentArea];
    if (!area) return;

    var startCol = Math.max(0, Math.floor(camera.x / TILE));
    var startRow = Math.max(0, Math.floor(camera.y / TILE));
    var endCol = Math.min(area.width, Math.ceil((camera.x + LOGICAL_W) / TILE) + 1);
    var endRow = Math.min(area.height, Math.ceil((camera.y + LOGICAL_H) / TILE) + 1);

    // Ground layer
    for (var y = startRow; y < endRow; y++) {
      for (var x = startCol; x < endCol; x++) {
        var tileName = area.ground[y][x];
        var tileCanvas = S.getTile(tileName);
        if (tileCanvas) {
          drawScaled(tileCanvas, x * TILE, y * TILE);
        }
      }
    }

    // Object layer
    for (var y = startRow; y < endRow; y++) {
      for (var x = startCol; x < endCol; x++) {
        var objName = area.objects[y][x];
        if (objName) {
          var objCanvas = S.getObject(objName);
          if (objCanvas) {
            drawScaled(objCanvas, x * TILE, y * TILE);
          }
        }
      }
    }
  }

  function drawNPCs() {
    var areaNpcs = W.npcs[currentArea] || [];
    for (var i = 0; i < areaNpcs.length; i++) {
      var npc = areaNpcs[i];
      var sprCanvas = S.getCharacter(npc.sprite, npc.dir || 'idle', 0);
      if (sprCanvas) {
        drawScaled(sprCanvas, npc.x * TILE, npc.y * TILE);
      }
    }
  }

  function drawPlayer() {
    var sprCanvas = S.getCharacter('cowboy', player.dir, player.frame);
    if (sprCanvas) {
      drawScaled(sprCanvas, player.x, player.y);
    }
  }

  // ============================================================
  // TITLE SCREEN
  // ============================================================
  function drawTitle() {
    // Desert background
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#c49a6c');
    drawRect(0, LOGICAL_H * 0.6, LOGICAL_W, LOGICAL_H * 0.4, '#8b5e34');

    // Sun
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(LOGICAL_W * 0.75 * SCALE, LOGICAL_H * 0.25 * SCALE, 30 * SCALE, 0, Math.PI * 2);
    ctx.fill();

    // Cacti silhouettes
    drawRect(40, LOGICAL_H * 0.45, 8, 40, '#2d5a27');
    drawRect(35, LOGICAL_H * 0.5, 6, 12, '#2d5a27');
    drawRect(230, LOGICAL_H * 0.42, 10, 44, '#2d5a27');
    drawRect(238, LOGICAL_H * 0.48, 8, 10, '#2d5a27');

    // Title
    drawTextShadow('IRON RIDGE', LOGICAL_W / 2, 40, '#f1c40f', 16, 'center');
    drawTextShadow("A Cowboy's Guide to", LOGICAL_W / 2, 80, '#ecf0f1', 7, 'center');
    drawTextShadow('Machine Learning', LOGICAL_W / 2, 96, '#ecf0f1', 9, 'center');

    // Blink prompt
    var blink = Math.floor(Date.now() / 600) % 2;
    if (blink) {
      drawTextShadow('Press SPACE to ride', LOGICAL_W / 2, 180, '#f5deb3', 7, 'center');
    }

    drawText('Arrow Keys: Move | Space: Interact | M: Music', LOGICAL_W / 2, 210, '#8b5e34', 5, 'center');
  }

  // ============================================================
  // COMPLETION SCREEN
  // ============================================================
  function drawComplete() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    drawTextShadow('CONGRATULATIONS!', LOGICAL_W / 2, 30, '#f1c40f', 14, 'center');
    drawTextShadow("You've mastered the basics of", LOGICAL_W / 2, 70, '#ecf0f1', 7, 'center');
    drawTextShadow('Machine Learning!', LOGICAL_W / 2, 86, '#ecf0f1', 9, 'center');

    var topics = [
      'Clustering (K-Means)',
      'Decision Trees',
      'Classification',
      'Reinforcement Learning',
      'Neural Networks',
      'Gradient Descent',
    ];
    for (var i = 0; i < topics.length; i++) {
      drawText('* ' + topics[i], 60, 115 + i * 14, '#c49a6c', 6);
    }

    drawTextShadow('Thanks for playing!', LOGICAL_W / 2, 210, '#f5deb3', 7, 'center');
  }

  // ============================================================
  // INTRO CINEMATIC
  // ============================================================
  var intro = {
    scene: 0,
    phase: 'fadein',
    timer: 0,
    totalChars: 0,
    charTimer: 0,
    sceneTime: 0,
  };
  var INTRO_FADE = 35;
  var INTRO_HOLD = 100;
  var INTRO_CHAR_SPEED = 2;

  var introScenes = [
    // Scene 1: The Setting
    {
      title: 'THE FRONTIER, 1887',
      lines: [
        'The American frontier stretches',
        'endlessly under a burning sun.',
        'An age of discovery... and danger.',
      ],
      draw: function(t) {
        var skyH = LOGICAL_H * 0.55;
        // Sky gradient (sunset)
        var strips = 12;
        for (var i = 0; i < strips; i++) {
          var r = i / strips;
          drawRect(0, i * skyH / strips, LOGICAL_W, skyH / strips + 1,
            'rgb(' + Math.floor(26 + r * 170) + ',' +
            Math.floor(28 + r * 126) + ',' +
            Math.floor(44 + r * 64) + ')');
        }
        // Sun with glow
        var sunX = LOGICAL_W * 0.72, sunY = LOGICAL_H * 0.2;
        ctx.fillStyle = 'rgba(241,196,15,0.12)';
        ctx.beginPath();
        ctx.arc(sunX * SCALE, sunY * SCALE, 36 * SCALE, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f1c40f';
        ctx.beginPath();
        ctx.arc(sunX * SCALE, sunY * SCALE, 18 * SCALE, 0, Math.PI * 2);
        ctx.fill();
        // Mesas
        ctx.fillStyle = '#3d2010';
        ctx.beginPath();
        ctx.moveTo(0, skyH * SCALE);
        ctx.lineTo(40 * SCALE, (skyH - 50) * SCALE);
        ctx.lineTo(100 * SCALE, (skyH - 50) * SCALE);
        ctx.lineTo(130 * SCALE, skyH * SCALE);
        ctx.fill();
        ctx.fillStyle = '#5c3a1e';
        ctx.beginPath();
        ctx.moveTo(180 * SCALE, skyH * SCALE);
        ctx.lineTo(220 * SCALE, (skyH - 40) * SCALE);
        ctx.lineTo(290 * SCALE, (skyH - 40) * SCALE);
        ctx.lineTo(LOGICAL_W * SCALE, skyH * SCALE);
        ctx.fill();
        // Ground
        drawRect(0, skyH, LOGICAL_W, LOGICAL_H * 0.45, '#c49a6c');
        drawRect(0, skyH, LOGICAL_W, 2, '#deb887');
        // Sprites
        drawSprite(S.getObject('cactus'), 50, skyH - 12);
        drawSprite(S.getObject('cactus'), 255, skyH - 14);
        drawSprite(S.getObject('rock'), 155, skyH + 6);
        drawSprite(S.getObject('rock'), 90, skyH + 22);
      },
    },

    // Scene 2: The Stranger
    {
      title: 'A LONE DRIFTER',
      lines: [
        'Drawn by whispers of a power beyond',
        'gold or gunpowder, a stranger',
        'rides into the unknown.',
      ],
      draw: function(t) {
        // Desert road
        drawRect(0, 0, LOGICAL_W, LOGICAL_H * 0.5, '#c49a6c');
        drawRect(0, 0, LOGICAL_W, LOGICAL_H * 0.25, '#8b5e34');
        drawRect(0, LOGICAL_H * 0.25, LOGICAL_W, 3, '#deb887');
        // Ground
        drawRect(0, LOGICAL_H * 0.5, LOGICAL_W, LOGICAL_H * 0.5, '#deb887');
        // Path
        drawRect(0, LOGICAL_H * 0.55, LOGICAL_W, 24, '#c49a6c');
        drawRect(0, LOGICAL_H * 0.55, LOGICAL_W, 1, '#8b5e34');
        drawRect(0, LOGICAL_H * 0.55 + 24, LOGICAL_W, 1, '#8b5e34');
        // Distant cacti
        drawSprite(S.getObject('cactus'), 30, LOGICAL_H * 0.38);
        drawSprite(S.getObject('cactus'), 275, LOGICAL_H * 0.36);
        drawSprite(S.getObject('rock'), 190, LOGICAL_H * 0.44);
        // Cowboy walking across screen
        var cowX = -30 + t * (LOGICAL_W + 60);
        var frame = Math.floor(t * 24) % 2;
        drawSprite(S.getCharacter('cowboy', 'right', frame), cowX, LOGICAL_H * 0.47, 2);
        // Dust trail
        for (var i = 1; i <= 5; i++) {
          var dx = cowX - i * 14;
          var dy = LOGICAL_H * 0.62 + Math.sin(t * 40 + i) * 2;
          var a = Math.max(0, 0.4 - i * 0.08);
          ctx.fillStyle = 'rgba(196,154,108,' + a + ')';
          ctx.beginPath();
          ctx.arc(dx * SCALE, dy * SCALE, (4 - i * 0.5) * SCALE, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    },

    // Scene 3: The Town
    {
      title: 'IRON RIDGE',
      lines: [
        'A rugged mining town that holds more',
        'than ore in its depths. Its people',
        'guard secrets of a new kind.',
      ],
      draw: function(t) {
        drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');
        // Night sky
        drawRect(0, 0, LOGICAL_W, LOGICAL_H * 0.35, '#2c3e50');
        // Stars
        var stars = [[30,15],[80,25],[140,10],[200,30],[260,8],[290,22],[50,35],[170,20],[110,28]];
        for (var i = 0; i < stars.length; i++) {
          var twinkle = Math.sin(t * 10 + i * 2.3) * 0.3 + 0.7;
          ctx.fillStyle = 'rgba(236,240,241,' + twinkle + ')';
          ctx.fillRect(stars[i][0] * SCALE, stars[i][1] * SCALE, SCALE, SCALE);
        }
        // Ground
        drawRect(0, LOGICAL_H * 0.65, LOGICAL_W, LOGICAL_H * 0.35, '#5c3a1e');
        drawRect(0, LOGICAL_H * 0.7, LOGICAL_W, 16, '#8b5e34');
        // Building left (general store)
        drawRect(10, LOGICAL_H * 0.35, 65, LOGICAL_H * 0.3, '#8b5e34');
        drawRect(12, LOGICAL_H * 0.35, 61, 3, '#c49a6c');
        drawRect(28, LOGICAL_H * 0.5, 12, 14, '#3d2010');
        drawRect(50, LOGICAL_H * 0.42, 8, 8, '#f1c40f');
        // Building center (tall)
        drawRect(90, LOGICAL_H * 0.3, 50, LOGICAL_H * 0.35, '#c49a6c');
        drawRect(92, LOGICAL_H * 0.3, 46, 3, '#deb887');
        drawRect(105, LOGICAL_H * 0.5, 12, 14, '#3d2010');
        drawRect(115, LOGICAL_H * 0.38, 8, 8, '#f1c40f');
        // Building right (saloon)
        drawRect(195, LOGICAL_H * 0.34, 55, LOGICAL_H * 0.31, '#8b5e34');
        drawRect(197, LOGICAL_H * 0.34, 51, 3, '#c49a6c');
        drawRect(210, LOGICAL_H * 0.52, 10, 12, '#3d2010');
        drawRect(232, LOGICAL_H * 0.42, 8, 8, '#f1c40f');
        // Far right building
        drawRect(260, LOGICAL_H * 0.38, 50, LOGICAL_H * 0.27, '#c49a6c');
        drawRect(275, LOGICAL_H * 0.5, 10, 14, '#3d2010');
        drawRect(288, LOGICAL_H * 0.44, 8, 8, '#f1c40f');
        // IRON RIDGE sign
        drawRect(105, LOGICAL_H * 0.36 - 22, 86, 18, '#3d2010');
        drawRect(106, LOGICAL_H * 0.36 - 21, 84, 16, '#5c3a1e');
        drawTextShadow('IRON RIDGE', 148, LOGICAL_H * 0.36 - 18, '#f1c40f', 6, 'center');
        // Props
        drawSprite(S.getObject('barrel'), 78, LOGICAL_H * 0.58);
        drawSprite(S.getObject('barrel'), 170, LOGICAL_H * 0.6);
        drawSprite(S.getObject('hitching_post'), 150, LOGICAL_H * 0.58);
        // Window glow
        var glowPts = [[54, LOGICAL_H * 0.46], [119, LOGICAL_H * 0.42], [236, LOGICAL_H * 0.46], [292, LOGICAL_H * 0.48]];
        for (var i = 0; i < glowPts.length; i++) {
          ctx.fillStyle = 'rgba(241,196,15,0.06)';
          ctx.beginPath();
          ctx.arc(glowPts[i][0] * SCALE, glowPts[i][1] * SCALE, 18 * SCALE, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    },

    // Scene 4: The Professor
    {
      title: 'THE PROFESSOR',
      lines: [
        'A mysterious scholar has arrived by',
        'train. They say he knows the secrets',
        'of the future itself...',
      ],
      draw: function(t) {
        drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');
        drawRect(0, 0, LOGICAL_W, LOGICAL_H * 0.4, '#2c3e50');
        // Platform
        drawRect(0, LOGICAL_H * 0.55, LOGICAL_W, 6, '#95a5a6');
        drawRect(0, LOGICAL_H * 0.61, LOGICAL_W, LOGICAL_H * 0.39, '#34495e');
        // Rails
        drawRect(0, LOGICAL_H * 0.72, LOGICAL_W, 2, '#95a5a6');
        drawRect(0, LOGICAL_H * 0.75, LOGICAL_W, 2, '#95a5a6');
        for (var i = 0; i < 20; i++) {
          drawRect(i * 18, LOGICAL_H * 0.71, 4, 8, '#5c3a1e');
        }
        // Train body
        drawRect(10, LOGICAL_H * 0.4, 145, LOGICAL_H * 0.16, '#34495e');
        drawRect(10, LOGICAL_H * 0.4, 145, 3, '#95a5a6');
        // Windows (warm light)
        for (var i = 0; i < 5; i++) {
          drawRect(20 + i * 26, LOGICAL_H * 0.43, 14, 10, '#f1c40f');
        }
        // Engine
        drawRect(155, LOGICAL_H * 0.34, 32, LOGICAL_H * 0.22, '#34495e');
        drawRect(155, LOGICAL_H * 0.34, 32, 3, '#95a5a6');
        drawRect(165, LOGICAL_H * 0.26, 10, 10, '#5c3a1e');
        // Steam (animated)
        for (var i = 0; i < 5; i++) {
          var sx = 170 + Math.sin(t * 8 + i * 1.5) * 8 - i * 4;
          var sy = LOGICAL_H * 0.2 - i * 8 + Math.cos(t * 6 + i) * 3;
          var sa = Math.max(0, 0.25 - i * 0.05);
          ctx.fillStyle = 'rgba(236,240,241,' + sa + ')';
          ctx.beginPath();
          ctx.arc(sx * SCALE, sy * SCALE, (5 + i * 2.5) * SCALE, 0, Math.PI * 2);
          ctx.fill();
        }
        // Wheels
        for (var i = 0; i < 7; i++) {
          ctx.fillStyle = '#1a1c2c';
          ctx.beginPath();
          ctx.arc((22 + i * 24) * SCALE, (LOGICAL_H * 0.56 + 2) * SCALE, 5 * SCALE, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#95a5a6';
          ctx.lineWidth = SCALE;
          ctx.stroke();
        }
        // Professor on platform
        drawSprite(S.getCharacter('professor', 'idle', 0), 230, LOGICAL_H * 0.42, 2);
        // Mysterious glow
        var glowA = Math.sin(t * 6) * 0.03 + 0.06;
        ctx.fillStyle = 'rgba(241,196,15,' + glowA + ')';
        ctx.beginPath();
        ctx.arc(240 * SCALE, (LOGICAL_H * 0.49) * SCALE, 28 * SCALE, 0, Math.PI * 2);
        ctx.fill();
        // Platform lamp
        drawRect(285, LOGICAL_H * 0.42, 3, 14, '#5c3a1e');
        ctx.fillStyle = 'rgba(241,196,15,0.25)';
        ctx.beginPath();
        ctx.arc(286.5 * SCALE, (LOGICAL_H * 0.42) * SCALE, 10 * SCALE, 0, Math.PI * 2);
        ctx.fill();
        drawRect(282, LOGICAL_H * 0.4, 10, 4, '#f1c40f');
      },
    },

    // Scene 5: The Quest
    {
      title: 'YOUR QUEST BEGINS',
      lines: [
        'Earn six Tokens of Knowledge from the',
        'people of Iron Ridge. Prove your worth,',
        'and the future is yours.',
      ],
      draw: function(t) {
        drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');
        // Radial glow
        ctx.fillStyle = 'rgba(196,154,108,0.06)';
        ctx.beginPath();
        ctx.arc(LOGICAL_W / 2 * SCALE, LOGICAL_H * 0.38 * SCALE, 100 * SCALE, 0, Math.PI * 2);
        ctx.fill();
        // Six tokens in an arc, revealed one by one
        var labels = ['Clustering', 'Decision', 'Classify', 'Reinforce', 'Neural', 'Gradient'];
        for (var i = 0; i < 6; i++) {
          var reveal = i / 6;
          if (t < reveal) continue;
          var localA = Math.min(1, (t - reveal) * 4);
          // Arc position
          var angle = -0.35 + (i / 5) * 0.7;
          var tx = LOGICAL_W / 2 + Math.sin(angle * Math.PI) * 105;
          var ty = LOGICAL_H * 0.36 - Math.cos(angle * Math.PI) * 28;
          // Pulsing glow
          var pulse = Math.sin(t * 8 + i * 1.1) * 0.1 + 0.2;
          ctx.fillStyle = 'rgba(241,196,15,' + (pulse * localA) + ')';
          ctx.beginPath();
          ctx.arc(tx * SCALE, ty * SCALE, 16 * SCALE, 0, Math.PI * 2);
          ctx.fill();
          // Star
          ctx.fillStyle = 'rgba(241,196,15,' + localA + ')';
          drawStar(tx * SCALE, ty * SCALE, 9 * SCALE, 4 * SCALE);
          // Label
          ctx.globalAlpha = localA;
          drawText(labels[i], tx, ty + 15, '#c49a6c', 4, 'center');
          ctx.globalAlpha = 1;
        }
      },
    },
  ];

  // Count total characters in a scene's lines
  function introTotalChars(scene) {
    var n = 0;
    for (var i = 0; i < scene.lines.length; i++) n += scene.lines[i].length;
    return n;
  }

  function updateIntro() {
    // Escape skips entire intro
    if (justPressed('Escape')) {
      endIntro();
      return;
    }

    var scene = introScenes[intro.scene];
    if (!scene) { endIntro(); return; }

    intro.sceneTime++;
    var needed = introTotalChars(scene);

    switch (intro.phase) {
      case 'fadein':
        intro.timer++;
        if (intro.timer >= INTRO_FADE) {
          intro.phase = 'typing';
          intro.timer = 0;
          intro.totalChars = 0;
          intro.charTimer = 0;
        }
        break;

      case 'typing':
        intro.charTimer++;
        if (intro.charTimer >= INTRO_CHAR_SPEED) {
          intro.charTimer = 0;
          intro.totalChars++;
          if (intro.totalChars >= needed) {
            intro.phase = 'hold';
            intro.timer = 0;
          }
        }
        if (justPressed(' ') || justPressed('Enter')) {
          intro.totalChars = needed;
          intro.phase = 'hold';
          intro.timer = 0;
        }
        break;

      case 'hold':
        intro.timer++;
        if (intro.timer >= INTRO_HOLD || justPressed(' ') || justPressed('Enter')) {
          intro.phase = 'fadeout';
          intro.timer = 0;
        }
        break;

      case 'fadeout':
        intro.timer++;
        if (intro.timer >= INTRO_FADE) {
          intro.scene++;
          if (intro.scene >= introScenes.length) {
            endIntro();
          } else {
            intro.phase = 'fadein';
            intro.timer = 0;
            intro.sceneTime = 0;
          }
        }
        break;
    }
  }

  function endIntro() {
    IR.Music.play('explore');
    gameState = STATE.EXPLORE;
  }

  function drawIntro() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    var scene = introScenes[intro.scene];
    if (!scene) return;

    // Animation progress for scene draw (0-1 over ~6 seconds)
    var t = Math.min(1, intro.sceneTime / 360);

    // Draw scene background
    scene.draw(t);

    // Scene title
    drawTextShadow(scene.title, LOGICAL_W / 2, 6, '#f1c40f', 9, 'center');

    // Text box
    var boxH = 48;
    var boxY = LOGICAL_H - boxH - 6;
    drawRect(6, boxY, LOGICAL_W - 12, boxH, 'rgba(26,28,44,0.9)');
    ctx.strokeStyle = '#c49a6c';
    ctx.lineWidth = SCALE;
    ctx.strokeRect(6 * SCALE, boxY * SCALE, (LOGICAL_W - 12) * SCALE, boxH * SCALE);

    // Typewriter text
    var charsLeft = intro.totalChars;
    for (var i = 0; i < scene.lines.length; i++) {
      var line = scene.lines[i];
      var show;
      if (charsLeft >= line.length) {
        show = line;
        charsLeft -= line.length;
      } else {
        show = line.substring(0, Math.max(0, charsLeft));
        charsLeft = 0;
      }
      if (show) {
        drawText(show, LOGICAL_W / 2, boxY + 10 + i * 13, '#ecf0f1', 6, 'center');
      }
    }

    // Skip hint
    drawText('[SPACE] Continue   [ESC] Skip', LOGICAL_W / 2, LOGICAL_H - 6, '#5c3a1e', 4, 'center');

    // Fade overlay
    var fadeAlpha = 0;
    if (intro.phase === 'fadein') fadeAlpha = 1 - (intro.timer / INTRO_FADE);
    else if (intro.phase === 'fadeout') fadeAlpha = intro.timer / INTRO_FADE;
    if (fadeAlpha > 0) {
      drawRect(0, 0, LOGICAL_W, LOGICAL_H, 'rgba(0,0,0,' + fadeAlpha + ')');
    }
  }

  // ============================================================
  // MINI-GAMES
  // ============================================================

  function startMinigame(type) {
    gameState = STATE.MINIGAME;
    switch(type) {
      case 'minigame_clustering': activeMinigame = new ClusteringGame(); break;
      case 'minigame_decision_tree': activeMinigame = new DecisionTreeGame(); break;
      case 'minigame_classification': activeMinigame = new ClassificationGame(); break;
      case 'minigame_reinforcement': activeMinigame = new ReinforcementGame(); break;
      case 'minigame_neural_net': activeMinigame = new NeuralNetGame(); break;
      case 'minigame_gradient_descent': activeMinigame = new GradientDescentGame(); break;
      default: gameState = STATE.EXPLORE;
    }
  }

  function endMinigame(tokenKey) {
    if (tokenKey) progress.tokens[tokenKey] = true;
    activeMinigame = null;
    gameState = STATE.EXPLORE;
  }

  // ---- Mini-game button helpers ----
  function hitButton(x, y, w, h) {
    var isHover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
    return isHover && mouseJustClicked;
  }

  function drawButton(x, y, w, h, text) {
    var isHover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
    drawRect(x, y, w, h, isHover ? '#8b5e34' : '#5c3a1e');
    ctx.strokeStyle = '#c49a6c';
    ctx.lineWidth = SCALE;
    ctx.strokeRect(x * SCALE, y * SCALE, w * SCALE, h * SCALE);
    drawText(text, x + w/2, y + h/2 - 4, '#ecf0f1', 6, 'center');
  }

  // ================================================
  // 1. CLUSTERING MINI-GAME (K-Means)
  // ================================================
  function ClusteringGame() {
    this.phase = 'intro'; // intro, play, result
    this.points = [];
    this.centroids = [];
    this.assignments = [];
    this.colors = ['#c0392b', '#2980b9', '#27ae60'];
    this.iteration = 0;
    this.maxIter = 10;
    this.message = '';
    this.dragIdx = -1;

    // Generate ore clusters
    var centers = [
      { x: 80, y: 80 },
      { x: 200, y: 60 },
      { x: 140, y: 160 },
    ];
    for (var c = 0; c < 3; c++) {
      for (var i = 0; i < 12; i++) {
        this.points.push({
          x: centers[c].x + (Math.random() - 0.5) * 80,
          y: centers[c].y + (Math.random() - 0.5) * 60,
          trueCluster: c,
        });
      }
    }
    // Shuffle
    this.points.sort(function() { return Math.random() - 0.5; });

    // Random initial centroids
    for (var i = 0; i < 3; i++) {
      this.centroids.push({
        x: 50 + Math.random() * 220,
        y: 40 + Math.random() * 150,
      });
    }
    this.assignPoints();
  }

  ClusteringGame.prototype.assignPoints = function() {
    this.assignments = [];
    for (var i = 0; i < this.points.length; i++) {
      var bestDist = Infinity, bestC = 0;
      for (var c = 0; c < this.centroids.length; c++) {
        var dx = this.points[i].x - this.centroids[c].x;
        var dy = this.points[i].y - this.centroids[c].y;
        var dist = dx*dx + dy*dy;
        if (dist < bestDist) { bestDist = dist; bestC = c; }
      }
      this.assignments.push(bestC);
    }
  };

  ClusteringGame.prototype.updateCentroids = function() {
    for (var c = 0; c < this.centroids.length; c++) {
      var sx = 0, sy = 0, count = 0;
      for (var i = 0; i < this.points.length; i++) {
        if (this.assignments[i] === c) {
          sx += this.points[i].x;
          sy += this.points[i].y;
          count++;
        }
      }
      if (count > 0) {
        this.centroids[c].x = sx / count;
        this.centroids[c].y = sy / count;
      }
    }
  };

  ClusteringGame.prototype.update = function() {
    if (this.phase === 'intro') {
      if (justPressed(' ') || justPressed('Enter')) this.phase = 'play';
      return;
    }
    if (this.phase === 'result') {
      if (justPressed(' ') || justPressed('Enter') || justPressed('Escape')) {
        endMinigame('clustering');
      }
      return;
    }

    // Play phase - drag centroids or iterate
    if (mouseDown && this.dragIdx >= 0) {
      this.centroids[this.dragIdx].x = Math.max(20, Math.min(300, mouseX));
      this.centroids[this.dragIdx].y = Math.max(30, Math.min(200, mouseY));
      this.assignPoints();
    }
    if (!mouseDown) this.dragIdx = -1;

    if (mouseJustClicked) {
      // Check if clicking a centroid
      for (var c = 0; c < this.centroids.length; c++) {
        var dx = mouseX - this.centroids[c].x;
        var dy = mouseY - this.centroids[c].y;
        if (dx*dx + dy*dy < 200) {
          this.dragIdx = c;
          break;
        }
      }
    }

    // Step button
    if (hitButton(12, 210, 80, 18)) {
      this.assignPoints();
      this.updateCentroids();
      this.assignPoints();
      this.iteration++;
      if (this.iteration >= this.maxIter) {
        this.phase = 'result';
        this.message = 'Great job! The clusters are sorted!';
      }
    }

    // Done button
    if (hitButton(228, 210, 80, 18)) {
      this.phase = 'result';
      this.message = 'Clusters identified! Token earned!';
    }
  };

  ClusteringGame.prototype.draw = function() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    if (this.phase === 'intro') {
      drawTextShadow('CLUSTERING: Sort the Ore', LOGICAL_W/2, 40, '#f1c40f', 10, 'center');
      drawTextShadow("Drag the 3 markers (X) to group", LOGICAL_W/2, 80, '#ecf0f1', 6, 'center');
      drawTextShadow("similar ore chunks together.", LOGICAL_W/2, 96, '#ecf0f1', 6, 'center');
      drawTextShadow("Click 'Step K-Means' to watch", LOGICAL_W/2, 120, '#ecf0f1', 6, 'center');
      drawTextShadow("the algorithm find clusters!", LOGICAL_W/2, 136, '#ecf0f1', 6, 'center');
      drawTextShadow('[SPACE] Start', LOGICAL_W/2, 180, '#f5deb3', 7, 'center');
      return;
    }

    if (this.phase === 'result') {
      drawTextShadow('K-MEANS CLUSTERING', LOGICAL_W/2, 20, '#f1c40f', 9, 'center');
      drawTextShadow(this.message, LOGICAL_W/2, 50, '#ecf0f1', 7, 'center');
      drawTextShadow('K-Means groups data points into K clusters', LOGICAL_W/2, 80, '#c49a6c', 6, 'center');
      drawTextShadow('by finding the nearest centroid for each point,', LOGICAL_W/2, 96, '#c49a6c', 6, 'center');
      drawTextShadow('then moving centroids to cluster centers.', LOGICAL_W/2, 112, '#c49a6c', 6, 'center');
      drawTextShadow('Repeat until stable. No labels needed!', LOGICAL_W/2, 128, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Continue', LOGICAL_W/2, 180, '#f5deb3', 7, 'center');
      return;
    }

    // Draw title
    drawTextShadow('Drag markers (X) | Step to iterate', LOGICAL_W/2, 6, '#c49a6c', 5, 'center');
    drawTextShadow('Iteration: ' + this.iteration + '/' + this.maxIter, LOGICAL_W/2, 16, '#ecf0f1', 5, 'center');

    // Draw lines from points to centroids
    for (var i = 0; i < this.points.length; i++) {
      var c = this.assignments[i];
      ctx.strokeStyle = this.colors[c] + '44';
      ctx.lineWidth = SCALE * 0.5;
      ctx.beginPath();
      ctx.moveTo(this.points[i].x * SCALE, this.points[i].y * SCALE);
      ctx.lineTo(this.centroids[c].x * SCALE, this.centroids[c].y * SCALE);
      ctx.stroke();
    }

    // Draw points
    for (var i = 0; i < this.points.length; i++) {
      var c = this.assignments[i];
      ctx.fillStyle = this.colors[c];
      ctx.beginPath();
      ctx.arc(this.points[i].x * SCALE, this.points[i].y * SCALE, 4 * SCALE, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecf0f1';
      ctx.lineWidth = SCALE * 0.5;
      ctx.stroke();
    }

    // Draw centroids
    for (var c = 0; c < this.centroids.length; c++) {
      var cx = this.centroids[c].x * SCALE;
      var cy = this.centroids[c].y * SCALE;
      ctx.strokeStyle = '#ecf0f1';
      ctx.lineWidth = 2 * SCALE;
      var s = 6 * SCALE;
      ctx.beginPath();
      ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
      ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
      ctx.stroke();
      ctx.strokeStyle = this.colors[c];
      ctx.lineWidth = SCALE;
      ctx.beginPath();
      ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
      ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
      ctx.stroke();
    }

    // Buttons
    drawButton(12, 210, 80, 18, 'Step K-Means');
    drawButton(228, 210, 80, 18, 'Done!');
  };

  // ================================================
  // 2. DECISION TREE MINI-GAME
  // ================================================
  function DecisionTreeGame() {
    this.phase = 'intro';
    this.cards = [];
    this.currentCard = 0;
    this.score = 0;
    this.total = 10;
    this.prediction = null;
    this.showResult = false;
    this.resultTimer = 0;
    this.rules = [];

    // Generate cards with a hidden rule (no duplicates)
    // Rule: if suit is red AND number > 5 => HIGH, else LOW
    var suits = ['Hearts', 'Diamonds', 'Clubs', 'Spades'];
    var suitColors = { Hearts: 'red', Diamonds: 'red', Clubs: 'black', Spades: 'black' };
    // Build all 40 possible cards, shuffle, take first 10
    var allCards = [];
    for (var s = 0; s < suits.length; s++) {
      for (var n = 1; n <= 10; n++) {
        var suit = suits[s];
        var isHigh = (suitColors[suit] === 'red' && n > 5);
        allCards.push({ suit: suit, color: suitColors[suit], number: n, value: isHigh ? 'HIGH' : 'LOW' });
      }
    }
    allCards.sort(function() { return Math.random() - 0.5; });
    this.cards = allCards.slice(0, this.total);
  }

  DecisionTreeGame.prototype.update = function() {
    if (this.phase === 'intro') {
      if (justPressed(' ') || justPressed('Enter')) this.phase = 'play';
      return;
    }
    if (this.phase === 'result') {
      if (justPressed(' ') || justPressed('Enter') || justPressed('Escape')) {
        endMinigame('decisionTree');
      }
      return;
    }
    if (this.showResult) {
      this.resultTimer++;
      if (this.resultTimer > 60) {
        this.showResult = false;
        this.resultTimer = 0;
        this.currentCard++;
        if (this.currentCard >= this.total) {
          this.phase = 'result';
        }
      }
      return;
    }

    // Predict HIGH or LOW
    if (hitButton(60, 180, 80, 22)) {
      this.checkPrediction('HIGH');
    }
    if (hitButton(180, 180, 80, 22)) {
      this.checkPrediction('LOW');
    }
  };

  DecisionTreeGame.prototype.checkPrediction = function(pred) {
    this.prediction = pred;
    var card = this.cards[this.currentCard];
    if (pred === card.value) this.score++;
    this.showResult = true;
    this.resultTimer = 0;
  };

  DecisionTreeGame.prototype.draw = function() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    if (this.phase === 'intro') {
      drawTextShadow('DECISION TREE: Card Prediction', LOGICAL_W/2, 30, '#f1c40f', 9, 'center');
      drawTextShadow('Each card has a suit color and number.', LOGICAL_W/2, 70, '#ecf0f1', 6, 'center');
      drawTextShadow('Predict if the card is HIGH or LOW.', LOGICAL_W/2, 86, '#ecf0f1', 6, 'center');
      drawTextShadow("Find the hidden rule! Hint: look at", LOGICAL_W/2, 110, '#c49a6c', 6, 'center');
      drawTextShadow("the SUIT COLOR and the NUMBER.", LOGICAL_W/2, 126, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Start', LOGICAL_W/2, 180, '#f5deb3', 7, 'center');
      return;
    }

    if (this.phase === 'result') {
      drawTextShadow('DECISION TREES', LOGICAL_W/2, 20, '#f1c40f', 10, 'center');
      drawTextShadow('Score: ' + this.score + '/' + this.total, LOGICAL_W/2, 48, '#ecf0f1', 8, 'center');
      drawTextShadow('The rule was:', LOGICAL_W/2, 76, '#c49a6c', 7, 'center');
      drawTextShadow('Is suit RED? -> Is number > 5?', LOGICAL_W/2, 96, '#ecf0f1', 6, 'center');
      drawTextShadow('If BOTH yes => HIGH, else => LOW', LOGICAL_W/2, 112, '#ecf0f1', 6, 'center');
      drawTextShadow("That's a Decision Tree! A series of", LOGICAL_W/2, 136, '#c49a6c', 6, 'center');
      drawTextShadow('yes/no questions leading to a prediction.', LOGICAL_W/2, 152, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Continue', LOGICAL_W/2, 200, '#f5deb3', 7, 'center');
      return;
    }

    // Current card
    var card = this.cards[this.currentCard];
    drawTextShadow('Card ' + (this.currentCard + 1) + '/' + this.total + '  Score: ' + this.score, LOGICAL_W/2, 8, '#ecf0f1', 6, 'center');

    // Draw card
    drawRect(110, 35, 100, 130, '#ecf0f1');
    ctx.strokeStyle = '#1a1c2c';
    ctx.lineWidth = 2 * SCALE;
    ctx.strokeRect(110 * SCALE, 35 * SCALE, 100 * SCALE, 130 * SCALE);

    var cardColor = card.color === 'red' ? '#c0392b' : '#1a1c2c';
    drawText(card.number.toString(), 160, 60, cardColor, 16, 'center');
    drawText(card.suit, 160, 110, cardColor, 7, 'center');
    drawText(card.color.toUpperCase(), 160, 130, cardColor, 5, 'center');

    if (this.showResult) {
      var correct = (this.prediction === card.value);
      var msg = correct ? 'CORRECT!' : 'Wrong! It was ' + card.value;
      var col = correct ? '#27ae60' : '#c0392b';
      drawTextShadow(msg, LOGICAL_W/2, 175, col, 8, 'center');
    } else {
      drawTextShadow('Is this card HIGH or LOW?', LOGICAL_W/2, 172, '#c49a6c', 6, 'center');
    }

    // Buttons
    if (!this.showResult && this.phase === 'play') {
      drawButton(60, 180, 80, 22, 'HIGH');
      drawButton(180, 180, 80, 22, 'LOW');
    }
  };

  // ================================================
  // 3. CLASSIFICATION MINI-GAME
  // ================================================
  function ClassificationGame() {
    this.phase = 'intro';
    this.outlaws = [];
    this.currentOutlaw = 0;
    this.score = 0;
    this.total = 8;
    this.showResult = false;
    this.resultTimer = 0;

    // Generate all 8 unique feature combinations (2x2x2), shuffle for variety
    var hats = ['big', 'small'];
    var weapons = ['gun', 'knife'];
    var scars = [true, false];
    var allOutlaws = [];
    for (var h = 0; h < 2; h++) {
      for (var w = 0; w < 2; w++) {
        for (var s = 0; s < 2; s++) {
          var hat = hats[h], weapon = weapons[w], scar = scars[s];
          // Rule: Bandit = big hat OR (gun AND scar)
          var isBandit = (hat === 'big') || (weapon === 'gun' && scar);
          allOutlaws.push({
            hat: hat, weapon: weapon, scar: scar,
            type: isBandit ? 'BANDIT' : 'CON ARTIST',
          });
        }
      }
    }
    allOutlaws.sort(function() { return Math.random() - 0.5; });
    this.outlaws = allOutlaws;
  }

  ClassificationGame.prototype.update = function() {
    if (this.phase === 'intro') {
      if (justPressed(' ') || justPressed('Enter')) this.phase = 'play';
      return;
    }
    if (this.phase === 'result') {
      if (justPressed(' ') || justPressed('Enter') || justPressed('Escape')) {
        endMinigame('classification');
      }
      return;
    }
    if (this.showResult) {
      this.resultTimer++;
      if (this.resultTimer > 60) {
        this.showResult = false;
        this.currentOutlaw++;
        if (this.currentOutlaw >= this.total) this.phase = 'result';
      }
      return;
    }

    if (hitButton(40, 190, 100, 22)) {
      this.checkAnswer('BANDIT');
    }
    if (hitButton(180, 190, 100, 22)) {
      this.checkAnswer('CON ARTIST');
    }
  };

  ClassificationGame.prototype.checkAnswer = function(answer) {
    this.lastCorrect = (answer === this.outlaws[this.currentOutlaw].type);
    if (this.lastCorrect) this.score++;
    this.showResult = true;
    this.resultTimer = 0;
  };

  ClassificationGame.prototype.draw = function() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    if (this.phase === 'intro') {
      drawTextShadow('CLASSIFICATION: Wanted Posters', LOGICAL_W/2, 30, '#f1c40f', 9, 'center');
      drawTextShadow('Each outlaw has features:', LOGICAL_W/2, 65, '#ecf0f1', 6, 'center');
      drawTextShadow('Hat size, Weapon type, Scars', LOGICAL_W/2, 81, '#ecf0f1', 6, 'center');
      drawTextShadow('Classify each as BANDIT or CON ARTIST.', LOGICAL_W/2, 105, '#ecf0f1', 6, 'center');
      drawTextShadow('Look for patterns in the features!', LOGICAL_W/2, 125, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Start', LOGICAL_W/2, 180, '#f5deb3', 7, 'center');
      return;
    }

    if (this.phase === 'result') {
      drawTextShadow('CLASSIFICATION', LOGICAL_W/2, 20, '#f1c40f', 10, 'center');
      drawTextShadow('Score: ' + this.score + '/' + this.total, LOGICAL_W/2, 48, '#ecf0f1', 8, 'center');
      drawTextShadow('The rule was:', LOGICAL_W/2, 76, '#c49a6c', 7, 'center');
      drawTextShadow('BANDIT = Big hat OR (Gun AND Scar)', LOGICAL_W/2, 96, '#ecf0f1', 6, 'center');
      drawTextShadow('Classification uses features (inputs)', LOGICAL_W/2, 124, '#c49a6c', 6, 'center');
      drawTextShadow('to assign labels (outputs) to data.', LOGICAL_W/2, 140, '#c49a6c', 6, 'center');
      drawTextShadow("It's the basis of spam filters, medical", LOGICAL_W/2, 160, '#c49a6c', 6, 'center');
      drawTextShadow('diagnosis, and image recognition!', LOGICAL_W/2, 176, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Continue', LOGICAL_W/2, 210, '#f5deb3', 7, 'center');
      return;
    }

    var ol = this.outlaws[this.currentOutlaw];
    drawTextShadow('Poster ' + (this.currentOutlaw+1) + '/' + this.total + '  Score: ' + this.score, LOGICAL_W/2, 8, '#ecf0f1', 6, 'center');

    // Draw wanted poster
    drawRect(80, 30, 160, 140, '#f5deb3');
    ctx.strokeStyle = '#5c3a1e';
    ctx.lineWidth = 2 * SCALE;
    ctx.strokeRect(80 * SCALE, 30 * SCALE, 160 * SCALE, 140 * SCALE);

    drawText('WANTED', 160, 38, '#c0392b', 10, 'center');
    drawText('Hat: ' + ol.hat.toUpperCase(), 160, 72, '#1a1c2c', 7, 'center');
    drawText('Weapon: ' + ol.weapon.toUpperCase(), 160, 92, '#1a1c2c', 7, 'center');
    drawText('Scar: ' + (ol.scar ? 'YES' : 'NO'), 160, 112, '#1a1c2c', 7, 'center');

    if (this.showResult) {
      drawTextShadow((this.lastCorrect ? 'Correct! ' : 'Wrong! ') + 'Answer: ' + ol.type, LOGICAL_W/2, 175, this.lastCorrect ? '#27ae60' : '#c0392b', 7, 'center');
    }

    // Buttons
    if (!this.showResult && this.phase === 'play') {
      drawButton(40, 190, 100, 22, 'BANDIT');
      drawButton(180, 190, 100, 22, 'CON ARTIST');
    }
  };

  // ================================================
  // 4. REINFORCEMENT LEARNING MINI-GAME
  // ================================================
  function ReinforcementGame() {
    this.phase = 'intro';
    // Horse on a 5x3 grid, needs to reach goal
    this.gridW = 5;
    this.gridH = 3;
    this.horse = { x: 0, y: 1 };
    this.goal = { x: 4, y: 1 };
    this.obstacles = [{ x: 2, y: 1 }];
    this.episode = 0;
    this.maxEpisodes = 20;
    this.step = 0;
    this.maxSteps = 20;
    this.qTable = {};
    this.epsilon = 0.8;
    this.alpha = 0.5;
    this.gamma = 0.9;
    this.totalReward = 0;
    this.episodeRewards = [];
    this.autoPlay = false;
    this.autoTimer = 0;
    this.path = [];
    this.message = '';
    this.fellInHole = false;
  }

  ReinforcementGame.prototype.stateKey = function(x, y) { return x + ',' + y; };

  ReinforcementGame.prototype.getQ = function(state, action) {
    var key = state + ':' + action;
    return this.qTable[key] || 0;
  };

  ReinforcementGame.prototype.setQ = function(state, action, val) {
    this.qTable[state + ':' + action] = val;
  };

  ReinforcementGame.prototype.isObstacle = function(x, y) {
    for (var i = 0; i < this.obstacles.length; i++) {
      if (this.obstacles[i].x === x && this.obstacles[i].y === y) return true;
    }
    return false;
  };

  ReinforcementGame.prototype.bestAction = function(state) {
    var actions = ['up','down','left','right'];
    var best = actions[0], bestQ = this.getQ(state, actions[0]);
    for (var i = 1; i < actions.length; i++) {
      var q = this.getQ(state, actions[i]);
      if (q > bestQ) { bestQ = q; best = actions[i]; }
    }
    return best;
  };

  ReinforcementGame.prototype.takeAction = function(action) {
    var nx = this.horse.x, ny = this.horse.y;
    if (action === 'up') ny--;
    if (action === 'down') ny++;
    if (action === 'left') nx--;
    if (action === 'right') nx++;

    var oldState = this.stateKey(this.horse.x, this.horse.y);

    // Bounds check — penalize but don't move
    if (nx < 0 || nx >= this.gridW || ny < 0 || ny >= this.gridH) {
      var wallReward = -2;
      var oldQ = this.getQ(oldState, action);
      var newQ = oldQ + this.alpha * (wallReward - oldQ);
      this.setQ(oldState, action, newQ);
      this.totalReward += wallReward;
      return wallReward;
    }

    // Hole check — horse falls in, big penalty, episode ends
    if (this.isObstacle(nx, ny)) {
      this.horse.x = nx;
      this.horse.y = ny;
      this.path.push({ x: nx, y: ny });
      this.fellInHole = true;
      var holeReward = -10;
      var oldQ2 = this.getQ(oldState, action);
      var newQ2 = oldQ2 + this.alpha * (holeReward - oldQ2);
      this.setQ(oldState, action, newQ2);
      this.totalReward += holeReward;
      return holeReward;
    }

    this.horse.x = nx;
    this.horse.y = ny;
    this.path.push({ x: nx, y: ny });
    var newState = this.stateKey(nx, ny);

    var reward = -0.1; // small penalty per step
    if (nx === this.goal.x && ny === this.goal.y) reward = 10;

    // Q-learning update
    var bestNextQ = this.getQ(newState, this.bestAction(newState));
    var oldQ = this.getQ(oldState, action);
    var newQ = oldQ + this.alpha * (reward + this.gamma * bestNextQ - oldQ);
    this.setQ(oldState, action, newQ);

    this.totalReward += reward;
    return reward;
  };

  ReinforcementGame.prototype.runEpisode = function() {
    this.horse = { x: 0, y: 1 };
    this.path = [{ x: 0, y: 1 }];
    this.totalReward = 0;
    this.step = 0;
    this.fellInHole = false;

    for (var s = 0; s < this.maxSteps; s++) {
      var state = this.stateKey(this.horse.x, this.horse.y);
      var action;
      if (Math.random() < this.epsilon) {
        var actions = ['up','down','left','right'];
        action = actions[Math.floor(Math.random() * 4)];
      } else {
        action = this.bestAction(state);
      }
      var reward = this.takeAction(action);
      this.step++;
      if (this.fellInHole) break;
      if (this.horse.x === this.goal.x && this.horse.y === this.goal.y) break;
    }
    this.episodeRewards.push(this.totalReward);
    this.episode++;
    this.epsilon = Math.max(0.05, this.epsilon * 0.85);
  };

  ReinforcementGame.prototype.update = function() {
    if (this.phase === 'intro') {
      if (justPressed(' ') || justPressed('Enter')) this.phase = 'play';
      return;
    }
    if (this.phase === 'result') {
      if (justPressed(' ') || justPressed('Enter') || justPressed('Escape')) {
        endMinigame('reinforcement');
      }
      return;
    }

    if (hitButton(20, 210, 100, 20)) {
      this.runEpisode();
      if (this.episode >= this.maxEpisodes) this.phase = 'result';
    }
    if (hitButton(200, 210, 100, 20)) {
      for (var i = 0; i < 5 && this.episode < this.maxEpisodes; i++) {
        this.runEpisode();
      }
      if (this.episode >= this.maxEpisodes) this.phase = 'result';
    }
  };

  ReinforcementGame.prototype.draw = function() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    if (this.phase === 'intro') {
      drawTextShadow('REINFORCEMENT LEARNING', LOGICAL_W/2, 30, '#f1c40f', 9, 'center');
      drawTextShadow('Train a horse to reach the goal!', LOGICAL_W/2, 60, '#ecf0f1', 6, 'center');
      drawTextShadow('The horse tries random moves at first,', LOGICAL_W/2, 76, '#ecf0f1', 6, 'center');
      drawTextShadow('learning from rewards (+) and penalties (-).', LOGICAL_W/2, 92, '#ecf0f1', 6, 'center');
      drawTextShadow('Watch out for the HOLE - fall in and', LOGICAL_W/2, 116, '#c0392b', 6, 'center');
      drawTextShadow('the episode ends with a big penalty!', LOGICAL_W/2, 132, '#c0392b', 6, 'center');
      drawTextShadow("Watch it get smarter each episode!", LOGICAL_W/2, 152, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Start', LOGICAL_W/2, 180, '#f5deb3', 7, 'center');
      return;
    }

    if (this.phase === 'result') {
      drawTextShadow('REINFORCEMENT LEARNING', LOGICAL_W/2, 20, '#f1c40f', 10, 'center');
      drawTextShadow('The horse learned the path!', LOGICAL_W/2, 48, '#ecf0f1', 7, 'center');
      drawTextShadow('RL agents learn by trial and error.', LOGICAL_W/2, 76, '#c49a6c', 6, 'center');
      drawTextShadow('They explore (random actions) and exploit', LOGICAL_W/2, 92, '#c49a6c', 6, 'center');
      drawTextShadow('(best known actions). A Q-table stores', LOGICAL_W/2, 108, '#c49a6c', 6, 'center');
      drawTextShadow("what it's learned about each state.", LOGICAL_W/2, 124, '#c49a6c', 6, 'center');
      drawTextShadow('This is how game AIs and robots learn!', LOGICAL_W/2, 148, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Continue', LOGICAL_W/2, 200, '#f5deb3', 7, 'center');
      return;
    }

    var statusText = 'Episode: ' + this.episode + '/' + this.maxEpisodes;
    if (this.fellInHole) statusText += '  Fell in the hole!';
    var statusColor = this.fellInHole ? '#c0392b' : '#ecf0f1';
    drawTextShadow(statusText, LOGICAL_W/2, 6, statusColor, 6, 'center');

    // Draw grid
    var ox = 60, oy = 40, cellSize = 40;
    for (var y = 0; y < this.gridH; y++) {
      for (var x = 0; x < this.gridW; x++) {
        var cx = ox + x * cellSize, cy = oy + y * cellSize;
        var isObs = this.isObstacle(x, y);
        var isGoal = (x === this.goal.x && y === this.goal.y);
        var color = isObs ? '#0a0a0a' : (isGoal ? '#27ae60' : '#34495e');
        drawRect(cx, cy, cellSize - 2, cellSize - 2, color);
        if (isGoal) drawText('GOAL', cx + cellSize/2 - 1, cy + cellSize/2 - 5, '#ecf0f1', 5, 'center');
        if (isObs) {
          // Draw hole: dark pit with rim
          var hcx = (cx + cellSize/2 - 1) * SCALE;
          var hcy = (cy + cellSize/2 - 1) * SCALE;
          ctx.fillStyle = '#1a0505';
          ctx.beginPath();
          ctx.ellipse(hcx, hcy, 14 * SCALE, 10 * SCALE, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#c0392b';
          ctx.lineWidth = 2 * SCALE;
          ctx.stroke();
          drawText('HOLE', cx + cellSize/2 - 1, cy + cellSize/2 - 4, '#c0392b', 5, 'center');
        }
      }
    }

    // Draw path
    if (this.path.length > 1) {
      ctx.strokeStyle = '#f1c40f88';
      ctx.lineWidth = 2 * SCALE;
      ctx.beginPath();
      ctx.moveTo((ox + this.path[0].x * cellSize + cellSize/2) * SCALE, (oy + this.path[0].y * cellSize + cellSize/2) * SCALE);
      for (var i = 1; i < this.path.length; i++) {
        ctx.lineTo((ox + this.path[i].x * cellSize + cellSize/2) * SCALE, (oy + this.path[i].y * cellSize + cellSize/2) * SCALE);
      }
      ctx.stroke();
    }

    // Draw horse position
    var hx = ox + this.horse.x * cellSize + cellSize/2;
    var hy = oy + this.horse.y * cellSize + cellSize/2;
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(hx * SCALE, hy * SCALE, 8 * SCALE, 0, Math.PI * 2);
    ctx.fill();
    drawText('H', hx, hy - 4, '#1a1c2c', 7, 'center');

    // Reward chart
    drawText('Rewards per episode:', 20, 170, '#c49a6c', 5);
    var chartX = 20, chartY = 182, chartW = 280, chartH = 22;
    drawRect(chartX, chartY, chartW, chartH, '#34495e');
    if (this.episodeRewards.length > 0) {
      var maxR = 10;
      var minR = -5;
      var barW = chartW / this.maxEpisodes;
      for (var i = 0; i < this.episodeRewards.length; i++) {
        var val = (this.episodeRewards[i] - minR) / (maxR - minR);
        val = Math.max(0, Math.min(1, val));
        var barH = val * chartH;
        var color = this.episodeRewards[i] > 0 ? '#27ae60' : '#c0392b';
        drawRect(chartX + i * barW, chartY + chartH - barH, barW - 1, barH, color);
      }
    }

    // Buttons
    if (this.phase === 'play') {
      drawButton(20, 210, 100, 20, 'Train Once');
      drawButton(200, 210, 100, 20, 'Train x5');
    }
  };

  // ================================================
  // 5. NEURAL NETWORK MINI-GAME
  // ================================================
  function NeuralNetGame() {
    this.phase = 'intro';
    // Simple 2-input, 1-output perceptron (no hidden layer)
    // Three challenges: OR gate, AND gate, then both must pass
    this.weights = [0.0, 0.0];
    this.bias = 0.0;
    this.challenges = [
      { name: 'OR gate',  cases: [[0,0,0],[0,1,1],[1,0,1],[1,1,1]] },
      { name: 'AND gate', cases: [[0,0,0],[0,1,0],[1,0,0],[1,1,1]] },
    ];
    this.currentChallenge = 0;
    this.solveCount = 0;
    this.outputs = [0,0,0,0];
    this.message = '';
    this.computeAll();
    // Slider definitions: x, y, w for each adjustable param
    this.sliders = [
      { label: 'W1', x: 20, y: 170, w: 120, min: -5, max: 5, get: function(g){return g.weights[0];}, set: function(g,v){g.weights[0]=v;} },
      { label: 'W2', x: 20, y: 192, w: 120, min: -5, max: 5, get: function(g){return g.weights[1];}, set: function(g,v){g.weights[1]=v;} },
      { label: 'Bias', x: 180, y: 170, w: 120, min: -5, max: 5, get: function(g){return g.bias;}, set: function(g,v){g.bias=v;} },
    ];
    this.dragging = -1;
  }

  NeuralNetGame.prototype.sigmoid = function(x) { return 1 / (1 + Math.exp(-x)); };

  NeuralNetGame.prototype.computeAll = function() {
    var ch = this.challenges[this.currentChallenge];
    this.outputs = [];
    for (var i = 0; i < ch.cases.length; i++) {
      var c = ch.cases[i];
      var z = c[0] * this.weights[0] + c[1] * this.weights[1] + this.bias;
      this.outputs.push(this.sigmoid(z));
    }
  };

  NeuralNetGame.prototype.checkSolution = function() {
    var ch = this.challenges[this.currentChallenge];
    for (var i = 0; i < ch.cases.length; i++) {
      var predicted = this.outputs[i] >= 0.5 ? 1 : 0;
      if (predicted !== ch.cases[i][2]) return false;
    }
    return true;
  };

  NeuralNetGame.prototype.update = function() {
    if (this.phase === 'intro') {
      if (justPressed(' ') || justPressed('Enter')) this.phase = 'play';
      return;
    }
    if (this.phase === 'result') {
      if (justPressed(' ') || justPressed('Enter') || justPressed('Escape')) {
        endMinigame('neuralNet');
      }
      return;
    }

    // Slider interaction
    var sliderH = 14;
    if (mouseDown) {
      if (this.dragging >= 0) {
        var sl = this.sliders[this.dragging];
        var ratio = (mouseX - sl.x) / sl.w;
        ratio = Math.max(0, Math.min(1, ratio));
        var val = sl.min + ratio * (sl.max - sl.min);
        val = Math.round(val * 10) / 10;
        sl.set(this, val);
        this.computeAll();
      } else if (mouseJustClicked) {
        for (var i = 0; i < this.sliders.length; i++) {
          var sl = this.sliders[i];
          if (mouseX >= sl.x && mouseX <= sl.x + sl.w && mouseY >= sl.y && mouseY <= sl.y + sliderH) {
            this.dragging = i;
            break;
          }
        }
      }
    } else {
      this.dragging = -1;
    }

    // Check button
    if (hitButton(100, 215, 60, 18)) {
      if (this.checkSolution()) {
        this.solveCount++;
        this.message = 'Correct!';
        if (this.solveCount >= 2) {
          this.phase = 'result';
        } else {
          this.currentChallenge = 1;
          this.weights = [0.0, 0.0];
          this.bias = 0.0;
          this.computeAll();
        }
      } else {
        this.message = 'Not quite - adjust the weights!';
      }
    }
    // Skip button
    if (hitButton(180, 215, 60, 18)) {
      this.phase = 'result';
      this.solveCount = 2;
    }
  };

  NeuralNetGame.prototype.draw = function() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    if (this.phase === 'intro') {
      drawTextShadow('NEURAL NETWORK: Fix the Telegraph', LOGICAL_W/2, 25, '#f1c40f', 9, 'center');
      drawTextShadow('A neuron takes inputs, multiplies by', LOGICAL_W/2, 55, '#ecf0f1', 6, 'center');
      drawTextShadow('WEIGHTS, adds a BIAS, and outputs a signal.', LOGICAL_W/2, 71, '#ecf0f1', 6, 'center');
      drawTextShadow('Drag the sliders to adjust W1, W2, Bias.', LOGICAL_W/2, 95, '#c49a6c', 6, 'center');
      drawTextShadow('Make the output match the target for', LOGICAL_W/2, 115, '#c49a6c', 6, 'center');
      drawTextShadow('ALL four input combinations!', LOGICAL_W/2, 131, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Start', LOGICAL_W/2, 180, '#f5deb3', 7, 'center');
      return;
    }

    if (this.phase === 'result') {
      drawTextShadow('NEURAL NETWORKS', LOGICAL_W/2, 20, '#f1c40f', 10, 'center');
      drawTextShadow('Telegraph fixed!', LOGICAL_W/2, 48, '#ecf0f1', 7, 'center');
      drawTextShadow('A neuron computes: output = f(w1*x1 + w2*x2 + bias)', LOGICAL_W/2, 74, '#c49a6c', 5, 'center');
      drawTextShadow('where f is an activation function (sigmoid).', LOGICAL_W/2, 88, '#c49a6c', 6, 'center');
      drawTextShadow('Stack many neurons in layers and you get', LOGICAL_W/2, 108, '#c49a6c', 6, 'center');
      drawTextShadow('a NEURAL NETWORK - the basis of deep learning!', LOGICAL_W/2, 124, '#c49a6c', 6, 'center');
      drawTextShadow('Training adjusts weights automatically', LOGICAL_W/2, 148, '#c49a6c', 6, 'center');
      drawTextShadow('using gradient descent (the canyon!).', LOGICAL_W/2, 164, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Continue', LOGICAL_W/2, 200, '#f5deb3', 7, 'center');
      return;
    }

    var ch = this.challenges[this.currentChallenge];
    drawTextShadow('Challenge ' + (this.currentChallenge + 1) + '/2: ' + ch.name, LOGICAL_W/2, 6, '#f1c40f', 7, 'center');

    // Draw truth table
    drawText('In1  In2  Target  Got', LOGICAL_W/2, 22, '#c49a6c', 5, 'center');
    for (var i = 0; i < ch.cases.length; i++) {
      var c = ch.cases[i];
      var predicted = this.outputs[i] >= 0.5 ? 1 : 0;
      var correct = predicted === c[2];
      var y = 35 + i * 16;
      drawText('  ' + c[0] + '      ' + c[1] + '       ' + c[2] + '      ', LOGICAL_W/2 - 20, y, '#ecf0f1', 6, 'center');
      drawText(predicted.toString(), LOGICAL_W/2 + 58, y, correct ? '#27ae60' : '#c0392b', 6, 'center');
      // Show raw output
      drawText('(' + this.outputs[i].toFixed(2) + ')', LOGICAL_W/2 + 85, y, '#95a5a6', 5, 'center');
    }

    // Draw neuron diagram
    drawText('output = sigmoid( In1*W1 + In2*W2 + Bias )', LOGICAL_W/2, 106, '#c49a6c', 5, 'center');

    // Draw neuron visual
    var nx = 160, ny = 135, nr = 16;
    // Input arrows
    ctx.strokeStyle = '#ecf0f1';
    ctx.lineWidth = SCALE;
    ctx.beginPath(); ctx.moveTo(60*SCALE, 128*SCALE); ctx.lineTo((nx-nr)*SCALE, ny*SCALE); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(60*SCALE, 148*SCALE); ctx.lineTo((nx-nr)*SCALE, ny*SCALE); ctx.stroke();
    // Output arrow
    ctx.beginPath(); ctx.moveTo((nx+nr)*SCALE, ny*SCALE); ctx.lineTo(260*SCALE, ny*SCALE); ctx.stroke();
    // Neuron circle
    ctx.fillStyle = '#2980b9';
    ctx.beginPath(); ctx.arc(nx*SCALE, ny*SCALE, nr*SCALE, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#ecf0f1'; ctx.stroke();
    drawText('f', nx, ny - 4, '#ecf0f1', 7, 'center');
    // Labels
    drawText('In1', 40, 124, '#ecf0f1', 5, 'center');
    drawText('In2', 40, 144, '#ecf0f1', 5, 'center');
    drawText('Out', 275, 131, '#ecf0f1', 5, 'center');

    // Sliders
    var sliderH = 14;
    for (var i = 0; i < this.sliders.length; i++) {
      var sl = this.sliders[i];
      var val = sl.get(this);
      var ratio = (val - sl.min) / (sl.max - sl.min);
      // Track
      drawRect(sl.x, sl.y + 5, sl.w, 4, '#34495e');
      // Filled portion
      drawRect(sl.x, sl.y + 5, sl.w * ratio, 4, '#2980b9');
      // Thumb
      var thumbX = sl.x + sl.w * ratio;
      drawRect(thumbX - 3, sl.y + 1, 6, sliderH - 2, this.dragging === i ? '#f1c40f' : '#ecf0f1');
      // Label
      drawText(sl.label + ': ' + val.toFixed(1), sl.x, sl.y - 8, '#ecf0f1', 5);
    }

    // Message
    if (this.message) {
      drawTextShadow(this.message, LOGICAL_W/2, 207, '#f1c40f', 6, 'center');
    }

    // Buttons
    if (this.phase === 'play') {
      drawButton(100, 215, 60, 18, 'Check');
      drawButton(180, 215, 60, 18, 'Skip');
    }
  };

  // ================================================
  // 6. GRADIENT DESCENT MINI-GAME
  // ================================================
  function GradientDescentGame() {
    this.phase = 'intro';
    this.mapSize = 13;
    this.heightMap = [];
    this.playerPos = { x: 0, y: 0 };
    this.goalPos = { x: 0, y: 0 };
    this.localMin = { x: 0, y: 0 };
    this.steps = 0;
    this.maxSteps = 40;
    this.learningRate = 1;
    this.found = false;
    this.visited = [];
    this.trappedInLocal = false;

    // Generate heightmap with a global minimum and a local minimum (trap)
    // Global min near (10,10), local min near (3,3), start at (0,0) = high ground
    var minVal = Infinity;
    for (var y = 0; y < this.mapSize; y++) {
      this.heightMap[y] = [];
      this.visited[y] = [];
      for (var x = 0; x < this.mapSize; x++) {
        this.visited[y][x] = false;
        // Global min near (10,10): deep valley
        var dx1 = x - 10, dy1 = y - 10;
        var v1 = dx1 * dx1 + dy1 * dy1;
        // Local min near (3,4): shallower valley (trap!)
        var dx2 = x - 3, dy2 = y - 4;
        var v2 = dx2 * dx2 + dy2 * dy2;
        // Combine: pick the lower of the two bowls, but scale them differently
        var h1 = v1 * 0.3 + 2;   // global min = 2
        var h2 = v2 * 0.5 + 8;   // local min = 8
        var h = Math.min(h1, h2);
        this.heightMap[y][x] = Math.round(h * 10) / 10;
        if (h < minVal) {
          minVal = h;
          this.goalPos = { x: x, y: y };
        }
      }
    }
    this.localMin = { x: 3, y: 4 };
    this.playerPos = { x: 0, y: 0 };
    this.visited[0][0] = true;
  }

  GradientDescentGame.prototype.update = function() {
    if (this.phase === 'intro') {
      if (justPressed(' ') || justPressed('Enter')) this.phase = 'play';
      return;
    }
    if (this.phase === 'result') {
      if (justPressed(' ') || justPressed('Enter') || justPressed('Escape')) {
        endMinigame('gradientDescent');
      }
      return;
    }

    var moved = false;
    var lr = this.learningRate;
    var nx = this.playerPos.x, ny = this.playerPos.y;
    if (justPressed('ArrowUp') || justPressed('w') || justPressed('W')) { ny -= lr; moved = true; }
    if (justPressed('ArrowDown') || justPressed('s') || justPressed('S')) { ny += lr; moved = true; }
    if (justPressed('ArrowLeft') || justPressed('a') || justPressed('A')) { nx -= lr; moved = true; }
    if (justPressed('ArrowRight') || justPressed('d') || justPressed('D')) { nx += lr; moved = true; }

    if (moved) {
      nx = Math.max(0, Math.min(this.mapSize - 1, nx));
      ny = Math.max(0, Math.min(this.mapSize - 1, ny));
      this.playerPos.x = nx;
      this.playerPos.y = ny;
      this.visited[ny][nx] = true;
      this.steps++;
    }

    // Learning rate cycle
    if (hitButton(10, 212, 70, 18)) {
      this.learningRate = this.learningRate >= 3 ? 1 : this.learningRate + 1;
    }

    // Check win: within 1 cell of global min
    var px = this.playerPos.x, py = this.playerPos.y;
    if (Math.abs(px - this.goalPos.x) <= 1 && Math.abs(py - this.goalPos.y) <= 1) {
      this.found = true;
      this.phase = 'result';
    }

    // Check if stuck at local min
    if (Math.abs(px - this.localMin.x) <= 1 && Math.abs(py - this.localMin.y) <= 1) {
      this.trappedInLocal = true;
    } else {
      this.trappedInLocal = false;
    }

    if (this.steps >= this.maxSteps) {
      this.phase = 'result';
    }
  };

  GradientDescentGame.prototype.draw = function() {
    drawRect(0, 0, LOGICAL_W, LOGICAL_H, '#1a1c2c');

    if (this.phase === 'intro') {
      drawTextShadow('GRADIENT DESCENT: Find the Valley', LOGICAL_W/2, 25, '#f1c40f', 9, 'center');
      drawTextShadow('Move through the canyon heightmap to', LOGICAL_W/2, 58, '#ecf0f1', 6, 'center');
      drawTextShadow('find the LOWEST point. Follow the', LOGICAL_W/2, 74, '#ecf0f1', 6, 'center');
      drawTextShadow('numbers downhill! Darker = lower.', LOGICAL_W/2, 90, '#ecf0f1', 6, 'center');
      drawTextShadow('Change LEARNING RATE to adjust step size.', LOGICAL_W/2, 114, '#c49a6c', 6, 'center');
      drawTextShadow('Beware the LOCAL MINIMUM - a valley', LOGICAL_W/2, 134, '#c49a6c', 6, 'center');
      drawTextShadow("that looks low but isn't the lowest!", LOGICAL_W/2, 150, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Start', LOGICAL_W/2, 190, '#f5deb3', 7, 'center');
      return;
    }

    if (this.phase === 'result') {
      drawTextShadow('GRADIENT DESCENT', LOGICAL_W/2, 20, '#f1c40f', 10, 'center');
      if (this.found) {
        drawTextShadow('You found the global minimum in ' + this.steps + ' steps!', LOGICAL_W/2, 48, '#27ae60', 7, 'center');
      } else {
        drawTextShadow('Out of steps! Did you get trapped?', LOGICAL_W/2, 48, '#c0392b', 7, 'center');
      }
      drawTextShadow('Gradient Descent follows the slope downhill', LOGICAL_W/2, 76, '#c49a6c', 6, 'center');
      drawTextShadow("to find a function's minimum value.", LOGICAL_W/2, 92, '#c49a6c', 6, 'center');
      drawTextShadow('LEARNING RATE: too big overshoots, too', LOGICAL_W/2, 112, '#c49a6c', 6, 'center');
      drawTextShadow('small gets stuck. Balance is key!', LOGICAL_W/2, 128, '#c49a6c', 6, 'center');
      drawTextShadow('LOCAL MINIMA are traps - sometimes you', LOGICAL_W/2, 148, '#c49a6c', 6, 'center');
      drawTextShadow('need a bigger step to escape them.', LOGICAL_W/2, 164, '#c49a6c', 6, 'center');
      drawTextShadow('[SPACE] Continue', LOGICAL_W/2, 200, '#f5deb3', 7, 'center');
      return;
    }

    var px = this.playerPos.x, py = this.playerPos.y;
    var curH = this.heightMap[py][px];
    drawTextShadow('Steps: ' + this.steps + '/' + this.maxSteps + '  Height: ' + curH.toFixed(1), LOGICAL_W/2, 4, '#ecf0f1', 6, 'center');

    // Draw heightmap
    var cellSize = 14;
    var ox = (LOGICAL_W - this.mapSize * cellSize) / 2;
    var oy = 18;

    // Find min/max for coloring
    var hMin = 2, hMax = 50;

    for (var y = 0; y < this.mapSize; y++) {
      for (var x = 0; x < this.mapSize; x++) {
        var h = this.heightMap[y][x];
        var norm = Math.max(0, Math.min(1, (h - hMin) / (hMax - hMin)));

        // Fog of war: only reveal cells within vision range or previously visited
        var dist = Math.abs(x - px) + Math.abs(y - py);
        var visible = dist <= 3;
        var seen = this.visited[y][x];

        if (!visible && !seen) {
          drawRect(ox + x * cellSize, oy + y * cellSize, cellSize - 1, cellSize - 1, '#2c3e50');
          continue;
        }

        // Color: green (low/good) through yellow to red-brown (high/bad)
        var r, g, b;
        if (norm < 0.5) {
          var t = norm * 2;
          r = Math.floor(39 + t * 200);
          g = Math.floor(174 - t * 80);
          b = Math.floor(96 - t * 70);
        } else {
          var t = (norm - 0.5) * 2;
          r = Math.floor(239 - t * 100);
          g = Math.floor(94 - t * 60);
          b = Math.floor(26 + t * 10);
        }

        var dimFactor = visible ? 1.0 : 0.5;
        drawRect(ox + x * cellSize, oy + y * cellSize, cellSize - 1, cellSize - 1,
          'rgb(' + Math.floor(r*dimFactor) + ',' + Math.floor(g*dimFactor) + ',' + Math.floor(b*dimFactor) + ')');

        // Show height number for visible cells
        if (visible) {
          drawText(Math.floor(h).toString(), ox + x * cellSize + cellSize/2, oy + y * cellSize + 3, '#ecf0f1', 4, 'center');
        }
      }
    }

    // Draw player
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc((ox + px * cellSize + cellSize/2) * SCALE, (oy + py * cellSize + cellSize/2) * SCALE, 5 * SCALE, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1c2c';
    ctx.lineWidth = SCALE;
    ctx.stroke();

    // Arrows showing which neighbor is lowest (gradient hint)
    if (this.phase === 'play') {
      var bestDir = '', bestH = curH;
      var dirs = [
        { dx: 0, dy: -1, arrow: '^' },
        { dx: 0, dy: 1, arrow: 'v' },
        { dx: -1, dy: 0, arrow: '<' },
        { dx: 1, dy: 0, arrow: '>' },
      ];
      for (var i = 0; i < dirs.length; i++) {
        var nx2 = px + dirs[i].dx, ny2 = py + dirs[i].dy;
        if (nx2 >= 0 && nx2 < this.mapSize && ny2 >= 0 && ny2 < this.mapSize) {
          if (this.heightMap[ny2][nx2] < bestH) {
            bestH = this.heightMap[ny2][nx2];
            bestDir = dirs[i].arrow;
          }
        }
      }
      if (bestDir) {
        drawTextShadow('Steepest: ' + bestDir, LOGICAL_W/2, LOGICAL_H - 36, '#27ae60', 6, 'center');
      } else {
        drawTextShadow('Local minimum!', LOGICAL_W/2, LOGICAL_H - 36, '#c0392b', 6, 'center');
      }
    }

    // Trap warning
    if (this.trappedInLocal) {
      drawTextShadow('Stuck? Try a bigger learning rate!', LOGICAL_W/2, LOGICAL_H - 24, '#f1c40f', 5, 'center');
    }

    // Buttons
    if (this.phase === 'play') {
      drawButton(10, 212, 70, 18, 'LR: ' + this.learningRate);
    }
  };

  // ============================================================
  // MAIN GAME LOOP
  // ============================================================
  var frameCount = 0;

  function update() {
    // Music toggle (works in any state)
    if (justPressed('m') || justPressed('M')) {
      IR.Music.toggle();
    }

    switch (gameState) {
      case STATE.TITLE:
        if (justPressed(' ') || justPressed('Enter')) {
          IR.Music.init();
          IR.Music.play('title');
          intro.scene = 0;
          intro.phase = 'fadein';
          intro.timer = 0;
          intro.sceneTime = 0;
          intro.totalChars = 0;
          intro.charTimer = 0;
          gameState = STATE.INTRO;
        }
        break;
      case STATE.INTRO:
        updateIntro();
        break;
      case STATE.EXPLORE:
        updatePlayer();
        updateCamera();
        break;
      case STATE.DIALOGUE:
        updateDialogue();
        break;
      case STATE.TRANSITION:
        updateTransition();
        updateCamera();
        break;
      case STATE.MINIGAME:
        if (activeMinigame) activeMinigame.update();
        break;
    }
  }

  function draw() {
    // Clear
    ctx.fillStyle = '#1a1c2c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    switch (gameState) {
      case STATE.TITLE:
        drawTitle();
        break;
      case STATE.INTRO:
        drawIntro();
        break;
      case STATE.EXPLORE:
      case STATE.DIALOGUE:
      case STATE.TRANSITION:
        drawArea();
        drawNPCs();
        drawPlayer();
        drawHUD();
        if (gameState === STATE.DIALOGUE) drawDialogue();
        if (gameState === STATE.TRANSITION) {
          drawRect(0, 0, LOGICAL_W, LOGICAL_H, 'rgba(0,0,0,' + transition.alpha + ')');
        }
        break;
      case STATE.MINIGAME:
        if (activeMinigame) activeMinigame.draw();
        break;
      case STATE.COMPLETE:
        drawComplete();
        break;
    }

    // Check game completion
    if (progress.gameComplete && gameState === STATE.EXPLORE) {
      gameState = STATE.COMPLETE;
    }
  }

  function gameLoop() {
    update();
    draw();
    clearInputFrame();
    frameCount++;
    requestAnimationFrame(gameLoop);
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================
  function init() {
    S.init();
    document.getElementById('loadingScreen').classList.add('hidden');
    gameLoop();
  }

  // Start when page loads
  if (document.readyState === 'complete') {
    init();
  } else {
    window.addEventListener('load', init);
  }
})();
