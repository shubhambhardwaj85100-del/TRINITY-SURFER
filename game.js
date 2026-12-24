
/* =========================================
   TRINITY SURFER
   3D CYBERPUNK ENDLESS RUNNER
   Developer: Shubham Bhardwaj
   Three.js r128
========================================= */

(() => {
"use strict";

const $ = id => document.getElementById(id);

const canvas = $("game-canvas");
if (!canvas || !window.THREE) {
  console.error("Three.js or game canvas missing");
  return;
}

// GAME CONFIG
const CONFIG = {
  lanes: [-2.5, 0, 2.5],
  speed: 18,
  maxSpeed: 38,
  spawnDistance: -75
};

// GAME STATE
const game = {
  running: false,
  paused: false,
  over: false,
  lane: 1,
  score: 0,
  coins: 0,
  distance: 0,
  speed: CONFIG.speed,
  best: Number(localStorage.getItem("ts_best") || 0),
  wallet: Number(localStorage.getItem("ts_coins") || 0),
  jumping: false,
  sliding: false,
  jumpTime: 0,
  slideTime: 0,
  spawnTime: 0,
  objects: []
};

// THREE.JS SETUP
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x08021c);
scene.fog = new THREE.FogExp2(0x08021c, 0.012);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 300
);

camera.position.set(0, 6, 10);
camera.lookAt(0, 1, -5);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);

// LIGHTS
scene.add(new THREE.HemisphereLight(0x88ccff, 0x180020, 1.8));

const light = new THREE.DirectionalLight(0xffffff, 2);
light.position.set(5, 12, 8);
scene.add(light);

const cyanLight = new THREE.PointLight(0x00eaff, 8, 45);
cyanLight.position.set(-5, 5, -10);
scene.add(cyanLight);

const pinkLight = new THREE.PointLight(0xff00aa, 8, 45);
pinkLight.position.set(5, 5, -18);
scene.add(pinkLight);

// MATERIALS
const material = (color, emissive = 0x000000) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 1,
    metalness: 0.6,
    roughness: 0.4
  });

const roadMat = material(0x100b25);
const cyanMat = material(0x00eaff, 0x0088aa);
const pinkMat = material(0xff00aa, 0xaa0066);
const goldMat = material(0xffdd22, 0xaa7700);

// ROAD
const road = new THREE.Mesh(
  new THREE.BoxGeometry(9, 0.3, 250),
  roadMat
);

road.position.set(0, -0.2, -90);
scene.add(road);

// ROAD EDGES
[-4.45, 4.45].forEach(x => {
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.06, 250),
    cyanMat
  );
  edge.position.set(x, 0, -90);
  scene.add(edge);
});

// LANE MARKINGS
const laneMarkers = [];

[-1.5, 1.5].forEach(x => {
  for (let i = 0; i < 25; i++) {
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.04, 3),
      pinkMat
    );

    marker.position.set(x, 0.02, -i * 10);
    scene.add(marker);
    laneMarkers.push(marker);
  }
});

// CYBER CITY
const buildings = [];

for (let i = 0; i < 38; i++) {
  [-1, 1].forEach(side => {
    const height = 7 + Math.random() * 18;
    const width = 2 + Math.random() * 3;

    const building = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 5),
      material(
        Math.random() > 0.5 ? 0x171034 : 0x071b35,
        Math.random() > 0.5 ? 0x190b44 : 0x002233
      )
    );

    building.position.set(
      side * (8 + Math.random() * 7),
      height / 2,
      -i * 12
    );

    scene.add(building);
    buildings.push(building);
  });
}

// PLAYER
const player = new THREE.Group();

const torso = new THREE.Mesh(
  new THREE.BoxGeometry(0.75, 1.05, 0.42),
  material(0x173a83, 0x0033aa)
);
torso.position.y = 1.25;
player.add(torso);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.29, 16, 12),
  material(0xffbd91)
);
head.position.y = 2.05;
player.add(head);

const backpack = new THREE.Mesh(
  new THREE.BoxGeometry(0.52, 0.62, 0.22),
  pinkMat
);
backpack.position.set(0, 1.3, 0.3);
player.add(backpack);

const legs = [];

[-0.2, 0.2].forEach(x => {
  const leg = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.62, 0.24),
    material(0x111122)
  );
  leg.position.set(x, 0.42, 0);
  player.add(leg);
  legs.push(leg);
});

player.position.set(0, 0, 3);
scene.add(player);

// CREATE OBJECT
function createObject(type, lane, z) {
  let mesh;

  if (type === "coin") {
    mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.11, 8, 18),
      goldMat
    );
    mesh.position.y = 1.15;
  }

  else if (type === "power") {
    mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5),
      cyanMat
    );
    mesh.position.y = 1.2;
  }

  else {
    mesh = new THREE.Group();

    const block = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 1.65, 1.1),
      material(0x9d123d, 0xff0033)
    );

    block.position.y = 0.83;
    mesh.add(block);
  }

  mesh.position.x = CONFIG.lanes[lane];
  mesh.position.z = z;
  scene.add(mesh);

  game.objects.push({
    type,
    mesh,
    collected: false
  });
}

// SPAWNING
function spawnWave() {
  const lane = Math.floor(Math.random() * 3);
  const chance = Math.random();

  if (chance < 0.45) {
    createObject("obstacle", lane, CONFIG.spawnDistance);
  }

  else if (chance < 0.88) {
    for (let i = 0; i < 5; i++) {
      createObject("coin", lane, CONFIG.spawnDistance - i * 2.2);
    }
  }

  else {
    createObject("power", lane, CONFIG.spawnDistance);
  }
}

// HUD
function updateHUD() {
  if ($("hud-score"))
    $("hud-score").textContent = game.score;

  if ($("hud-dist"))
    $("hud-dist").textContent = Math.floor(game.distance) + "m";

  if ($("hud-coins"))
    $("hud-coins").textContent = game.coins;

  if ($("hud-best"))
    $("hud-best").textContent = game.best;

  if ($("start-best"))
    $("start-best").textContent = game.best;

  if ($("start-wallet"))
    $("start-wallet").textContent = game.wallet + game.coins;
}

// NOTIFICATION
function notify(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 2000);
}

// CLEAN OBJECTS
function clearObjects() {
  game.objects.forEach(o => scene.remove(o.mesh));
  game.objects = [];
}

// START GAME
function startGame() {
  $("game-over-panel")?.remove();
  clearObjects();

  Object.assign(game, {
    running: true,
    paused: false,
    over: false,
    lane: 1,
    score: 0,
    coins: 0,
    distance: 0,
    speed: CONFIG.speed,
    jumping: false,
    sliding: false,
    jumpTime: 0,
    slideTime: 0,
    spawnTime: 0
  });

  player.position.set(0, 0, 3);

  $("start-screen")?.classList.add("hidden");

  $("hud")?.classList.remove("hidden");
  $("hud")?.classList.add("flex");

  updateHUD();
}

// MOVEMENT
function moveLane(direction) {
  if (!game.running || game.paused) return;

  game.lane = Math.max(0, Math.min(2, game.lane + direction));
}

function jump() {
  if (!game.running || game.paused || game.jumping || game.sliding) return;

  game.jumping = true;
  game.jumpTime = 0.85;
}

function slide() {
  if (!game.running || game.paused || game.sliding || game.jumping) return;

  game.sliding = true;
  game.slideTime = 0.65;
}

// GAME OVER
function endGame() {
  if (game.over) return;

  game.running = false;
  game.over = true;

  game.wallet += game.coins;

  localStorage.setItem("ts_coins", game.wallet);

  if (game.score > game.best) {
    game.best = game.score;
    localStorage.setItem("ts_best", game.best);
  }

  updateHUD();

  const panel = document.createElement("div");
  panel.id = "game-over-panel";

  panel.className =
    "fixed inset-0 z-[100] flex items-center justify-center p-5 bg-black/85";

  panel.innerHTML = `
    <div class="cyber-panel rounded-2xl p-7 text-center w-full max-w-sm">
      <h2 class="font-cyber text-3xl neon-text-magenta mb-5">
        GAME OVER
      </h2>

      <p class="text-cyan-300">YOUR SCORE</p>

      <h1 class="font-cyber text-4xl text-white mb-4">
        ${game.score}
      </h1>

      <p class="text-yellow-300 mb-6">
        Coins: ${game.coins}
      </p>

      <button id="restart-game"
        class="cyber-btn rounded-xl px-9 py-3 font-cyber">
        PLAY AGAIN
      </button>

      <button id="return-menu"
        class="block mx-auto mt-4 text-cyan-300">
        MAIN MENU
      </button>
    </div>
  `;

  document.body.appendChild(panel);

  $("restart-game").onclick = startGame;

  $("return-menu").onclick = () => {
    panel.remove();
    $("hud")?.classList.add("hidden");
    $("start-screen")?.classList.remove("hidden");
  };
}

// CONTROLS
$("btn-play")?.addEventListener("click", startGame);

$("btn-pause")?.addEventListener("click", () => {
  if (!game.running) return;
  game.paused = !game.paused;
  notify(game.paused ? "PAUSED" : "RESUMED");
});

$("t-left")?.addEventListener("click", () => moveLane(-1));
$("t-right")?.addEventListener("click", () => moveLane(1));
$("t-up")?.addEventListener("click", jump);
$("t-down")?.addEventListener("click", slide);

// KEYBOARD
window.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a")
    moveLane(-1);

  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d")
    moveLane(1);

  if (e.key === "ArrowUp" || e.key === " ")
    jump();

  if (e.key === "ArrowDown" || e.key.toLowerCase() === "s")
    slide();

  if (e.key.toLowerCase() === "p" || e.key === "Escape") {
    if (game.running) {
      game.paused = !game.paused;
      notify(game.paused ? "PAUSED" : "RESUMED");
    }
  }
});

// MOBILE SWIPE
let startX = 0;
let startY = 0;

canvas.addEventListener("touchstart", e => {
  startX = e.changedTouches[0].clientX;
  startY = e.changedTouches[0].clientY;
}, { passive: true });

canvas.addEventListener("touchend", e => {
  const dx = e.changedTouches[0].clientX - startX;
  const dy = e.changedTouches[0].clientY - startY;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;

  if (Math.abs(dx) > Math.abs(dy)) {
    moveLane(dx > 0 ? 1 : -1);
  } else if (dy < 0) {
    jump();
  } else {
    slide();
  }
}, { passive: true });

// MAIN GAME LOOP
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  if (game.running && !game.paused) {
    game.distance += game.speed * dt;
    game.speed = Math.min(
      CONFIG.maxSpeed,
      CONFIG.speed + game.distance * 0.012
    );

    game.score = Math.floor(game.distance * 2) + game.coins * 10;

    // Spawn
    game.spawnTime += dt;

    if (game.spawnTime > Math.max(0.65, 1.35 - game.distance / 500)) {
      spawnWave();
      game.spawnTime = 0;
    }

    // Player movement
    player.position.x +=
      (CONFIG.lanes[game.lane] - player.position.x) *
      Math.min(1, dt * 12);

    if (game.jumping) {
      game.jumpTime -= dt;
      player.position.y =
        Math.sin((1 - game.jumpTime / 0.85) * Math.PI) * 2.2;

      if (game.jumpTime <= 0) {
        game.jumping = false;
        player.position.y = 0;
      }
    }

    if (game.sliding) {
      game.slideTime -= dt;
      player.scale.y = 0.55;

      if (game.slideTime <= 0) {
        game.sliding = false;
        player.scale.y = 1;
      }
    }

    // Running animation
    legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(time * 12 + i * Math.PI) * 0.55;
    });

    // Road movement
    laneMarkers.forEach(marker => {
      marker.position.z += game.speed * dt;

      if (marker.position.z > 8)
        marker.position.z -= 250;
    });

    // City movement
    buildings.forEach(building => {
      building.position.z += game.speed * dt * 0.7;

      if (building.position.z > 15)
        building.position.z -= 456;
    });

    // Object movement and collision
    for (const item of game.objects) {
      item.mesh.position.z += game.speed * dt;

      if (item.type !== "obstacle") {
        item.mesh.rotation.y += dt * 3;
      }

      const dx = Math.abs(player.position.x - item.mesh.position.x);
      const dz = Math.abs(player.position.z - item.mesh.position.z);

      if (!item.collected && dx < 0.85 && dz < 0.9) {
        if (item.type === "coin") {
          item.collected = true;
          game.coins++;
        }

        else if (item.type === "power") {
          item.collected = true;
          game.score += 100;
          notify("POWER BONUS +100");
        }

        else if (!game.jumping && !game.sliding) {
          endGame();
          break;
        }
      }
    }

    game.objects = game.objects.filter(item => {
      if (item.collected || item.mesh.position.z > 12) {
        scene.remove(item.mesh);
        return false;
      }
      return true;
    });

    updateHUD();
  }

  camera.position.x +=
    (player.position.x * 0.12 - camera.position.x) * dt * 2;

  camera.lookAt(player.position.x * 0.12, 1, -5);

  renderer.render(scene, camera);
}

// RESIZE
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// INITIALIZE
updateHUD();
animate();

console.log("TRINITY SURFER loaded successfully!");

})();
