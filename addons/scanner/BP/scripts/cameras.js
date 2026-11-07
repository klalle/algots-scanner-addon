import { world, system, InputPermissionCategory, InputButton, ButtonState } from "@minecraft/server";

// Övervakningskamera (algot:security_camera) + TV (algot:tv) + nyckelkort (algot:keycard).
//
// Koppla: klicka på en kamera med nyckelkortet, sedan på TV:n med nyckelkortet. En TV kan ha flera kameror
// och avståndet är obegränsat (även mellan dimensioner). Smyg + kort på TV:n tar bort alla kopplingar.
// Titta: klicka på TV:n med kortet. Spelaren ser världen från den kopplade kameran. W = nästa kamera,
// A/D = vrid, smyg = sluta. Ligger kameran långt bort (eller i en annan dimension) flyttas spelaren dit under
// tiden (osynlig och skadeskyddad) och tillbaka när man slutar, så att världen runt kameran finns laddad.

const CAMERA = "algot:security_camera";
const TV = "algot:tv";
const CARD = "algot:keycard";
const WATCH_TICKS = 20 * 20;
const PAN_SPEED = 2.5; // grader per tick medan A/D hålls
const PAN_MAX = 90; // högst så här långt åt varje håll från kamerans grundriktning
const NEAR = 48; // närmare än så här behöver spelaren inte flyttas
const LINKS_KEY = "scanner:links"; // { tvKey: [ {dim,x,y,z,dir} ] }
const HOME_KEY = "scanner:home"; // spelarens plats före tittandet (för att kunna komma tillbaka)

// Kamerans lins pekar åt blockets cardinal_direction (samma håll som modellen).
const DIRS = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  east: { x: 1, z: 0 },
  west: { x: -1, z: 0 },
};

// Effekter medan man tittar. `safe` läggs bara på när spelaren flyttats till kameran.
const EFFECTS = [
  { id: "night_vision", amp: 0 },
  { id: "conduit_power", amp: 0 },
  { id: "resistance", amp: 255, safe: true },
  { id: "invisibility", amp: 0, safe: true },
];

const watchers = new Map(); // playerId -> watcher
const selected = new Map(); // playerId -> vald kamera (väntar på att klicka TV)

function posKey(dimId, l) {
  return `${dimId}|${l.x}|${l.y}|${l.z}`;
}

function loadLinks() {
  try {
    return JSON.parse(world.getDynamicProperty(LINKS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveLinks(l) {
  world.setDynamicProperty(LINKS_KEY, JSON.stringify(l));
}

function say(player, key, args) {
  player.onScreenDisplay.setActionBar(args ? { translate: key, with: args } : { translate: key });
}

// ---------- koppla ----------

function selectCamera(player, block) {
  const dir = block.permutation.getState("minecraft:cardinal_direction") ?? "north";
  const l = block.location;
  selected.set(player.id, { dim: block.dimension.id, x: l.x, y: l.y, z: l.z, dir });
  say(player, "algot.cam.selected");
  player.playSound("random.click");
}

function linkCamera(player, tvBlock) {
  const cam = selected.get(player.id);
  selected.delete(player.id);
  const links = loadLinks();
  const key = posKey(tvBlock.dimension.id, tvBlock.location);
  const list = (links[key] ??= []);
  const ck = posKey(cam.dim, cam);
  if (!list.some((c) => posKey(c.dim, c) === ck)) list.push(cam);
  saveLinks(links);
  say(player, "algot.cam.linked", [String(list.length)]);
  player.playSound("random.orb");
}

function removeCameraEverywhere(cam) {
  const ck = posKey(cam.dim, cam);
  const links = loadLinks();
  for (const k of Object.keys(links)) {
    links[k] = links[k].filter((c) => posKey(c.dim, c) !== ck);
    if (links[k].length === 0) delete links[k];
  }
  saveLinks(links);
}

world.afterEvents.playerBreakBlock.subscribe((ev) => {
  const type = ev.brokenBlockPermutation.type.id;
  if (type === CAMERA) {
    const l = ev.block.location;
    removeCameraEverywhere({ dim: ev.block.dimension.id, x: l.x, y: l.y, z: l.z });
  }
  if (type === TV) {
    const k = posKey(ev.block.dimension.id, ev.block.location);
    const links = loadLinks();
    delete links[k];
    saveLinks(links);
    for (const w of [...watchers.values()]) if (w.tvKey === k) stopWatching(w.player, false);
  }
});

// ---------- titta ----------

function setTv(tv, on) {
  try {
    const b = world.getDimension(tv.dim).getBlock(tv);
    if (b?.typeId === TV) b.setPermutation(b.permutation.withState("algot:on", on));
  } catch (e) {
    console.warn(`cameras: setTv ${e}`);
  }
}

// Sätt kameran vid w.eye, vriden w.pan grader (positivt = åt höger) från kamerans grundriktning.
function aimCamera(player, w) {
  const a = (w.pan * Math.PI) / 180;
  const dx = w.dir.x * Math.cos(a) - w.dir.z * Math.sin(a);
  const dz = w.dir.x * Math.sin(a) + w.dir.z * Math.cos(a);
  const look = { x: w.eye.x + dx * 8, y: w.eye.y - 1.5, z: w.eye.z + dz * 8 };
  player.camera.setCamera("minecraft:free", { location: w.eye, facingLocation: look });
}

function saveHome(player, w) {
  if (w.home) return;
  const l = player.location;
  const r = player.getRotation();
  w.home = { dim: player.dimension.id, x: l.x, y: l.y, z: l.z, rx: r.x, ry: r.y };
  player.setDynamicProperty(HOME_KEY, JSON.stringify(w.home));
}

function goHome(player, home) {
  player.teleport(
    { x: home.x, y: home.y, z: home.z },
    { dimension: world.getDimension(home.dim), rotation: { x: home.rx, y: home.ry } },
  );
  player.setDynamicProperty(HOME_KEY, undefined);
}

// Visa kamera nummer w.idx (räknas runt) i spelarens vy.
function showCamera(player, w) {
  const cams = loadLinks()[w.tvKey] ?? [];
  if (cams.length === 0) {
    say(player, "algot.cam.not_linked");
    stopWatching(player, false);
    return;
  }
  w.idx = ((w.idx % cams.length) + cams.length) % cams.length;
  const cam = cams[w.idx];
  const dir = DIRS[cam.dir] ?? DIRS.north;
  w.cam = cam;
  w.dir = dir;
  const eye = { x: cam.x + 0.5 + dir.x * 0.6, y: cam.y + 0.65, z: cam.z + 0.5 + dir.z * 0.6 };
  w.eye = eye;
  w.pan = 0; // varje kamera börjar rakt fram
  const token = (w.token = (w.token ?? 0) + 1);

  const l = player.location;
  const far = cam.dim !== player.dimension.id || Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z) > NEAR;
  if (far) {
    saveHome(player, w);
    w.moved = true;
    applyEffects(w); // osynlig + skadeskyddad innan flytten
    w.eye = undefined; // A/D gör inget förrän flytten är klar
    player.teleport({ x: cam.x + 0.5, y: cam.y, z: cam.z + 0.5 }, { dimension: world.getDimension(cam.dim) });
    // Vänta lite så att världen runt kameran hinner laddas.
    system.runTimeout(() => {
      const cur = watchers.get(player.id);
      if (!cur || cur.token !== token) return;
      cur.eye = eye;
      arrive(player, cur, cams.length);
    }, 15);
  } else {
    arrive(player, w, cams.length);
  }
}

function arrive(player, w, count) {
  const b = world.getDimension(w.cam.dim).getBlock(w.cam);
  if (b && b.typeId !== CAMERA) {
    // Kameran är borta: ta bort kopplingen och gå vidare till nästa.
    removeCameraEverywhere(w.cam);
    say(player, "algot.cam.gone");
    w.idx = 0;
    showCamera(player, w);
    return;
  }
  aimCamera(player, w);
  say(player, "algot.cam.watching", [String(w.idx + 1), String(count)]);
}

function startWatching(player, tvBlock) {
  stopWatching(player, false);
  const tv = { dim: tvBlock.dimension.id, x: tvBlock.location.x, y: tvBlock.location.y, z: tvBlock.location.z };
  const w = { player, tv, tvKey: posKey(tv.dim, tv), idx: 0, held: false, vision: {}, end: system.currentTick + WATCH_TICKS };
  watchers.set(player.id, w);
  try {
    player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, false);
  } catch (e) {
    console.warn(`cameras: kunde inte låsa rörelse ${e}`);
  }
  setTv(tv, true);
  player.playSound("random.click");
  showCamera(player, w);
}

// Mörkersyn och vattensyn medan man tittar (+ skydd om spelaren flyttats). Vi tar bara bort det vi själva la till.
function applyEffects(w) {
  for (const fx of EFFECTS) {
    if (fx.safe && !w.moved) continue;
    const e = w.player.getEffect(fx.id);
    if (!(fx.id in w.vision)) w.vision[fx.id] = !e; // true = vi la till den (spelaren hade den inte själv)
    if (!w.vision[fx.id]) continue;
    if (!e || e.duration < 300) w.player.addEffect(fx.id, 400, { amplifier: fx.amp, showParticles: false });
  }
}

// W (framåt, styrspaken framåt på plattan) byter till nästa kamera. A/D vrider kameran.
let loggedInput = false;
system.runInterval(() => {
  const tick = system.currentTick;
  for (const w of [...watchers.values()]) {
    try {
      if (tick % 5 === 0) applyEffects(w);
      if (!w.eye) continue; // flytten pågår
      const v = w.player.inputInfo.getMovementVector();
      if (Math.abs(v.x) > 0.3 && Math.abs(v.x) > Math.abs(v.y)) {
        w.pan = Math.max(-PAN_MAX, Math.min(PAN_MAX, w.pan + Math.sign(v.x) * PAN_SPEED));
        w.end = tick + WATCH_TICKS;
        aimCamera(w.player, w);
        continue;
      }
      if (v.y < 0.3) {
        w.held = false;
        continue;
      }
      if (w.held || v.y < 0.5) continue;
      w.held = true;
      if (!loggedInput) {
        loggedInput = true;
        console.warn(`cameras: rörelseinmatning syns under låsning (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
      }
      w.idx += 1;
      w.end = tick + WATCH_TICKS; // förläng tiden när man byter
      w.eye = undefined; // blockera A/D tills nästa kamera är på plats
      showCamera(w.player, w);
      w.player.playSound("random.click");
    } catch (e) {
      console.warn(`cameras: ${e}`);
    }
  }
}, 1);

function stopWatching(player, message = true) {
  const w = watchers.get(player.id);
  if (!w) return;
  watchers.delete(player.id);
  try {
    player.camera.clear();
    player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, true);
  } catch (e) {
    console.warn(`cameras: stopWatching ${e}`);
  }
  if (w.home) {
    try {
      goHome(player, w.home);
    } catch (e) {
      console.warn(`cameras: kunde inte flytta hem ${e}`);
    }
  }
  for (const id of Object.keys(w.vision)) {
    try {
      if (w.vision[id]) player.removeEffect(id);
    } catch {
      /* spelaren kan vara borta */
    }
  }
  // TV:n släcks när ingen tittar längre.
  if (![...watchers.values()].some((o) => o.tvKey === w.tvKey)) setTv(w.tv, false);
  if (message) say(player, "algot.cam.ended");
}

// ---------- klick ----------

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const type = ev.block.typeId;
  if (type !== CAMERA && type !== TV) return;
  const hasCard = ev.itemStack?.typeId === CARD;
  const player = ev.player;
  const block = ev.block;
  const sneaking = player.isSneaking;

  if (type === CAMERA) {
    if (!hasCard || sneaking) return;
    ev.cancel = true;
    if (!ev.isFirstEvent) return;
    system.run(() => selectCamera(player, block));
    return;
  }

  // TV:n
  if (sneaking && !hasCard) return; // vanlig placering mot TV:n
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  system.run(() => {
    try {
      const key = posKey(block.dimension.id, block.location);
      if (sneaking && hasCard) {
        const links = loadLinks();
        delete links[key];
        saveLinks(links);
        say(player, "algot.cam.unlinked");
        return;
      }
      if (watchers.has(player.id)) return;
      if (!hasCard) {
        say(player, "algot.cam.need_card");
        player.playSound("note.bass");
        return;
      }
      if (selected.has(player.id)) {
        linkCamera(player, block);
        return;
      }
      if ((loadLinks()[key] ?? []).length === 0) {
        say(player, "algot.cam.not_linked");
        return;
      }
      startWatching(player, block);
    } catch (e) {
      console.warn(`cameras: fel ${e}`);
      stopWatching(player, false);
    }
  });
});

// Avsluta: tiden går ut, smyg, eller spelaren lämnar.
system.runInterval(() => {
  for (const w of [...watchers.values()]) {
    if (system.currentTick >= w.end || !w.player.isValid) stopWatching(w.player);
  }
}, 5);

try {
  world.afterEvents.playerButtonInput.subscribe((ev) => {
    if (ev.button === InputButton.Sneak && ev.newButtonState === ButtonState.Pressed) stopWatching(ev.player);
  });
} catch (e) {
  console.warn(`cameras: ingen knapp-händelse ${e}`);
}

world.afterEvents.playerLeave.subscribe((ev) => {
  watchers.delete(ev.playerId);
  selected.delete(ev.playerId);
});

// Om spelaren försvann medan hen tittade (flyttad till en kamera): flytta hem och släpp låsningen.
world.afterEvents.playerSpawn.subscribe(({ player }) => {
  try {
    player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, true);
    player.camera.clear();
    const raw = player.getDynamicProperty(HOME_KEY);
    if (raw && !watchers.has(player.id)) {
      goHome(player, JSON.parse(raw));
      for (const fx of EFFECTS) if (fx.safe) player.removeEffect(fx.id);
    }
  } catch {
    /* ignoreras */
  }
});
