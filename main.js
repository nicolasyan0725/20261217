import * as THREE from 'three';

// ==========================================
// 1. 取得網頁上的 UI 元素
// ==========================================
const container = document.getElementById('canvas-container');
const promptText = document.getElementById('prompt-text');
const clearBanner = document.getElementById('clear-banner');
const fadeOverlay = document.getElementById('fade-overlay');
const gameFrame = document.getElementById('game-frame');

// ==========================================
// 2. 建立 Three.js 基本三要素：場景、相機、渲染器
// ==========================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // 天空藍背景
scene.fog = new THREE.Fog(0x87ceeb, 35, 80); // 遠方淡淡的霧氣

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true; // 開啟陰影
container.appendChild(renderer.domElement);

// 加入環境光與太陽光（平行光）
const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 0.9);
sunLight.position.set(18, 30, 15);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.left = -25;
sunLight.shadow.camera.right = 25;
sunLight.shadow.camera.top = 25;
sunLight.shadow.camera.bottom = -25;
scene.add(sunLight);

// ==========================================
// 3. 碰撞箱陣列與小鎮邊界
// ==========================================
const TOWN_HALF = 19.2; // 40x40 草地的可走邊界（保留一點邊距）
const colliders = [];   // 存放房子與樹幹的碰撞箱（Box2 或簡易 minX/maxX/minZ/maxZ）

function addCollider(centerX, centerZ, width, depth) {
  colliders.push({
    minX: centerX - width / 2,
    maxX: centerX + width / 2,
    minZ: centerZ - depth / 2,
    maxZ: centerZ + depth / 2,
  });
}

// 檢查主角圓形碰撞半徑是否撞到任何障礙物
function isColliding(x, z, radius = 0.45) {
  if (x < -TOWN_HALF || x > TOWN_HALF || z < -TOWN_HALF || z > TOWN_HALF) {
    return true;
  }
  for (const box of colliders) {
    if (
      x + radius > box.minX &&
      x - radius < box.maxX &&
      z + radius > box.minZ &&
      z - radius < box.maxZ
    ) {
      return true;
    }
  }
  return false;
}

// ==========================================
// 4. 建立 40×40 草地與十字道路
// ==========================================
const grassGeo = new THREE.PlaneGeometry(40, 40);
const grassMat = new THREE.MeshStandardMaterial({ color: 0x5ea34b });
const grass = new THREE.Mesh(grassGeo, grassMat);
grass.rotation.x = -Math.PI / 2;
grass.receiveShadow = true;
scene.add(grass);

// 十字道路（略高於草地避免閃爍）
const roadMat = new THREE.MeshStandardMaterial({ color: 0x555b63 });
const roadH = new THREE.Mesh(new THREE.PlaneGeometry(40, 5), roadMat);
roadH.rotation.x = -Math.PI / 2;
roadH.position.y = 0.02;
roadH.receiveShadow = true;
scene.add(roadH);

const roadV = new THREE.Mesh(new THREE.PlaneGeometry(5, 40), roadMat);
roadV.rotation.x = -Math.PI / 2;
roadV.position.y = 0.02;
roadV.receiveShadow = true;
scene.add(roadV);

// 道路中間虛線
const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
for (let i = -18; i <= 18; i += 4) {
  const dashH = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.2), lineMat);
  dashH.rotation.x = -Math.PI / 2;
  dashH.position.set(i, 0.03, 0);
  scene.add(dashH);

  const dashV = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.8), lineMat);
  dashV.rotation.x = -Math.PI / 2;
  dashV.position.set(0, 0.03, i);
  scene.add(dashV);
}

// ==========================================
// 5. 建立 4 棟房子（其中 1 棟是深紫色電玩店）
// ==========================================
function createHouse({ x, z, width, height, depth, wallColor, roofColor, doorFaceZ = 1 }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // 房子本體（方塊）
  const wallGeo = new THREE.BoxGeometry(width, height, depth);
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor });
  const walls = new THREE.Mesh(wallGeo, wallMat);
  walls.position.y = height / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // 四角錐屋頂（ConeGeometry 設定 4 邊形就是四角錐）
  const roofRadius = Math.max(width, depth) * 0.78;
  const roofHeight = height * 0.6;
  const roofGeo = new THREE.ConeGeometry(roofRadius, roofHeight, 4);
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = height + roofHeight / 2;
  roof.rotation.y = Math.PI / 4; // 轉 45 度讓屋頂邊緣對齊牆壁
  roof.castShadow = true;
  group.add(roof);

  // 門的裝飾
  const doorGeo = new THREE.BoxGeometry(1.2, 2.2, 0.12);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21 });
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(0, 1.1, (depth / 2 + 0.02) * doorFaceZ);
  group.add(door);

  scene.add(group);
  addCollider(x, z, width, depth);
}

// 一般房子 3 棟（紅、黃、藍，分別放在其他三個街區）
createHouse({ x: -10, z: 10, width: 5.5, height: 3.6, depth: 5, wallColor: 0xe67e73, roofColor: 0x8d3b32, doorFaceZ: -1 });
createHouse({ x: 10,  z: 10, width: 5.5, height: 3.8, depth: 5, wallColor: 0xf4d06f, roofColor: 0xc27824, doorFaceZ: -1 });
createHouse({ x: -10, z: -10, width: 6,  height: 4.0, depth: 5, wallColor: 0x6baed6, roofColor: 0x2b5c8f, doorFaceZ: 1 });

// ==========================================
// 6. 建立「電玩店」（深紫色大房子 + 霓虹招牌 + 可旋轉的門）
// ==========================================
const arcadePos = { x: 10, z: -10 };
const arcadeW = 8;
const arcadeH = 5;
const arcadeD = 6.5;

const arcadeGroup = new THREE.Group();
arcadeGroup.position.set(arcadePos.x, 0, arcadePos.z);
scene.add(arcadeGroup);

// 深紫色牆壁
const arcadeWall = new THREE.Mesh(
  new THREE.BoxGeometry(arcadeW, arcadeH, arcadeD),
  new THREE.MeshStandardMaterial({ color: 0x2d1b4e })
);
arcadeWall.position.y = arcadeH / 2;
arcadeWall.castShadow = true;
arcadeWall.receiveShadow = true;
arcadeGroup.add(arcadeWall);

// 四角錐屋頂
const arcadeRoof = new THREE.Mesh(
  new THREE.ConeGeometry(Math.max(arcadeW, arcadeD) * 0.78, 2.8, 4),
  new THREE.MeshStandardMaterial({ color: 0x1a0f2e })
);
arcadeRoof.position.y = arcadeH + 1.4;
arcadeRoof.rotation.y = Math.PI / 4;
arcadeRoof.castShadow = true;
arcadeGroup.add(arcadeRoof);

// 門口黑色內部背景（門打開時會看到裡面是暗的）
const doorHole = new THREE.Mesh(
  new THREE.PlaneGeometry(1.6, 2.6),
  new THREE.MeshBasicMaterial({ color: 0x05020a })
);
doorHole.position.set(0, 1.3, arcadeD / 2 + 0.03);
arcadeGroup.add(doorHole);

// 可旋轉的門：使用 Group 當門軸，放在門框左側，這樣門才會「繞著門邊轉開」
const doorPivot = new THREE.Group();
doorPivot.position.set(-0.8, 0, arcadeD / 2 + 0.06); // 門軸在門的左邊緣
arcadeGroup.add(doorPivot);

const doorMesh = new THREE.Mesh(
  new THREE.BoxGeometry(1.6, 2.6, 0.14),
  new THREE.MeshStandardMaterial({ color: 0x9b5de5, emissive: 0x2a0f45 })
);
// 把門板往右偏移一半寬度，讓它的左邊緣剛好貼齊門軸
doorMesh.position.set(0.8, 1.3, 0);
doorPivot.add(doorMesh);

// 門把（金色小球）
const knob = new THREE.Mesh(
  new THREE.SphereGeometry(0.1, 12, 12),
  new THREE.MeshStandardMaterial({ color: 0xffd166 })
);
knob.position.set(1.35, 1.2, 0.12);
doorPivot.add(knob);

// 用 CanvasTexture 畫出「GAME 電玩店」霓虹粉紅字招牌
const signCanvas = document.createElement('canvas');
signCanvas.width = 512;
signCanvas.height = 160;
const sctx = signCanvas.getContext('2d');

// 招牌底色與邊框
sctx.fillStyle = '#140826';
sctx.fillRect(0, 0, signCanvas.width, signCanvas.height);
sctx.strokeStyle = '#ff2e93';
sctx.lineWidth = 10;
sctx.strokeRect(8, 8, signCanvas.width - 16, signCanvas.height - 16);

// 發光霓虹粉紅文字
sctx.font = 'bold 64px "Microsoft JhengHei", sans-serif';
sctx.textAlign = 'center';
sctx.textBaseline = 'middle';
sctx.shadowColor = '#ff2e93';
sctx.shadowBlur = 24;
sctx.fillStyle = '#ff66b2';
sctx.fillText('GAME 電玩店', signCanvas.width / 2, signCanvas.height / 2 + 4);

const signTexture = new THREE.CanvasTexture(signCanvas);
const signMesh = new THREE.Mesh(
  new THREE.BoxGeometry(5.6, 1.75, 0.25),
  [
    new THREE.MeshStandardMaterial({ color: 0x1a0f2e }),
    new THREE.MeshStandardMaterial({ color: 0x1a0f2e }),
    new THREE.MeshStandardMaterial({ color: 0x1a0f2e }),
    new THREE.MeshStandardMaterial({ color: 0x1a0f2e }),
    new THREE.MeshBasicMaterial({ map: signTexture }), // 正面貼上招牌貼圖
    new THREE.MeshStandardMaterial({ color: 0x1a0f2e }),
  ]
);
signMesh.position.set(0, arcadeH + 0.5, arcadeD / 2 + 0.3);
arcadeGroup.add(signMesh);

// 加入電玩店的碰撞箱
addCollider(arcadePos.x, arcadePos.z, arcadeW, arcadeD);

// 定義電玩店門口的世界座標（用來判斷玩家是否靠近）
const doorWorldPos = new THREE.Vector3(arcadePos.x, 0, arcadePos.z + arcadeD / 2 + 0.8);

// ==========================================
// 7. 建立 8 棵樹
// ==========================================
function createTree(x, z) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  // 樹幹
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 1.8, 10),
    new THREE.MeshStandardMaterial({ color: 0x7b4f2a })
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  tree.add(trunk);

  // 樹葉（兩層圓錐）
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57 });
  const leaf1 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.2, 8), leafMat);
  leaf1.position.y = 2.4;
  leaf1.castShadow = true;
  tree.add(leaf1);

  const leaf2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.8, 8), leafMat);
  leaf2.position.y = 3.5;
  leaf2.castShadow = true;
  tree.add(leaf2);

  scene.add(tree);
  addCollider(x, z, 0.9, 0.9);
}

const treePositions = [
  [-16, -4.5], [-4.5, -16], [4.5, -16], [16, -4.5],
  [-16, 4.5],  [-4.5, 16],  [4.5, 16],  [16, 4.5],
];
treePositions.forEach(([tx, tz]) => createTree(tx, tz));

// ==========================================
// 8. 建立主角（方塊身體、球形頭、圓柱手腳、紅色帽子）
// ==========================================
const player = new THREE.Group();
player.position.set(0, 0, 6); // 出生在十字路口前方，面對電玩店方向
player.rotation.y = Math.PI;  // 預設面向 -Z（小鎮內部）
scene.add(player);

const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd5b4 });
const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2f80ed });
const pantsMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
const hatMat = new THREE.MeshStandardMaterial({ color: 0xe63946 });

// 身體
const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.45), shirtMat);
body.position.y = 1.25;
body.castShadow = true;
player.add(body);

// 頭部
const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), skinMat);
head.position.y = 2.08;
head.castShadow = true;
player.add(head);

// 紅色帽子（帽冠 + 帽沿）
const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.25, 16), hatMat);
hatTop.position.y = 2.38;
hatTop.castShadow = true;
player.add(hatTop);

const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.35), hatMat);
hatBrim.position.set(0, 2.28, 0.22);
player.add(hatBrim);

// 建立四肢關節（讓手腳可以從肩膀與臀部自然擺動）
const leftArmPivot = new THREE.Group();
leftArmPivot.position.set(-0.5, 1.65, 0);
const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.72, 10), shirtMat);
leftArm.position.y = -0.34;
leftArm.castShadow = true;
leftArmPivot.add(leftArm);
player.add(leftArmPivot);

const rightArmPivot = new THREE.Group();
rightArmPivot.position.set(0.5, 1.65, 0);
const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.72, 10), shirtMat);
rightArm.position.y = -0.34;
rightArm.castShadow = true;
rightArmPivot.add(rightArm);
player.add(rightArmPivot);

const leftLegPivot = new THREE.Group();
leftLegPivot.position.set(-0.2, 0.8, 0);
const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.78, 10), pantsMat);
leftLeg.position.y = -0.39;
leftLeg.castShadow = true;
leftLegPivot.add(leftLeg);
player.add(leftLegPivot);

const rightLegPivot = new THREE.Group();
rightLegPivot.position.set(0.2, 0.8, 0);
const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.78, 10), pantsMat);
rightLeg.position.y = -0.39;
rightLeg.castShadow = true;
rightLegPivot.add(rightLeg);
player.add(rightLegPivot);

// ==========================================
// 9. 輸入控制（鍵盤 + 手機觸控按鈕）
// ==========================================
const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = true;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if (e.code === 'KeyE') tryOpenDoor();
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

// 綁定手機虛擬按鈕
function bindHoldButton(id, keyName) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const start = (e) => {
    e.preventDefault();
    keys[keyName] = true;
    btn.classList.add('pressed');
  };
  const end = (e) => {
    e.preventDefault();
    keys[keyName] = false;
    btn.classList.remove('pressed');
  };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('pointerleave', end);
}

bindHoldButton('btn-up', 'up');
bindHoldButton('btn-down', 'down');
bindHoldButton('btn-left', 'left');
bindHoldButton('btn-right', 'right');

const actionBtn = document.getElementById('btn-action');
if (actionBtn) {
  actionBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    actionBtn.classList.add('pressed');
    tryOpenDoor();
  });
  const release = () => actionBtn.classList.remove('pressed');
  actionBtn.addEventListener('pointerup', release);
  actionBtn.addEventListener('pointercancel', release);
}

// ==========================================
// 10. 遊戲狀態與開門/破關轉場控制
// ==========================================
// 狀態：'explore'（自由探索）、'entering'（開門走進去）、'playing'（玩遊戲中）、'exiting'（破關跑出來）
let gameState = 'explore';
let doorAngle = 0;       // 目前門的旋轉角度
let targetDoorAngle = 0; // 門要轉到的目標角度
let walkTime = 0;        // 走路動畫時間
let sequenceTimer = 0;   // 過場動畫計時器

// 嘗試開門（靠近電玩店門口 2 公尺內才能觸發）
function tryOpenDoor() {
  if (gameState !== 'explore') return;
  const dist = player.position.distanceTo(doorWorldPos);
  if (dist <= 2.0) {
    gameState = 'entering';
    sequenceTimer = 0;
    targetDoorAngle = -Math.PI * 0.6; // 門繞著門邊向外轉開
    promptText.style.display = 'none';
    clearBanner.style.display = 'none';
    // 讓主角對準門口
    player.position.x = arcadePos.x;
    player.rotation.y = Math.PI; // 面向店內 (-Z)
  }
}

// 接收來自 game/index.html 的破關 postMessage 訊息
window.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'game-cleared') return;

  const score = data.score ?? 0;

  // 隱藏 p5.js 遊戲 iframe，開始播破關動畫
  gameFrame.style.display = 'none';
  gameFrame.src = 'about:blank';
  fadeOverlay.classList.remove('active');

  // 顯示上方得分橫幅
  clearBanner.textContent = `闖關完成！得分 ${score} / 3`;
  clearBanner.style.display = 'block';

  // 把主角放到電玩店門口準備往外跑
  gameState = 'exiting';
  sequenceTimer = 0;
  doorAngle = -Math.PI * 0.6;
  targetDoorAngle = -Math.PI * 0.6;
  player.position.set(arcadePos.x, 0, arcadePos.z + arcadeD / 2 + 0.1);
  player.rotation.y = 0; // 面向外 (+Z)
});

// ==========================================
// 11. 主動畫迴圈
// ==========================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // 平滑旋轉電玩店的門
  doorAngle += (targetDoorAngle - doorAngle) * Math.min(dt * 6, 1);
  doorPivot.rotation.y = doorAngle;

  if (gameState === 'explore') {
    // 1. 角色移動與轉彎
    const moveSpeed = 6.0;
    const turnSpeed = 2.6;
    let isMoving = false;

    if (keys.left) player.rotation.y += turnSpeed * dt;
    if (keys.right) player.rotation.y -= turnSpeed * dt;

    let forwardInput = 0;
    if (keys.up) forwardInput += 1;
    if (keys.down) forwardInput -= 1;

    if (forwardInput !== 0) {
      isMoving = true;
      const dx = Math.sin(player.rotation.y) * forwardInput * moveSpeed * dt;
      const dz = Math.cos(player.rotation.y) * forwardInput * moveSpeed * dt;

      // 分開檢查 X 和 Z，讓角色撞到牆時能沿著邊緣滑動而不會卡死
      if (!isColliding(player.position.x + dx, player.position.z)) {
        player.position.x += dx;
      }
      if (!isColliding(player.position.x, player.position.z + dz)) {
        player.position.z += dz;
      }
    }

    // 2. 走路時手腳擺動
    if (isMoving) {
      walkTime += dt * 11;
      const swing = Math.sin(walkTime) * 0.65;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;
    } else {
      leftArmPivot.rotation.x *= 0.85;
      rightArmPivot.rotation.x *= 0.85;
      leftLegPivot.rotation.x *= 0.85;
      rightLegPivot.rotation.x *= 0.85;
    }
    player.position.y = 0;

    // 3. 靠近電玩店門口 2 公尺內顯示提示
    const distToDoor = player.position.distanceTo(doorWorldPos);
    promptText.style.display = distToDoor <= 2.0 ? 'block' : 'none';

  } else if (gameState === 'entering') {
    // 進店動畫：先等門轉開，主角走進門裡，最後畫面變黑並開啟遊戲
    sequenceTimer += dt;
    if (sequenceTimer > 0.45) {
      player.position.z -= 2.8 * dt;
      walkTime += dt * 12;
      const swing = Math.sin(walkTime) * 0.6;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;
    }
    if (sequenceTimer > 0.9) {
      fadeOverlay.classList.add('active');
    }
    if (sequenceTimer > 1.55) {
      gameState = 'playing';
      gameFrame.src = './game/index.html';
      gameFrame.style.display = 'block';
      // 載入後自動讓遊戲取得鍵盤焦點
      gameFrame.onload = () => {
        gameFrame.focus();
        if (gameFrame.contentWindow) {
          gameFrame.contentWindow.focus();
        }
      };
    }

  } else if (gameState === 'exiting') {
    // 破關出門動畫：從門裡跑出來 -> 跳一下舉起雙手 -> 門關上、恢復自由移動
    sequenceTimer += dt;
    if (sequenceTimer < 0.9) {
      // 往外跑
      player.position.z += 3.2 * dt;
      walkTime += dt * 14;
      const swing = Math.sin(walkTime) * 0.7;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;
    } else if (sequenceTimer < 1.8) {
      // 跳一下並舉起雙手歡呼
      const t = (sequenceTimer - 0.9) / 0.9;
      player.position.y = Math.sin(t * Math.PI) * 1.4;
      leftArmPivot.rotation.x = -Math.PI * 0.9;
      rightArmPivot.rotation.x = -Math.PI * 0.9;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
      // 開始把門關上
      targetDoorAngle = 0;
    } else {
      // 動畫結束，回到可自由探索狀態
      player.position.y = 0;
      leftArmPivot.rotation.x = 0;
      rightArmPivot.rotation.x = 0;
      targetDoorAngle = 0;
      gameState = 'explore';
    }
  }

  // 4. 相機平滑跟在主角後上方
  const offset = new THREE.Vector3(0, 4.6, -7.2);
  offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rotation.y);
  const targetCamPos = player.position.clone().add(offset);
  camera.position.lerp(targetCamPos, Math.min(dt * 7, 1));
  camera.lookAt(player.position.x, player.position.y + 1.8, player.position.z);

  renderer.render(scene, camera);
}

// 視窗大小改變時自動調整 3D 畫面比例
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();