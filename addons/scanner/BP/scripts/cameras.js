import { world, system, InputPermissionCategory, InputButton, ButtonState } from "@minecraft/server";

// Övervakningskamera (algot:security_camera) + TV (algot:tv) + nyckelkort (algot:keycard).
// Högerklick på TV:n med ett nyckelkort startar filmen: TV:n tänds och spelaren ser världen
// från närmaste kamera (inom RANGE block) i WATCH_TICKS. Smyg avbryter. Utan kort: "Du behöver ett kort".

const CAMERA = "algot:security_camera";
const TV = "algot:tv";
const CARD = "algot:keycard";
const RANGE = 64;
const WATCH_TICKS = 20 * 20;
const KEY = "scanner:cameras";

// Kamerans lins pekar åt blockets cardinal_direction (samma håll som modellen).
const DIRS = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  east: { x: 1, z: 0 },
  west: { x: -1, z: 0 },
};

const watchers = new Map(); // playerId -> { player, tvKey, tv: {dim,x,y,z}, end }

function posKey(dimId, l) {
  return `${dimId}|${l.x}|${l.y}|${l.z}`;
}

function loadCams() {
  try {
    return JSON.parse(world.getDynamicProperty(KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveCams(c) {
  world.setDynamicProperty(KEY, JSON.stringify(c));
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId !== CAMERA) return;
  const cams = loadCams();
  const l = ev.block.location;
  cams[posKey(ev.block.dimension.id, l)] = { dim: ev.block.dimension.id, x: l.x, y: l.y, z: l.z };
  saveCams(cams);
});

world.afterEvents.playerBreakBlock.subscribe((ev) => {
  if (ev.brokenBlockPermutation.type.id === CAMERA) {
    const cams = loadCams();
    delete cams[posKey(ev.block.dimension.id, ev.block.location)];
    saveCams(cams);
  }
  if (ev.brokenBlockPermutation.type.id === TV) {
    const k = posKey(ev.block.dimension.id, ev.block.location);
    for (const w of [...watchers.values()]) if (w.tvKey === k) stopWatching(w.player, false);
  }
});

// Alla kameror inom RANGE från `from`, närmast först (samma ordning varje gång).
function listCameras(dimId, from) {
  const out = [];
  for (const c of Object.values(loadCams())) {
    if (c.dim !== dimId) continue;
    const d = (c.x - from.x) ** 2 + (c.y - from.y) ** 2 + (c.z - from.z) ** 2;
    if (d > RANGE * RANGE) continue;
    const b = world.getDimension(c.dim).getBlock(c);
    if (b?.typeId !== CAMERA) continue; // saknas (borta eller ej laddad)
    out.push({ b, d, k: posKey(c.dim, c) });
  }
  out.sort((a, b) => a.d - b.d || (a.k < b.k ? -1 : 1));
  return out.map((o) => o.b);
}

function setTv(tv, on) {
  try {
    const b = world.getDimension(tv.dim).getBlock(tv);
    if (b?.typeId === TV) b.setPermutation(b.permutation.withState("algot:on", on));
  } catch (e) {
    console.warn(`cameras: setTv ${e}`);
  }
}

// Visa kamera nummer w.idx (räknas runt) i spelarens vy.
function showCamera(player, w) {
  const cams = listCameras(w.tv.dim, w.tv);
  if (cams.length === 0) {
    player.onScreenDisplay.setActionBar({ translate: "algot.cam.no_camera" });
    stopWatching(player, false);
    return;
  }
  w.idx = ((w.idx % cams.length) + cams.length) % cams.length;
  const camBlock = cams[w.idx];
  const dir = DIRS[camBlock.permutation.getState("minecraft:cardinal_direction")] ?? DIRS.north;
  const c = camBlock.location;
  const eye = { x: c.x + 0.5 + dir.x * 0.6, y: c.y + 0.65, z: c.z + 0.5 + dir.z * 0.6 };
  const look = { x: eye.x + dir.x * 8, y: eye.y - 1.5, z: eye.z + dir.z * 8 };
  player.camera.setCamera("minecraft:free", { location: eye, facingLocation: look });
  player.onScreenDisplay.setActionBar({
    translate: "algot.cam.watching",
    with: [String(w.idx + 1), String(cams.length)],
  });
}

function startWatching(player, tvBlock) {
  stopWatching(player, false);
  const tv = { dim: tvBlock.dimension.id, x: tvBlock.location.x, y: tvBlock.location.y, z: tvBlock.location.z };
  const w = { player, tv, tvKey: posKey(tv.dim, tv), idx: 0, held: false, end: system.currentTick + WATCH_TICKS };
  showCamera(player, w);
  try {
    player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, false);
  } catch (e) {
    console.warn(`cameras: kunde inte låsa rörelse ${e}`);
  }
  setTv(tv, true);
  watchers.set(player.id, w);
  player.playSound("random.click");
}

// Pilar / styrspak / vänster-höger på plattan byter kamera: höger eller framåt = nästa, vänster eller bakåt = förra.
let loggedInput = false;
system.runInterval(() => {
  for (const w of [...watchers.values()]) {
    try {
      const v = w.player.inputInfo.getMovementVector();
      const big = Math.max(Math.abs(v.x), Math.abs(v.y));
      if (big < 0.3) {
        w.held = false;
        continue;
      }
      if (w.held || big < 0.5) continue;
      w.held = true;
      if (!loggedInput) {
        loggedInput = true;
        console.warn(`cameras: rörelseinmatning syns under låsning (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
      }
      const step = Math.abs(v.x) >= Math.abs(v.y) ? (v.x > 0 ? 1 : -1) : v.y > 0 ? 1 : -1;
      w.idx += step;
      w.end = system.currentTick + WATCH_TICKS; // förläng tiden när man byter
      showCamera(w.player, w);
      w.player.playSound("random.click");
    } catch (e) {
      console.warn(`cameras: byte av kamera ${e}`);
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
  // TV:n släcks när ingen tittar längre.
  if (![...watchers.values()].some((o) => o.tvKey === w.tvKey)) setTv(w.tv, false);
  if (message) player.onScreenDisplay.setActionBar({ translate: "algot.cam.ended" });
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block.typeId !== TV) return;
  if (ev.player.isSneaking) return;
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  const player = ev.player;
  const tv = ev.block;
  const hasCard = ev.itemStack?.typeId === CARD;
  system.run(() => {
    try {
      if (watchers.has(player.id) && !hasCard) return;
      if (!hasCard) {
        player.onScreenDisplay.setActionBar({ translate: "algot.cam.need_card" });
        player.playSound("note.bass");
        return;
      }
      if (listCameras(tv.dimension.id, tv.location).length === 0) {
        player.onScreenDisplay.setActionBar({ translate: "algot.cam.no_camera" });
        return;
      }
      startWatching(player, tv);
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
});

// Om servern startat om medan någon var låst: släpp rörelsen när spelaren kommer in.
world.afterEvents.playerSpawn.subscribe(({ player }) => {
  try {
    player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, true);
    player.camera.clear();
  } catch {
    /* ignoreras */
  }
});
