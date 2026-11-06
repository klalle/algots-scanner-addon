// Handbok: ett föremål som öppnar en meny med en sida per sak, och som delas ut första gången en spelare går in i en värld.
// Kräver "@minecraft/server-ui" i BP:ns manifest. Texterna ligger i RP/texts/*.lang som ns.guide.<id>.title / .body.
import { world, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

const GUIDE_BOOK = "ns:guide_book";
const PAGES = ["page_a", "page_b"]; // id:n för dina sidor
const HANDBOOK_TAG = "ns_got_handbook";
const t = (key) => ({ translate: key });

function showMenu(player) {
  const form = new ActionFormData().title(t("ns.guide.title")).body(t("ns.guide.choose"));
  for (const id of PAGES) form.button(t(`ns.guide.${id}.title`));
  form.show(player).then((res) => {
    if (!res.canceled) showPage(player, PAGES[res.selection]);
  });
}

function showPage(player, id) {
  new ActionFormData()
    .title(t(`ns.guide.${id}.title`))
    .body(t(`ns.guide.${id}.body`))
    .button(t("ns.guide.back"))
    .show(player)
    .then((res) => {
      if (!res.canceled) showMenu(player);
    });
}

world.afterEvents.itemUse.subscribe((ev) => {
  if (ev.itemStack?.typeId === GUIDE_BOOK) showMenu(ev.source);
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn || player.hasTag(HANDBOOK_TAG)) return;
  player.addTag(HANDBOOK_TAG);
  const left = player.getComponent("minecraft:inventory").container.addItem(new ItemStack(GUIDE_BOOK, 1));
  if (left) player.dimension.spawnItem(left, player.location);
});