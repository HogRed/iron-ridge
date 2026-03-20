// ============================================================
// WORLD.JS - Area Maps, NPCs, Dialogue Data for Iron Ridge
// ============================================================
var IR = window.IR || {};

IR.World = (function() {
  var S = IR.Sprites;

  // Tile name mapping for ground layers
  var GROUND = {
    '.': 'sand',
    'g': 'grass',
    's': 'stone',
    'w': 'wood',
    'd': 'dark_wood',
    'm': 'mine_floor',
    'W': 'water',
    'p': 'dirt_path',
    'P': 'platform',
  };

  // Object codes -> { sprite, blocked }
  var OBJ = {
    '.': null,
    'A': { sprite: 'wall_adobe', blocked: true },
    'B': { sprite: 'wall_wood', blocked: true },
    'M': { sprite: 'wall_mine', blocked: true },
    'c': { sprite: 'cactus', blocked: true },
    'r': { sprite: 'rock', blocked: true },
    'b': { sprite: 'barrel', blocked: true },
    'f': { sprite: 'fence_h', blocked: true },
    'F': { sprite: 'fence_v', blocked: true },
    't': { sprite: 'table', blocked: true },
    'h': { sprite: 'chair', blocked: false },
    'S': { sprite: 'sign', blocked: true },
    'D': { sprite: 'door', blocked: false },
    'E': { sprite: 'mine_entrance', blocked: false },
    'R': { sprite: 'rail_h', blocked: false },
    'W': { sprite: 'wanted_poster', blocked: true },
    'H': { sprite: 'hay', blocked: true },
    'P': { sprite: 'piano', blocked: true },
    'T': { sprite: 'telegraph', blocked: true },
    'J': { sprite: 'jail_bars', blocked: true },
    'G': { sprite: 'trough', blocked: true },
    'K': { sprite: 'hitching_post', blocked: true },
    'L': { sprite: 'desk', blocked: true },
    'N': { sprite: 'train', blocked: true },
    'X': { sprite: 'star_badge', blocked: true },
  };

  // Parse a map from arrays of strings
  function parseMap(groundRows, objectRows) {
    var height = groundRows.length;
    var width = groundRows[0].length;
    var ground = [];
    var objects = [];
    var collision = [];

    for (var y = 0; y < height; y++) {
      ground[y] = [];
      objects[y] = [];
      collision[y] = [];
      for (var x = 0; x < width; x++) {
        var gc = groundRows[y][x] || '.';
        ground[y][x] = GROUND[gc] || 'sand';

        var oc = objectRows[y] ? (objectRows[y][x] || '.') : '.';
        var objDef = OBJ[oc];
        objects[y][x] = objDef ? objDef.sprite : null;
        collision[y][x] = objDef ? objDef.blocked : false;

        // Water is always blocked
        if (gc === 'W') collision[y][x] = true;
      }
    }
    return { width: width, height: height, ground: ground, objects: objects, collision: collision };
  }

  // =============================================
  // AREA DEFINITIONS
  // =============================================

  // 1. DUSTY TRAIL (20x15) - Starting area
  var dusty_trail = parseMap([
    '....................', // row 0
    '....................', // row 1
    '....................', // row 2
    '..........g.........',
    '...g................',
    '....................', // row 5
    'ppppppppppppppppppp.',
    'ppppppppppppppppppp.',
    'ppppppppppppppppppp.',
    '....................', // row 9
    '....................', // row 10
    '....g...............',
    '....................', // row 12
    '....................', // row 13
    '....................', // row 14
  ],[
    '....................',
    'c.......r...........',
    '....................',
    '..........c.........',
    '...c................',
    '.........S..........',
    '....................',
    '....................',
    '....................',
    '....................',
    'r.....c.............',
    '....c..........r....',
    '....................',
    '.......c............',
    '..r.................',
  ]);

  // 2. IRON RIDGE TOWN (20x15) - Central hub
  var town = parseMap([
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'ssssssssssssssssssss',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
  ],[
    'AAADAAAA.AAADAAAAAAA',
    'AAADAAAA.AAADAAAAAAA',
    '....................',
    'b.K..........K....b.',
    '....................',
    '....................',
    'AADAA.....AADAAA....',
    'AADAA.....AADAAA....',
    '....................',
    '....................',
    '....................',
    'b...........K....b..',
    '....................',
    '....................',
    '....................',
  ]);

  // 3. SILVER MINE (20x15) - Interior, Clustering mini-game
  var mine = parseMap([
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmmmmmmmm',
  ],[
    'MMMMMMMMMMMMMMMMMMMM',
    'M..................M',
    'M..r.............r.M',
    'M..................M',
    'M.....r............M',
    'M..................M',
    'M..........r.......M',
    'M..................M',
    'M..................M',
    'M.r................M',
    'M..................M',
    'M..................M',
    'M..............r...M',
    'M..................M',
    'MMMMMMMMM.MMMMMMMMMM',
  ]);

  // 4. SALOON (20x15) - Decision Tree mini-game
  var saloon = parseMap([
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
  ],[
    'BBBBBBBBBBBBBBBBBBBB',
    'B............bbbbb.B',
    'B............bbbbb.B',
    'B..................B',
    'B.....t..t.........B',
    'B.....h..h.........B',
    'B..................B',
    'B.P................B',
    'B..................B',
    'B.....t..t.........B',
    'B.....h..h.........B',
    'B..................B',
    'B..................B',
    'B..................B',
    'BBBBBBBBB.BBBBBBBBBB',
  ]);

  // 5. SHERIFF'S OFFICE (20x15) - Classification mini-game
  var sheriff = parseMap([
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
  ],[
    'BBBBBBBBBBBBBBBBBBBB',
    'B.WWWW.........JJJJB',
    'B..............JJJJB',
    'B..............JJJJB',
    'B..................B',
    'B..LL..............B',
    'B..LL..............B',
    'B..................B',
    'B..................B',
    'B..................B',
    'B..................B',
    'B..................B',
    'B..................B',
    'B..................B',
    'BBBBBBBBB.BBBBBBBBBB',
  ]);

  // 6. ROSA'S RANCH (20x15) - Reinforcement Learning mini-game
  var ranch = parseMap([
    '....................',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'gggggggggggggggggggg',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
  ],[
    '....................',
    'ffffffffffffffff....',
    'F..............F....',
    'F..............F....',
    'F..............F.H..',
    'F..............F.H..',
    'F..............F....',
    'F..............F....',
    'F..............F.G..',
    'F..............F....',
    'ffffffffffffffff....',
    '....................',
    '....................',
    '....................',
    '....................',
  ]);

  // 7. TELEGRAPH OFFICE (20x15) - Neural Networks mini-game
  var telegraph = parseMap([
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwww',
  ],[
    'BBBBBBBBBBBBBBBBBBBB',
    'B..................B',
    'B..TT..............B',
    'B..TT..............B',
    'B..................B',
    'B..............TT..B',
    'B..............TT..B',
    'B..................B',
    'B..TT..............B',
    'B..TT..............B',
    'B..................B',
    'B..................B',
    'B..................B',
    'B..................B',
    'BBBBBBBBB.BBBBBBBBBB',
  ]);

  // 8. CANYON PASS (30x15) - Gradient Descent mini-game
  var canyon = parseMap([
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    'pppppppppppppppppppppppppppppp',
    'pppppppppppppppppppppppppppppp',
    'pppppppppppppppppppppppppppppp',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
  ],[
    'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
    'r.r...r..r...r.r..r...r..r..r',
    'r...r...r..r.....r..r...r...r',
    'r.....r.....r.r.....r.....r.r',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    'r.....r.....r.r.....r......r.',
    'r...r...r..r.....r..r...r..r.',
    'r.r...r..r...r.r..r...r..r.r.',
    'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
  ]);

  // 9. TRAIN STATION (20x15) - Finale
  var train_station = parseMap([
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'PPPPPPPPPPPPPPPPPPPP',
    'PPPPPPPPPPPPPPPPPPPP',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
    'pppppppppppppppppppp',
  ],[
    '.........AAAAAA.....',
    '.........ADDDDA.....',
    '.........ADDDDA.....',
    '.........AAAAAA.....',
    '....................',
    'RRRRRRRRRRRRRRRRRRRR',
    'NNNN................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
  ]);

  // =============================================
  // NPC DEFINITIONS
  // =============================================
  var npcs = {
    dusty_trail: [
      { id: 'old_pete', x: 15, y: 7, sprite: 'old_pete', dir: 'idle', dialogueKey: 'old_pete' },
    ],
    town: [
      { id: 'townsfolk1', x: 5, y: 5, sprite: 'old_pete', dir: 'idle', dialogueKey: 'townsfolk1' },
    ],
    mine: [
      { id: 'maggie', x: 10, y: 5, sprite: 'maggie', dir: 'idle', dialogueKey: 'maggie' },
    ],
    saloon: [
      { id: 'dan', x: 14, y: 3, sprite: 'dan', dir: 'idle', dialogueKey: 'dan' },
    ],
    sheriff: [
      { id: 'sheriff', x: 6, y: 4, sprite: 'sheriff', dir: 'idle', dialogueKey: 'sheriff' },
    ],
    ranch: [
      { id: 'rosa', x: 17, y: 6, sprite: 'rosa', dir: 'idle', dialogueKey: 'rosa' },
    ],
    telegraph: [
      { id: 'otto', x: 10, y: 6, sprite: 'otto', dir: 'idle', dialogueKey: 'otto' },
    ],
    canyon: [],
    train_station: [
      { id: 'professor', x: 12, y: 9, sprite: 'professor', dir: 'idle', dialogueKey: 'professor' },
    ],
  };

  // =============================================
  // TRANSITIONS between areas
  // =============================================
  var transitions = {
    dusty_trail: [
      { x: 19, y: 6, w: 1, h: 3, target: 'town', tx: 1, ty: 4 },
    ],
    town: [
      // West -> dusty trail
      { x: 0, y: 2, w: 1, h: 10, target: 'dusty_trail', tx: 18, ty: 7 },
      // North doors (row 0-1): saloon left, sheriff right
      { x: 3, y: 0, w: 1, h: 2, target: 'saloon', tx: 9, ty: 11 },
      { x: 12, y: 0, w: 1, h: 2, target: 'sheriff', tx: 9, ty: 11 },
      // South doors (row 6-7): telegraph left, mine entrance right
      { x: 2, y: 6, w: 1, h: 2, target: 'telegraph', tx: 9, ty: 11 },
      { x: 12, y: 6, w: 1, h: 2, target: 'mine', tx: 9, ty: 11 },
      // East -> ranch
      { x: 19, y: 4, w: 1, h: 8, target: 'ranch', tx: 17, ty: 12 },
      // South -> canyon
      { x: 8, y: 14, w: 4, h: 1, target: 'canyon', tx: 2, ty: 4 },
    ],
    mine: [
      { x: 9, y: 14, w: 2, h: 1, target: 'town', tx: 12, ty: 9 },
    ],
    saloon: [
      { x: 9, y: 14, w: 2, h: 1, target: 'town', tx: 3, ty: 3 },
    ],
    sheriff: [
      { x: 9, y: 14, w: 2, h: 1, target: 'town', tx: 12, ty: 3 },
    ],
    ranch: [
      { x: 8, y: 13, w: 4, h: 2, target: 'town', tx: 18, ty: 4 },
      { x: 0, y: 0, w: 1, h: 15, target: 'town', tx: 18, ty: 4 },
      { x: 19, y: 0, w: 1, h: 15, target: 'town', tx: 18, ty: 4 },
    ],
    telegraph: [
      { x: 9, y: 14, w: 2, h: 1, target: 'town', tx: 2, ty: 9 },
    ],
    canyon: [
      { x: 0, y: 6, w: 1, h: 3, target: 'town', tx: 9, ty: 11 },
      { x: 29, y: 6, w: 1, h: 3, target: 'train_station', tx: 3, ty: 9 },
    ],
    train_station: [
      { x: 0, y: 6, w: 1, h: 9, target: 'canyon', tx: 27, ty: 7 },
      { x: 0, y: 14, w: 20, h: 1, target: 'canyon', tx: 27, ty: 7 },
    ],
  };

  // =============================================
  // DIALOGUE DATA
  // =============================================
  var dialogues = {
    old_pete: [
      {
        condition: function(state) { return !state.metPete; },
        lines: [
          { speaker: 'Old Pete', text: "Well I'll be... another drifter comin' through." },
          { speaker: 'Old Pete', text: "Name's Pete. Been prospectin' these hills for forty years." },
          { speaker: 'Old Pete', text: "You look like you're searchin' for somethin', stranger." },
          { speaker: 'Old Pete', text: "Head east to Iron Ridge. Folks there got problems need solvin'." },
          { speaker: 'Old Pete', text: "They say a Professor at the train station knows the secrets of the future itself." },
          { speaker: 'Old Pete', text: "But you gotta earn his respect first. Help the townsfolk, collect their tokens of knowledge." },
          { speaker: 'Old Pete', text: "There's six folks who need help. Get all six tokens and the Professor will see ya." },
        ],
        onComplete: function(state) { state.metPete = true; },
      },
      {
        condition: function(state) { return state.metPete; },
        lines: [
          { speaker: 'Old Pete', text: "Iron Ridge is east of here, partner. Help the folks, collect them tokens." },
        ],
      },
    ],
    townsfolk1: [
      {
        condition: function() { return true; },
        lines: [
          { speaker: 'Townsfolk', text: "Welcome to Iron Ridge, stranger." },
          { speaker: 'Townsfolk', text: "Visit the Mine up north, the Saloon, Sheriff's Office..." },
          { speaker: 'Townsfolk', text: "Rosa's Ranch is to the east, and the Telegraph Office south." },
          { speaker: 'Townsfolk', text: "The canyon south of town leads to the Train Station." },
        ],
      },
    ],
    maggie: [
      {
        condition: function(state) { return !state.tokens.clustering; },
        lines: [
          { speaker: 'Miner Maggie', text: "Howdy! I got a mountain of ore here that needs sortin'." },
          { speaker: 'Miner Maggie', text: "Gold, silver, and copper all mixed together. Can't tell 'em apart!" },
          { speaker: 'Miner Maggie', text: "I need you to GROUP similar ore chunks together." },
          { speaker: 'Miner Maggie', text: "It's like... findin' natural clusters in the data." },
          { speaker: 'Miner Maggie', text: "Let me show ya what I mean..." },
        ],
        onComplete: function(state) { return 'minigame_clustering'; },
      },
      {
        condition: function(state) { return state.tokens.clustering; },
        lines: [
          { speaker: 'Miner Maggie', text: "That K-Means clusterin' sure made my life easier! Thanks, partner." },
        ],
      },
    ],
    dan: [
      {
        condition: function(state) { return !state.tokens.decisionTree; },
        lines: [
          { speaker: 'Dealer Dan', text: "Well well, a new face at the table." },
          { speaker: 'Dealer Dan', text: "I got a game for ya. I'll show you some cards." },
          { speaker: 'Dealer Dan', text: "Your job is to figure out the RULES that predict each card's value." },
          { speaker: 'Dealer Dan', text: "Build yourself a decision tree, and you'll win every hand." },
          { speaker: 'Dealer Dan', text: "Let's play..." },
        ],
        onComplete: function(state) { return 'minigame_decision_tree'; },
      },
      {
        condition: function(state) { return state.tokens.decisionTree; },
        lines: [
          { speaker: 'Dealer Dan', text: "You've got a sharp mind for decision trees, friend." },
        ],
      },
    ],
    sheriff: [
      {
        condition: function(state) { return !state.tokens.classification; },
        lines: [
          { speaker: 'Sheriff Steel', text: "I need your help, stranger. Got a stack of wanted posters here." },
          { speaker: 'Sheriff Steel', text: "Each outlaw has certain FEATURES - hat type, weapon, scars." },
          { speaker: 'Sheriff Steel', text: "I need you to CLASSIFY them: is each one a bandit or a con artist?" },
          { speaker: 'Sheriff Steel', text: "Look at the features and draw the line between 'em." },
          { speaker: 'Sheriff Steel', text: "Ready? Let's sort these varmints..." },
        ],
        onComplete: function(state) { return 'minigame_classification'; },
      },
      {
        condition: function(state) { return state.tokens.classification; },
        lines: [
          { speaker: 'Sheriff Steel', text: "Thanks to your classification skills, my office is organized proper!" },
        ],
      },
    ],
    rosa: [
      {
        condition: function(state) { return !state.tokens.reinforcement; },
        lines: [
          { speaker: 'Rancher Rosa', text: "Hey there! Got a wild mustang that won't listen to nobody." },
          { speaker: 'Rancher Rosa', text: "I need you to TRAIN it. Give it rewards when it does right." },
          { speaker: 'Rancher Rosa', text: "Punish bad behavior. Over time, the horse LEARNS." },
          { speaker: 'Rancher Rosa', text: "That's the secret - it's all about reinforcement." },
          { speaker: 'Rancher Rosa', text: "Let's see if you can train this mustang..." },
        ],
        onComplete: function(state) { return 'minigame_reinforcement'; },
      },
      {
        condition: function(state) { return state.tokens.reinforcement; },
        lines: [
          { speaker: 'Rancher Rosa', text: "That horse rides like a dream now! Reinforcement learning at its finest." },
        ],
      },
    ],
    otto: [
      {
        condition: function(state) { return !state.tokens.neuralNet; },
        lines: [
          { speaker: 'Operator Otto', text: "The telegraph system is all messed up!" },
          { speaker: 'Operator Otto', text: "I got inputs comin' in on one side, need the right outputs on the other." },
          { speaker: 'Operator Otto', text: "Between 'em, there are NODES connected by WIRES with different strengths." },
          { speaker: 'Operator Otto', text: "Adjust the connection weights to get the right signals through." },
          { speaker: 'Operator Otto', text: "It's like a network of tiny decision-makers. Let me show ya..." },
        ],
        onComplete: function(state) { return 'minigame_neural_net'; },
      },
      {
        condition: function(state) { return state.tokens.neuralNet; },
        lines: [
          { speaker: 'Operator Otto', text: "The neural network is humming along perfectly. You're a natural!" },
        ],
      },
    ],
    professor: [
      {
        condition: function(state) {
          var count = 0;
          for (var k in state.tokens) { if (state.tokens[k]) count++; }
          return count < 6;
        },
        lines: [
          { speaker: 'The Professor', text: "Ah, a visitor. I am Professor Turing." },
          { speaker: 'The Professor', text: "I can teach you the secrets of Machine Learning..." },
          { speaker: 'The Professor', text: "But first, you must prove your worth." },
          { speaker: 'The Professor', text: "Help the townsfolk of Iron Ridge. Each one holds a piece of the puzzle." },
          { speaker: 'The Professor', text: "Return when you have all six Tokens of Knowledge." },
        ],
      },
      {
        condition: function(state) {
          var count = 0;
          for (var k in state.tokens) { if (state.tokens[k]) count++; }
          return count >= 6 && !state.gameComplete;
        },
        lines: [
          { speaker: 'The Professor', text: "You've done it! All six Tokens of Knowledge!" },
          { speaker: 'The Professor', text: "Let me tie it all together for you..." },
          { speaker: 'The Professor', text: "CLUSTERING (the Mine) - grouping similar data without labels." },
          { speaker: 'The Professor', text: "DECISION TREES (the Saloon) - making predictions through yes/no questions." },
          { speaker: 'The Professor', text: "CLASSIFICATION (the Sheriff) - sorting data into categories using features." },
          { speaker: 'The Professor', text: "REINFORCEMENT LEARNING (the Ranch) - learning through trial, error, and rewards." },
          { speaker: 'The Professor', text: "NEURAL NETWORKS (the Telegraph) - layers of nodes that transform inputs to outputs." },
          { speaker: 'The Professor', text: "GRADIENT DESCENT (the Canyon) - finding the best solution by following the slope." },
          { speaker: 'The Professor', text: "These are the foundations of Machine Learning, partner." },
          { speaker: 'The Professor', text: "You don't need fancy textbooks. You lived it." },
          { speaker: 'The Professor', text: "Now go forth and build the future!" },
        ],
        onComplete: function(state) { state.gameComplete = true; },
      },
      {
        condition: function(state) { return state.gameComplete; },
        lines: [
          { speaker: 'The Professor', text: "You've mastered the fundamentals of Machine Learning, cowboy." },
          { speaker: 'The Professor', text: "The world of data is yours to explore!" },
        ],
      },
    ],
  };

  // Area map data
  var areas = {
    dusty_trail: dusty_trail,
    town: town,
    mine: mine,
    saloon: saloon,
    sheriff: sheriff,
    ranch: ranch,
    telegraph: telegraph,
    canyon: canyon,
    train_station: train_station,
  };

  // Area display names
  var areaNames = {
    dusty_trail: 'Dusty Trail',
    town: 'Iron Ridge',
    mine: 'Silver Mine',
    saloon: "Red Eye Saloon",
    sheriff: "Sheriff's Office",
    ranch: "Rosa's Ranch",
    telegraph: 'Telegraph Office',
    canyon: 'Canyon Pass',
    train_station: 'Train Station',
  };

  return {
    GROUND: GROUND,
    OBJ: OBJ,
    areas: areas,
    areaNames: areaNames,
    npcs: npcs,
    transitions: transitions,
    dialogues: dialogues,
    parseMap: parseMap,
  };
})();
