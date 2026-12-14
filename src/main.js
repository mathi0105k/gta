import * as THREE from 'three';

// ---------------------------------------------------------------- renderer
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
app.appendChild(renderer.domElement);

const SKY = 0x9dc2e4;
const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 110, 360);

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.1,
  1400
);

// ---------------------------------------------------------------- lights
scene.add(new THREE.HemisphereLight(0xd6e9ff, 0x4a4238, 1.1));

const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -75;
sun.shadow.camera.right = 75;
sun.shadow.camera.top = 75;
sun.shadow.camera.bottom = -75;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0008;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- city layout
const ROAD = 16;
const BLOCK = 40;
const GRID = 4;
const CELL = BLOCK + ROAD;
const SPAN = GRID * CELL + ROAD;
const HALF = SPAN / 2;

const colliders = []; // { minX, maxX, minZ, maxZ }

const roadCenter = (i) => -HALF + ROAD / 2 + i * CELL;
const blockStart = (i) => -HALF + ROAD + i * CELL;

// ---------------------------------------------------------------- helpers
function roadTexture(vertical) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2c2e34';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#c8b45a';
  if (vertical) ctx.fillRect(30, 0, 4, 26);
  else ctx.fillRect(0, 30, 26, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function addCollider(x, z, w, d) {
  colliders.push({
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  });
}

// ---------------------------------------------------------------- ground
const grass = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 900),
  new THREE.MeshStandardMaterial({ color: 0x4c6b45 })
);
grass.rotation.x = -Math.PI / 2;
grass.receiveShadow = true;
scene.add(grass);

const asphalt = new THREE.Mesh(
  new THREE.PlaneGeometry(SPAN, SPAN),
  new THREE.MeshStandardMaterial({ color: 0x2c2e34, roughness: 0.95 })
);
asphalt.rotation.x = -Math.PI / 2;
asphalt.position.y = 0.01;
asphalt.receiveShadow = true;
scene.add(asphalt);

// roads with lane markings
const roadMatH = new THREE.MeshStandardMaterial({
  map: roadTexture(false),
  roughness: 0.9,
});
const roadMatV = new THREE.MeshStandardMaterial({
  map: roadTexture(true),
  roughness: 0.9,
});
roadMatH.map.repeat.set(SPAN / 8, 1);
roadMatV.map.repeat.set(1, SPAN / 8);

for (let i = 0; i <= GRID; i++) {
  const h = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, ROAD), roadMatH);
  h.rotation.x = -Math.PI / 2;
  h.position.set(0, 0.02, roadCenter(i));
  h.receiveShadow = true;
  scene.add(h);

  const v = new THREE.Mesh(new THREE.PlaneGeometry(ROAD, SPAN), roadMatV);
  v.rotation.x = -Math.PI / 2;
  v.position.set(roadCenter(i), 0.02, 0);
  v.receiveShadow = true;
  scene.add(v);
}

// ---------------------------------------------------------------- blocks
const buildingColors = [0xb9b2a4, 0x9fa7ae, 0xa8917a, 0x8f9b93, 0xc2b8a0, 0x878f9c];
const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9a9a94, roughness: 0.95 });
const curbMat = new THREE.MeshStandardMaterial({ color: 0x7a7a74, roughness: 1 });

const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f33 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7f43, roughness: 0.85 });

function addPalm(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 5.2, 8), treeTrunkMat);
  trunk.position.y = 2.6;
  trunk.castShadow = true;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const holder = new THREE.Group();
    holder.position.y = 5.2;
    holder.rotation.y = (i / 6) * Math.PI * 2;

    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.2, 5), leafMat);
    leaf.rotation.z = -1.15;
    leaf.position.set(0, 0.55, 1.45);
    leaf.castShadow = true;
    holder.add(leaf);
    g.add(holder);
  }

  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  scene.add(g);
}

function addBuilding(x, z, w, d) {
  const h = 8 + Math.random() * 30;
  const color = buildingColors[(Math.random() * buildingColors.length) | 0];
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });

  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  b.position.set(x, h / 2 + 0.3, z);
  b.castShadow = true;
  b.receiveShadow = true;
  scene.add(b);

  // roof box
  if (Math.random() < 0.6) {
    const rw = w * 0.35;
    const rd = d * 0.35;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(rw, 1.6, rd),
      new THREE.MeshStandardMaterial({ color: 0x6c6a66 })
    );
    roof.position.set(x + (Math.random() - 0.5) * (w - rw - 1), h + 1.1, z + (Math.random() - 0.5) * (d - rd - 1));
    roof.castShadow = true;
    scene.add(roof);
  }

  addCollider(x, z, w, d);
}

for (let bi = 0; bi < GRID; bi++) {
  for (let bj = 0; bj < GRID; bj++) {
    const bx = blockStart(bi);
    const bz = blockStart(bj);
    const cx = bx + BLOCK / 2;
    const cz = bz + BLOCK / 2;

    // sidewalk slab
    const walk = new THREE.Mesh(new THREE.BoxGeometry(BLOCK, 0.3, BLOCK), sidewalkMat);
    walk.position.set(cx, 0.15, cz);
    walk.receiveShadow = true;
    scene.add(walk);

    // curb outline
    const curb = new THREE.Mesh(new THREE.BoxGeometry(BLOCK + 0.6, 0.34, BLOCK + 0.6), curbMat);
    curb.position.set(cx, 0.12, cz);
    curb.receiveShadow = true;
    scene.add(curb);

    const park = Math.random() < 0.18;
    if (park) {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(BLOCK - 8, 0.1, BLOCK - 8), new THREE.MeshStandardMaterial({ color: 0x4f7a48 }));
      lawn.position.set(cx, 0.32, cz);
      lawn.receiveShadow = true;
      scene.add(lawn);
      for (let t = 0; t < 4; t++) {
        addPalm(cx + (Math.random() - 0.5) * (BLOCK - 18), cz + (Math.random() - 0.5) * (BLOCK - 18), 0.9 + Math.random() * 0.25);
      }
      continue;
    }

    // 2x2 lots
    for (let li = 0; li < 2; li++) {
      for (let lj = 0; lj < 2; lj++) {
        if (Math.random() < 0.14) continue;
        const lotX = bx + 10 + li * 20;
        const lotZ = bz + 10 + lj * 20;
        const w = 12 + Math.random() * 4;
        const d = 12 + Math.random() * 4;
        addBuilding(
          lotX + (Math.random() - 0.5) * (20 - w - 1),
          lotZ + (Math.random() - 0.5) * (20 - d - 1),
          w,
          d
        );
      }
    }

    // palms on the corners
    for (let t = 0; t < 3; t++) {
      addPalm(
        bx + 2 + Math.random() * (BLOCK - 4),
        bz + 2 + Math.random() * (BLOCK - 4),
        0.8 + Math.random() * 0.3
      );
    }
  }
}

// ---------------------------------------------------------------- car model
function makeCar(color = 0xc0392b) {
  const group = new THREE.Group();
  const wheels = [];

  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.4, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x8fb6c9, roughness: 0.15, metalness: 0.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.62, 4.1), bodyMat);
  body.position.y = 0.72;
  body.castShadow = true;
  group.add(body);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 1.3), bodyMat);
  hood.position.set(0, 1.02, 1.35);
  hood.castShadow = true;
  group.add(hood);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 1.95), glassMat);
  cabin.position.set(0, 1.28, -0.28);
  cabin.castShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 1.6), bodyMat);
  roof.position.set(0, 1.62, -0.3);
  group.add(roof);

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 0.24), darkMat);
  bumperF.position.set(0, 0.55, 2.06);
  group.add(bumperF);

  const bumperB = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 0.24), darkMat);
  bumperB.position.set(0, 0.55, -2.06);
  group.add(bumperB);

  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff4cf, emissive: 0xfff0b8, emissiveIntensity: 1.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xd81b1b, emissive: 0xd81b1b, emissiveIntensity: 0.9 });

  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.1), lightMat);
    hl.position.set(sx * 0.62, 0.82, 2.06);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.1), tailMat);
    tl.position.set(sx * 0.62, 0.86, -2.06);
    group.add(tl);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 0.8, roughness: 0.3 });

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 0.95, 0.42, sz * 1.32);
      wheel.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  group.userData.wheels = wheels;
  return group;
}

// ---------------------------------------------------------------- player
function makePlayer() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x8d5b3e });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x2f7f5b });
  const pants = new THREE.MeshStandardMaterial({ color: 0x33415c });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x1c1f24 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 10), shirt);
  torso.position.y = 1.28;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), skin);
  head.position.y = 1.96;
  head.castShadow = true;
  g.add(head);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f2a44 }));
  cap.position.y = 2.0;
  g.add(cap);

  function limb(material, len, radius) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 4, 8), material);
    mesh.position.y = -len / 2 - radius * 0.2;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  }

  const leftLeg = limb(pants, 0.62, 0.13);
  leftLeg.position.set(-0.15, 0.92, 0);
  const rightLeg = limb(pants, 0.62, 0.13);
  rightLeg.position.set(0.15, 0.92, 0);
  g.add(leftLeg, rightLeg);

  const leftArm = limb(shirt, 0.52, 0.1);
  leftArm.position.set(-0.36, 1.62, 0);
  const rightArm = limb(shirt, 0.52, 0.1);
  rightArm.position.set(0.36, 1.62, 0);
  leftArm.rotation.z = 0.12;
  rightArm.rotation.z = -0.12;
  g.add(leftArm, rightArm);

  for (const leg of [leftLeg, rightLeg]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.4), shoe);
    foot.position.set(0, -0.86, 0.08);
    leg.add(foot);
  }

  g.userData = { leftLeg, rightLeg, leftArm, rightArm };
  return g;
}

const player = {
  mesh: makePlayer(),
  pos: new THREE.Vector3(0, 0, -6),
  vel: new THREE.Vector3(),
  radius: 0.45,
  onGround: true,
  inCar: false,
  walkPhase: 0,
  health: 100,
  spawn: new THREE.Vector3(0, 0, -6),
};
scene.add(player.mesh);

// ---------------------------------------------------------------- car state
const car = {
  mesh: makeCar(0xc0392b),
  pos: new THREE.Vector3(5, 0, 5),
  heading: Math.PI / 2,
  speed: 0,
  radius: 1.5,
};
scene.add(car.mesh);
car.mesh.position.copy(car.pos);
car.mesh.rotation.y = car.heading;

// ---------------------------------------------------------------- traffic
const trafficColors = [0x2d6ba8, 0xd9a11b, 0xdedede, 0x4c8f5a, 0x8a3fa0, 0x2b2f36, 0xe07b39];
const traffic = [];

function addTraffic() {
  const outerRoads = [0, 1, 3, 4];
  for (let i = 0; i < 12; i++) {
    const horizontal = Math.random() < 0.5;
    const line = outerRoads[(Math.random() * outerRoads.length) | 0];
    const dir = Math.random() < 0.5 ? 1 : -1;
    const lane = dir * (ROAD / 4);
    const mesh = makeCar(trafficColors[(Math.random() * trafficColors.length) | 0]);
    let x, z, heading;
    if (horizontal) {
      x = (Math.random() * 2 - 1) * HALF;
      z = roadCenter(line) + lane;
      heading = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      x = roadCenter(line) + lane;
      z = (Math.random() * 2 - 1) * HALF;
      heading = dir > 0 ? 0 : Math.PI;
    }
    mesh.position.set(x, 0, z);
    mesh.rotation.y = heading;
    scene.add(mesh);
    traffic.push({
      mesh,
      dir,
      speed: 8 + Math.random() * 7,
      horizontal,
      fixed: horizontal ? z : x,
      heading,
    });
  }
}
addTraffic();

// ---------------------------------------------------------------- input
const keys = Object.create(null);
let locked = false;

const startEl = document.getElementById('start');
const toastEl = document.getElementById('toast');
const healthFill = document.getElementById('healthFill');
const speedValue = document.getElementById('speedValue');

startEl.addEventListener('click', () => {
  renderer.domElement.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  startEl.classList.toggle('hidden', locked);
  if (!locked) for (const k in keys) keys[k] = false;
});

window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyF') toggleCar();
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

const cam = { yaw: Math.PI, pitch: 0.32, dist: 7.5 };

document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  cam.yaw -= e.movementX * 0.0026;
  cam.pitch = Math.max(0.02, Math.min(1.15, cam.pitch - e.movementY * 0.0022));
});

let toastTimer = 0;
function toast(text, seconds = 2.2) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  toastTimer = seconds;
}

// ---------------------------------------------------------------- collision
function resolveCircle(pos, radius) {
  for (const c of colliders) {
    const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    let dx = pos.x - cx;
    let dz = pos.z - cz;
    let d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;

    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      pos.x = cx + (dx / d) * radius;
      pos.z = cz + (dz / d) * radius;
    } else {
      // deep inside: push along the nearest face
      const left = pos.x - c.minX;
      const right = c.maxX - pos.x;
      const back = pos.z - c.minZ;
      const front = c.maxZ - pos.z;
      const m = Math.min(left, right, back, front);
      if (m === left) pos.x = c.minX - radius;
      else if (m === right) pos.x = c.maxX + radius;
      else if (m === back) pos.z = c.minZ - radius;
      else pos.z = c.maxZ + radius;
    }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- enter / exit
function toggleCar() {
  const dist = player.pos.distanceTo(car.pos);
  if (!player.inCar) {
    if (dist < 3.4) {
      player.inCar = true;
      player.mesh.visible = false;
      car.speed = 0;
      toast('You took the car');
    } else {
      toast('Get closer to the car');
    }
  } else {
    // exit on the left side of the car
    const side = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
    player.pos.copy(car.pos).addScaledVector(side, 2.4);
    player.pos.y = 0;
    resolveCircle(player.pos, player.radius);
    player.inCar = false;
    player.mesh.visible = true;
    player.vel.set(0, 0, 0);
    car.speed = 0;
    toast('');
  }
}

function resolveCarCollision() {
  const f = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
  let hit = false;
  for (const off of [1.3, -1.3]) {
    const p = car.pos.clone().addScaledVector(f, off);
    const bx = p.x;
    const bz = p.z;
    if (resolveCircle(p, 1.0)) {
      car.pos.x += p.x - bx;
      car.pos.z += p.z - bz;
      hit = true;
    }
  }
  return hit;
}

// ---------------------------------------------------------------- update
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();
const moveDir = new THREE.Vector3();
const tmp = new THREE.Vector3();

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function updatePlayer(dt) {
  const forward = tmp.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)).normalize();
  const right = new THREE.Vector3(-forward.z, 0, forward.x);

  moveDir.set(0, 0, 0);
  if (keys.KeyW) moveDir.add(forward);
  if (keys.KeyS) moveDir.sub(forward);
  if (keys.KeyD) moveDir.add(right);
  if (keys.KeyA) moveDir.sub(right);

  const running = keys.ShiftLeft || keys.ShiftRight;
  const speed = running ? 11 : 5.5;

  if (moveDir.lengthSq() > 0) {
    moveDir.normalize();
    player.pos.addScaledVector(moveDir, speed * dt);

    const targetYaw = Math.atan2(moveDir.x, moveDir.z);
    player.mesh.rotation.y = lerpAngle(player.mesh.rotation.y, targetYaw, 1 - Math.exp(-dt * 14));

    player.walkPhase += dt * speed * 1.35;
  } else {
    player.walkPhase += dt * 2;
  }

  resolveCircle(player.pos, player.radius);

  // gravity and jump
  if (keys.Space && player.onGround) {
    player.vel.y = 7.2;
    player.onGround = false;
  }
  player.vel.y -= 22 * dt;
  player.pos.y += player.vel.y * dt;
  if (player.pos.y <= 0) {
    player.pos.y = 0;
    player.vel.y = 0;
    player.onGround = true;
  }

  const amp = moveDir.lengthSq() > 0 ? (running ? 0.9 : 0.55) : 0.1;
  const swing = Math.sin(player.walkPhase) * amp;
  const u = player.mesh.userData;
  u.leftLeg.rotation.x = swing;
  u.rightLeg.rotation.x = -swing;
  u.leftArm.rotation.x = -swing * 0.8;
  u.rightArm.rotation.x = swing * 0.8;

  player.mesh.position.copy(player.pos);
}

function updateCar(dt) {
  const throttle = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  const steer = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);

  const maxSpeed = 30;
  const maxReverse = 9;

  if (throttle > 0) car.speed += 16 * dt;
  else if (throttle < 0) car.speed -= 16 * dt;
  else car.speed *= 1 - dt * 0.9;

  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -maxReverse) car.speed = -maxReverse;
  if (keys.Space) car.speed *= 1 - dt * 2.2;

  const grip = Math.min(1, Math.abs(car.speed) / 6);
  car.heading += steer * dt * 1.9 * grip * Math.sign(car.speed || 1);

  const forward = tmp.set(Math.sin(car.heading), 0, Math.cos(car.heading));
  car.pos.addScaledVector(forward, car.speed * dt);

  const before = car.speed;
  if (resolveCarCollision()) {
    car.speed *= 0.25;
    if (Math.abs(before) > 15) {
      player.health -= (Math.abs(before) - 15) * 1.6;
      toast('Crash!');
    }
  }

  car.mesh.position.copy(car.pos);
  car.mesh.rotation.y = car.heading;

  const wheelSpin = car.speed * dt * 2.4;
  for (const w of car.mesh.userData.wheels) w.rotation.x += wheelSpin;

  // camera follows behind the car
  cam.yaw = lerpAngle(cam.yaw, car.heading + Math.PI, 1 - Math.exp(-dt * 2.6));

  // keep the driver inside
  player.pos.copy(car.pos);

  if (player.health <= 0) respawn();
}

function respawn() {
  player.health = 100;
  player.inCar = false;
  player.mesh.visible = true;
  player.pos.copy(player.spawn);
  player.vel.set(0, 0, 0);
  car.speed = 0;
  toast('Wasted. Back on the street.', 3);
}

function updateTraffic(dt) {
  const limit = HALF + 14;
  for (const t of traffic) {
    if (t.horizontal) {
      t.mesh.position.x += t.dir * t.speed * dt;
      if (t.mesh.position.x > limit) t.mesh.position.x = -limit;
      if (t.mesh.position.x < -limit) t.mesh.position.x = limit;
    } else {
      t.mesh.position.z += t.dir * t.speed * dt;
      if (t.mesh.position.z > limit) t.mesh.position.z = -limit;
      if (t.mesh.position.z < -limit) t.mesh.position.z = limit;
    }
    const spin = t.dir * t.speed * dt * 2.4;
    for (const w of t.mesh.userData.wheels) w.rotation.x += spin;
  }
}

function updateCamera(dt) {
  camTarget.copy(player.inCar ? car.pos : player.pos);
  camTarget.y += player.inCar ? 1.5 : 1.65;

  if (!player.inCar) {
    cam.dist += (7.5 - cam.dist) * (1 - Math.exp(-dt * 4));
  } else {
    cam.dist += (10.5 - cam.dist) * (1 - Math.exp(-dt * 4));
  }

  const cp = Math.cos(cam.pitch);
  camDesired.set(
    camTarget.x + Math.sin(cam.yaw) * cam.dist * cp,
    camTarget.y + Math.sin(cam.pitch) * cam.dist + 0.35,
    camTarget.z + Math.cos(cam.yaw) * cam.dist * cp
  );
  if (camDesired.y < 1.2) camDesired.y = 1.2;

  const k = 1 - Math.exp(-dt * 18);
  camera.position.lerp(camDesired, k);
  camera.lookAt(camTarget);
}

function updateHud(dt) {
  const kmh = Math.round(Math.abs(player.inCar ? car.speed : 0) * 3.6);
  speedValue.textContent = String(kmh);
  healthFill.style.width = Math.max(0, Math.min(100, player.health)) + '%';
  healthFill.style.background =
    player.health > 50
      ? 'linear-gradient(90deg,#4ea95b,#7fd77f)'
      : 'linear-gradient(90deg,#b33a2f,#e2703a)';

  if (!player.inCar) {
    const near = player.pos.distanceTo(car.pos) < 3.4;
    if (near && toastTimer <= 0) toast('Press F to enter the car', 0.4);
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.remove('show');
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (player.inCar) updateCar(dt);
  else updatePlayer(dt);
  updateTraffic(dt);
  updateCamera(dt);
  updateHud(dt);

  sun.position.set(player.pos.x + 45, 80, player.pos.z + 28);
  sun.target.position.copy(player.pos);
  sun.target.updateMatrixWorld();

  renderer.render(scene, camera);
}
animate();

// debug handle (open the console to inspect the world)
window.game = { player, car, cam };

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
