// The dice bubble: a physics shake that always settles on the two numbers it is given.
const { THREE, CANNON, RoundedBoxGeometry, RoomEnvironment } = LIB;
const EDGE = .88, DOME = 3.2; // 1 unit = 10 cm, so these are 88 mm dice
const FACES = [3, 4, 1, 6, 2, 5]; // value on +x -x +y -y +z -z
const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => new THREE.Vector3(...v));
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const rnd = (a, b) => a + Math.random() * (b - a);

function createDome(canvas, onKnock) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 2, .1, 60);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .55;
  const key = new THREE.SpotLight('#fff1dc', 300, 30, .5, .6);
  key.position.set(2.5, 10, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0005;
  scene.add(key);

  const paint = (size, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const mesh = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; scene.add(m); return m; };

  const plate = mesh(new THREE.CircleGeometry(DOME, 96), new THREE.MeshStandardMaterial({
    roughness: .85, map: paint(1024, (g, s) => {
      const m = s / 2;
      g.fillStyle = '#17191b'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? '#ffffff0b' : '#00000014'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
      g.strokeStyle = '#4fd35f'; g.lineWidth = 7; g.beginPath(); g.arc(m, m, 372, 0, 7); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.arc(m, m, 356, 0, 7); g.stroke();
      g.fillStyle = '#f6eedb'; g.font = "800 54px 'Open Sans'"; g.textAlign = 'center'; g.textBaseline = 'middle';
      const text = 'CRAPLESS CRAPS ★ CRAPLESS CRAPS ★ ', step = Math.PI * 2 / text.length;
      [...text].forEach((ch, i) => { g.save(); g.translate(m, m); g.rotate((i - 6.5) * step); g.fillText(ch, 0, -428); g.restore(); });
    }) }));
  plate.rotation.x = -Math.PI / 2; plate.receiveShadow = true;

  const chrome = new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 1, roughness: .18 });
  const black = new THREE.MeshStandardMaterial({ color: '#0c0b0d', metalness: .6, roughness: .28 });
  const ring = (r, tube, y, mat) => { const m = mesh(new THREE.TorusGeometry(r, tube, 20, 120), mat, y); m.rotation.x = Math.PI / 2; };
  ring(DOME + .08, .11, .02, chrome); ring(DOME + .95, .12, -.12, chrome);
  const deck = mesh(new THREE.RingGeometry(DOME, DOME + 1, 96), black, -.06); deck.rotation.x = -Math.PI / 2;
  mesh(new THREE.CylinderGeometry(DOME + 1.05, DOME + .7, 3, 96, 1, true), black, -1.65);
  const cap = mesh(new THREE.CylinderGeometry(.34, .42, .16, 40), chrome, DOME + .03);

  const bulbs = Array.from({ length: 48 }, (_, i) => {
    const b = mesh(new THREE.SphereGeometry(.085, 12, 8), new THREE.MeshBasicMaterial()), a = i / 48 * Math.PI * 2;
    b.position.set(Math.cos(a) * (DOME + .5), .02, Math.sin(a) * (DOME + .5)); return b;
  });

  // Acrylic: clear head-on, bright at the rim.
  mesh(new THREE.SphereGeometry(DOME, 64, 32, 0, 7, 0, Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec3 n,v;void main(){vec3 m=normalize(n);float f=pow(1.-abs(dot(m,v)),3.2);vec3 r=reflect(-v,m);
      float s=smoothstep(.965,.985,dot(r,normalize(vec3(-.5,.75,.45))))*.55+smoothstep(.99,.996,dot(r,normalize(vec3(.62,.6,.5))))*.4;
      gl_FragColor=vec4(vec3(.86,.93,1.),f*.5+s*.7);}` }));

  const faceMat = v => new THREE.MeshPhysicalMaterial({
    roughness: .16, clearcoat: 1, clearcoatRoughness: .08, map: paint(256, (g, s) => {
      g.fillStyle = '#f3f3f1'; g.fillRect(0, 0, s, s); g.fillStyle = '#0c0c0d';
      for (const p of PIPS[v]) { g.beginPath(); g.arc(s * (.25 + .25 * (p % 3)), s * (.25 + .25 * Math.floor(p / 3)), s * .088, 0, 7); g.fill(); }
    }) });
  const geo = new RoundedBoxGeometry(EDGE, EDGE, EDGE, 5, .13), mats = FACES.map(faceMat);
  const dice = [-.75, .75].map((x, i) => {
    const m = new THREE.Mesh(geo, mats); m.castShadow = true; m.position.set(x, EDGE / 2, i * .4 - .1);
    m.rotation.set(0, .4 + i, 0); scene.add(m); return m;
  });

  function shake() {
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -62, 0) }); // brisk, like the real shaker
    world.defaultContactMaterial.friction = .32; world.defaultContactMaterial.restitution = .38; world.solver.iterations = 14;
    const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(floor);
    const knocks = []; let step = 0;
    const bodies = dice.map(d => {
      const b = new CANNON.Body({ mass: .25, shape: new CANNON.Box(new CANNON.Vec3(EDGE / 2, EDGE / 2, EDGE / 2)), linearDamping: .05, angularDamping: .12 });
      b.position.copy(d.position); b.quaternion.copy(d.quaternion);
      b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.5) knocks.push([step / 240, v]); });
      world.addBody(b); return b;
    });
    const pops = [0, .34, .66, .98, 1.32].map((t, i, all) => [Math.round(t * 240), i === all.length - 1 ? 19 : 12]), frames = [];
    for (let calm = 0; step < 240 * 7; step++) {
      for (const [at, power] of pops) if (at === step) for (const b of bodies) {
        b.velocity.set(rnd(-6, 6) - b.position.x * 2.2, power * rnd(.8, 1.08), rnd(-6, 6) - b.position.z * 2.2);
        b.angularVelocity.set(rnd(-22, 22), rnd(-12, 12), rnd(-22, 22));
      }
      world.step(1 / 240);
      for (const b of bodies) {
        const r = b.position.length(), lim = DOME - .7;
        if (r > lim) {
          const n = b.position.scale(1 / r), v = b.velocity.dot(n);
          n.scale(lim, b.position);
          if (v > 0) { b.velocity.vsub(n.scale(1.45 * v), b.velocity); if (v > 1.5) knocks.push([step / 240, v]); }
        }
      }
      if (step % 4 === 0) frames.push(bodies.map(b => [new THREE.Vector3().copy(b.position), new THREE.Quaternion().copy(b.quaternion)]));
      calm = step > 400 && bodies.every(b => b.velocity.length() < .12 && b.angularVelocity.length() < .12) ? calm + 1 : 0;
      if (calm > 40) {
        const flat = frames.at(-1).every(([p, q]) => p.y < EDGE / 2 + .03 && upFace(q).dot > .999);
        return flat && { frames, knocks };
      }
    }
  }
  const upFace = q => {
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q.clone().invert());
    return AXES.map((a, i) => ({ i, dot: a.dot(up) })).sort((a, b) => b.dot - a.dot)[0];
  };

  let run = null, focus = 0, wantFocus = 0, mood = 'idle', tick = 0;
  const home = new THREE.Vector3(), look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
  function throwDice(values) {
    let sim; while (!sim) sim = shake(); // a cocked or stacked finish is shaken again
    // Turn each die by whole faces during its first hop so the requested number ends on top.
    const turn = values.map((v, i) => new THREE.Quaternion().setFromUnitVectors(AXES[FACES.indexOf(v)], AXES[upFace(sim.frames.at(-1)[i][1]).i]));
    wantFocus = 0;
    return new Promise(done => { run = { ...sim, turn, values, start: performance.now(), done, k: 0 }; });
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(now) {
    requestAnimationFrame(draw);
    tick++;
    const moving = run || Math.abs(focus - wantFocus) > .002;
    if (!moving && tick % 4) return;
    if (run) {
      const t = (now - run.start) / 1000, f = Math.min(run.frames.length - 1, Math.max(0, Math.floor(t * 60)));
      dice.forEach((d, i) => {
        const [p, q] = run.frames[f][i];
        d.position.copy(p); d.quaternion.copy(q).multiply(new THREE.Quaternion().slerp(run.turn[i], Math.min(1, f / 18)));
      });
      while (run.k < run.knocks.length && run.knocks[run.k][0] <= t) onKnock(run.knocks[run.k++][1]);
      if (f === run.frames.length - 1) { const { done, values } = run; run = null;
        console.assert(dice.every((d, i) => FACES[upFace(d.quaternion).i] === values[i]), 'dice do not show the result'); wantFocus = 1; done(); }
    }
    focus += (wantFocus - focus) * .09;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) { gl.setPixelRatio(ratio); gl.setSize(w, h, false); }
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const far = Math.max(1, 1.25 / cam.aspect), mid = dice[0].position.clone().add(dice[1].position).multiplyScalar(.5);
    const gap = Math.max(1.1, dice[0].position.distanceTo(dice[1].position) / 2);
    home.set(0, 7.4, 9.6).multiplyScalar(far); look.set(0, .75, 0);
    eye.set(mid.x, 4.2 + gap * 2.6 * far, mid.z + 2.2); aim.copy(mid);
    cam.position.lerpVectors(home, eye, focus); cam.lookAt(look.lerp(aim, focus));
    cap.visible = focus < .3; // the close-up is the view from the camera inside the cap
    const beat = still ? 0 : now / (mood === 'roll' ? 45 : 140);
    bulbs.forEach((b, i) => {
      const on = mood === 'win' ? Math.floor(beat / 2) % 2 : (i + Math.floor(beat)) % 4 === 0;
      b.material.color.set(mood === 'win' ? (on ? '#fff3b0' : '#7a5200') : mood === 'lose' ? '#7a0f12' : on ? '#fff' : mood === 'roll' ? '#2fe04a' : '#1b8f30');
    });
    gl.render(scene, cam);
  }
  requestAnimationFrame(draw);
  return { throwDice, setMood: m => { mood = m; }, zoomOut: () => { wantFocus = 0; } };
}
