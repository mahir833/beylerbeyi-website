import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DRINKS = [
  {
    id: 'latte',
    name: 'Iced Latte',
    desc: 'Espresso poured slow over cold milk, finished with an ice-cold pour.',
    shape: 'tall',
    layers: [{ color: 0x2b1810, frac: 0.4 }, { color: 0xd8b48c, frac: 0.6 }],
    ice: 6,
    strawColor: 0x3a2a1a,
  },
  {
    id: 'matcha',
    name: 'Strawberry Matcha',
    desc: 'Layered strawberry puree and stone-ground matcha over ice.',
    shape: 'tall',
    layers: [{ color: 0xe8536b, frac: 0.45 }, { color: 0x8bbf5a, frac: 0.55 }],
    ice: 6,
    strawColor: 0x4c7a34,
  },
  {
    id: 'lemonade',
    name: 'Pink Lemonade',
    desc: 'Fresh-squeezed lemon with a splash of berry, served ice-cold.',
    shape: 'short',
    layers: [{ color: 0xe8536b, frac: 1 }],
    ice: 5,
    lemon: true,
    strawColor: 0xe8536b,
  },
  {
    id: 'bubbletea',
    name: 'Bubble Tea Latte',
    desc: 'Milk tea over chewy tapioca pearls, wide straw included.',
    shape: 'tall',
    layers: [{ color: 0xc9a074, frac: 1 }],
    pearls: true,
    strawColor: 0x3a2a1a,
    wideStraw: true,
  },
  {
    id: 'caramel',
    name: 'Iced Salted Caramel',
    desc: 'Caramel espresso topped with a swirl of salted cream.',
    shape: 'tall',
    layers: [{ color: 0x6b3a1a, frac: 0.72 }, { color: 0xf5e6c8, frac: 0.28 }],
    ice: 5,
    strawColor: 0x6b3a1a,
    drizzle: true,
  },
  {
    id: 'breakfast',
    name: 'Rich Breakfast Board',
    desc: 'Bread, cheese, olives, eggs & jam — everything for a slow morning.',
    shape: 'board',
  },
];

const canvas = document.getElementById('d3Canvas');
const wrap = document.getElementById('d3Wrap');
const stage = document.getElementById('d3Stage');
const grid = document.getElementById('d3Grid');
const closeBtn = document.getElementById('d3Close');
const nameEl = document.getElementById('d3Name');
const descEl = document.getElementById('d3Desc');
const loadingEl = document.getElementById('d3Loading');

if (canvas && wrap && grid) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0.6, 6.5);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xfff2e0, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(2, 4, 3);
  scene.add(key);
  const rim = new THREE.PointLight(0xffb26b, 0.9, 20);
  rim.position.set(-3, 1, -3);
  scene.add(rim);
  const roseLight = new THREE.PointLight(0xe79aab, 0.5, 20);
  roseLight.position.set(3, -1, 2);
  scene.add(roseLight);

  let currentGroup = null;
  let bobMeshes = [];
  let running = false;
  let isDragging = false;
  let lastX = 0, lastY = 0;
  let dragVelocity = 0;
  const clock = new THREE.Clock();

  function disposeGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    scene.remove(group);
  }

  function glassDims(shape) {
    if (shape === 'short') return { rTop: 0.85, rBottom: 0.62, height: 1.9 };
    return { rTop: 0.68, rBottom: 0.5, height: 2.7 };
  }

  function buildGlassDrink(drink) {
    const group = new THREE.Group();
    const { rTop, rBottom, height } = glassDims(drink.shape);
    const bobs = [];

    // saucer base
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(rBottom * 1.5, rBottom * 1.6, 0.09, 32),
      new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.5 })
    );
    saucer.position.y = -height / 2 - 0.05;
    group.add(saucer);

    // glass shell
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBottom, height, 40, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        metalness: 0,
        transmission: 0.85,
        thickness: 0.4,
        ior: 1.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    group.add(shell);

    // rim highlight
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(rTop, 0.02, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = height / 2;
    group.add(rim);

    // liquid layers, pivoted at their own base so scale.y = fill animation
    const liquidGroup = new THREE.Group();
    const innerRTop = rTop * 0.94;
    const innerRBottom = rBottom * 0.94;
    let cursorY = -height / 2 + 0.04;
    drink.layers.forEach((layer) => {
      const layerHeight = height * layer.frac * 0.92;
      const rAtBottom = THREE.MathUtils.lerp(innerRBottom, innerRTop, (cursorY + height / 2) / height);
      const rAtTop = THREE.MathUtils.lerp(innerRBottom, innerRTop, (cursorY + height / 2 + layerHeight) / height);
      const geo = new THREE.CylinderGeometry(rAtTop, rAtBottom, layerHeight, 40);
      geo.translate(0, layerHeight / 2, 0);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: layer.color, roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.94 })
      );
      mesh.position.y = cursorY;
      liquidGroup.add(mesh);
      cursorY += layerHeight;
    });
    liquidGroup.scale.y = 0.001;
    liquidGroup.userData.fillPivotY = -height / 2;
    liquidGroup.position.y = 0;
    group.add(liquidGroup);
    group.userData.liquidGroup = liquidGroup;

    // toppings sit near the liquid surface
    const surfaceY = -height / 2 + height * 0.92;

    if (drink.ice) {
      for (let i = 0; i < drink.ice; i++) {
        const cube = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.22, 0.22),
          new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.55, roughness: 0.1, transmission: 0.5, ior: 1.3 })
        );
        const ang = (i / drink.ice) * Math.PI * 2 + Math.random() * 0.6;
        const rad = innerRTop * (0.35 + Math.random() * 0.45);
        cube.position.set(Math.cos(ang) * rad, surfaceY - Math.random() * 0.3, Math.sin(ang) * rad);
        cube.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        cube.userData.baseY = cube.position.y;
        cube.userData.phase = Math.random() * Math.PI * 2;
        group.add(cube);
        bobs.push(cube);
      }
    }

    if (drink.pearls) {
      for (let i = 0; i < 14; i++) {
        const pearl = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 12, 12),
          new THREE.MeshStandardMaterial({ color: 0x2b1810, roughness: 0.4 })
        );
        const ang = Math.random() * Math.PI * 2;
        const rad = innerRBottom * Math.random() * 0.75;
        pearl.position.set(Math.cos(ang) * rad, -height / 2 + 0.15 + Math.random() * 0.12, Math.sin(ang) * rad);
        pearl.userData.baseY = pearl.position.y;
        pearl.userData.phase = Math.random() * Math.PI * 2;
        group.add(pearl);
      }
    }

    if (drink.lemon) {
      const lemon = new THREE.Group();
      const slice = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24),
        new THREE.MeshStandardMaterial({ color: 0xf6e27a, roughness: 0.4 })
      );
      const rind = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.05, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0xd9c25a, roughness: 0.5 })
      );
      rind.rotation.x = Math.PI / 2;
      lemon.add(slice, rind);
      lemon.rotation.z = Math.PI / 2.4;
      lemon.rotation.y = 0.4;
      lemon.position.set(innerRTop * 0.3, surfaceY + 0.15, innerRTop * 0.2);
      lemon.userData.baseY = lemon.position.y;
      lemon.userData.phase = Math.random() * Math.PI * 2;
      group.add(lemon);
      bobs.push(lemon);
    }

    if (drink.drizzle) {
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(innerRTop * (0.25 + i * 0.18), 0.025, 6, 20),
          new THREE.MeshStandardMaterial({ color: 0x6b3a1a, roughness: 0.5 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = surfaceY + 0.05 + i * 0.02;
        group.add(ring);
      }
    }

    // straw
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(drink.wideStraw ? 0.09 : 0.045, drink.wideStraw ? 0.09 : 0.045, height * 1.35, 12),
      new THREE.MeshStandardMaterial({ color: drink.strawColor || 0x3a2a1a, roughness: 0.4 })
    );
    straw.position.set(innerRTop * 0.35, height * 0.28, 0);
    straw.rotation.z = 0.18;
    group.add(straw);

    group.userData.bobs = bobs.concat(drink.pearls ? group.children.filter((c) => c.geometry && c.geometry.type === 'SphereGeometry') : []);
    return group;
  }

  function buildBreakfastBoard() {
    const group = new THREE.Group();
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(3, 0.14, 2),
      new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.8 })
    );
    group.add(tray);

    const props = [];
    const addProp = (mesh, x, z) => {
      mesh.position.set(x, 0.12, z);
      mesh.userData.baseY = mesh.position.y;
      mesh.userData.phase = Math.random() * Math.PI * 2;
      group.add(mesh);
      props.push(mesh);
    };

    // bread rolls
    for (let i = 0; i < 3; i++) {
      const roll = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0xd9a45c, roughness: 0.7 })
      );
      roll.scale.set(1, 0.7, 1.1);
      addProp(roll, -1.1 + i * 0.3, -0.6 + Math.random() * 0.15);
    }

    // cheese cubes
    for (let i = 0; i < 3; i++) {
      const cheese = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xf5e07a, roughness: 0.5 })
      );
      addProp(cheese, -0.2 + i * 0.26, 0.3);
    }

    // olives
    for (let i = 0; i < 5; i++) {
      const olive = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x2f3a1e, roughness: 0.3 })
      );
      addProp(olive, 0.55 + Math.random() * 0.3, -0.2 + i * 0.1);
    }

    // boiled egg in cup
    const eggCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.1, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.5 })
    );
    addProp(eggCup, 1.05, 0.5);
    const egg = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xfffbe8, roughness: 0.3 })
    );
    egg.scale.set(1, 1.25, 1);
    addProp(egg, 1.05, 0.5);
    egg.position.y = 0.28;
    egg.userData.baseY = 0.28;

    // jam jar
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.32, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xb03050, roughness: 0.2, transmission: 0.4, transparent: true, opacity: 0.85 })
    );
    addProp(jar, -1.2, 0.55);
    const jarLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.5 })
    );
    addProp(jarLid, -1.2, 0.55);
    jarLid.position.y = 0.34;
    jarLid.userData.baseY = 0.34;

    // teapot-ish silhouette
    const pot = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xe79aab, roughness: 0.4 })
    );
    addProp(pot, 0.2, -0.55);

    group.userData.bobs = props;
    return group;
  }

  function buildScene(drink) {
    const group = drink.shape === 'board' ? buildBreakfastBoard() : buildGlassDrink(drink);
    group.position.y = -0.2;
    scene.add(group);
    currentGroup = group;
    bobMeshes = group.userData.bobs || [];

    if (drink.shape !== 'board' && group.userData.liquidGroup) {
      const liquidGroup = group.userData.liquidGroup;
      const startY = liquidGroup.position.y;
      liquidGroup.scale.y = 0.001;
      if (REDUCED_MOTION) {
        liquidGroup.scale.y = 1;
      } else {
        tween(400, 1200, (p) => {
          liquidGroup.scale.y = Math.max(0.001, p);
        });
      }
    }

    group.rotation.y = -0.4;
    renderer.render(scene, camera);
  }

  function tween(delay, duration, onUpdate, onDone) {
    const start = performance.now() + delay;
    function step(now) {
      if (now < start) { requestAnimationFrame(step); return; }
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      onUpdate(eased);
      if (t < 1) requestAnimationFrame(step);
      else if (onDone) onDone();
    }
    requestAnimationFrame(step);
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    const w = rect.width || 600;
    const h = canvas.clientHeight || 480;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  function animate(time) {
    if (!running) return;
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    if (currentGroup) {
      if (!isDragging) {
        currentGroup.rotation.y += delta * (REDUCED_MOTION ? 0.08 : 0.35) + dragVelocity;
        dragVelocity *= 0.92;
      }
      bobMeshes.forEach((m) => {
        m.position.y = m.userData.baseY + Math.sin(time * 0.0015 + m.userData.phase) * 0.035;
      });
    }
    renderer.render(scene, camera);
  }

  function startLoop() {
    if (running) return;
    running = true;
    requestAnimationFrame(animate);
  }
  function stopLoop() { running = false; }

  // drag to rotate
  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!isDragging || !currentGroup) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    currentGroup.rotation.y += dx * 0.008;
    currentGroup.rotation.x = THREE.MathUtils.clamp(currentGroup.rotation.x + dy * 0.004, -0.4, 0.4);
    dragVelocity = dx * 0.0006;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((evt) => {
    canvas.addEventListener(evt, () => { isDragging = false; });
  });

  const STAGE_MAX_HEIGHT = 600;
  let stageCloseTimer = null;

  // Sets the final opacity/max-height directly (CSS transition animates the
  // change on its own, driven by the compositor — not requestAnimationFrame —
  // so this stays correct even if rAF is delayed or throttled).
  function animateStageBox(toOpen, onDone) {
    if (stageCloseTimer) { clearTimeout(stageCloseTimer); stageCloseTimer = null; }
    stage.style.opacity = toOpen ? '1' : '0';
    stage.style.maxHeight = toOpen ? STAGE_MAX_HEIGHT + 'px' : '0px';
    if (onDone) {
      if (REDUCED_MOTION) onDone();
      else stageCloseTimer = setTimeout(onDone, 500);
    }
  }

  function focusDrink(id) {
    const drink = DRINKS.find((d) => d.id === id);
    if (!drink) return;

    const wasActive = wrap.classList.contains('is-active');
    wrap.classList.add('is-active');
    grid.querySelectorAll('.d3-card').forEach((card) => {
      card.classList.toggle('is-selected', card.dataset.drink === id);
    });
    nameEl.textContent = drink.name;
    descEl.textContent = drink.desc;
    loadingEl.classList.remove('hide');

    disposeGroup(currentGroup);
    currentGroup = null;

    if (!wasActive) animateStageBox(true);

    resize();
    buildScene(drink);
    startLoop();
    loadingEl.classList.add('hide');
  }

  function closeStage() {
    grid.querySelectorAll('.d3-card').forEach((card) => card.classList.remove('is-selected'));
    animateStageBox(false, () => {
      wrap.classList.remove('is-active');
      stopLoop();
      disposeGroup(currentGroup);
      currentGroup = null;
    });
  }

  grid.querySelectorAll('.d3-card').forEach((card) => {
    card.addEventListener('click', () => {
      const already = card.classList.contains('is-selected');
      if (already) closeStage();
      else focusDrink(card.dataset.drink);
    });
  });

  closeBtn.addEventListener('click', closeStage);
}
