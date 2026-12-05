// Gemensamt för kanonen och kulsprutan, som är block: vrida blocket och skjuta en stråle från mynningen.

// Blocket kan bara vridas åt fyra håll (tillståndet algot:aim).
export function aimBlock(block, dir) {
  const aim = Math.abs(dir.x) > Math.abs(dir.z) ? (dir.x > 0 ? "east" : "west") : dir.z > 0 ? "south" : "north";
  if (block.permutation.getState("algot:aim") !== aim) block.setPermutation(block.permutation.withState("algot:aim", aim));
}

// Strålens start (strax utanför blocket, så att den inte träffar sig själv) och riktning mot en punkt.
export function muzzle(block, height, target) {
  const c = { x: block.location.x + 0.5, y: block.location.y + height, z: block.location.z + 0.5 };
  const d = { x: target.x - c.x, y: target.y - c.y, z: target.z - c.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
  return { from: { x: c.x + dir.x * 0.9, y: c.y + dir.y * 0.9, z: c.z + dir.z * 0.9 }, dir, distance: Math.max(0, len - 0.9) };
}

// Ritar spåret och returnerar det första levande som träffas före närmaste vägg.
export function shootRay(dim, from, dir, range, ignoreId) {
  let reach = range;
  const wall = dim.getBlockFromRay(from, dir, { maxDistance: range, includePassableBlocks: false });
  if (wall) {
    const w = wall.block.location;
    const f = wall.faceLocation;
    reach = Math.hypot(w.x + f.x - from.x, w.y + f.y - from.y, w.z + f.z - from.z);
  }
  const hit = dim
    .getEntitiesFromRay(from, dir, { maxDistance: reach })
    .find((h) => h.entity.id !== ignoreId && h.entity.getComponent("minecraft:health"));
  const end = hit ? hit.distance : reach;
  for (let t = 0.3; t < end; t += 2) {
    dim.spawnParticle("minecraft:basic_crit_particle", { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t });
  }
  return hit?.entity;
}
