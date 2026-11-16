// Copies the sprites the game uses from the Ninja Adventure Asset Pack (CC0, Pixel-boy & AAA)
// into public/art with short names. Recolouring per world happens at runtime (game/engine/art.ts).
// Run: node scripts/copy-art.mts   (expects the unzipped pack in assets-src/ninja/)

import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const SRC = join("assets-src", "ninja", "Ninja Adventure - Asset Pack");
const OUT = join("public", "art");

const files: Record<string, string> = {
  // terrain
  "tiles/floor.png": "Backgrounds/Tilesets/TilesetFloor.png",
  "tiles/floor-detail.png": "Backgrounds/Tilesets/TilesetFloorDetail.png",
  "tiles/water.png": "Backgrounds/Tilesets/TilesetWater.png",
  "tiles/nature.png": "Backgrounds/Tilesets/TilesetNature.png",
  "tiles/house.png": "Backgrounds/Tilesets/TilesetHouse.png",
  "tiles/relief.png": "Backgrounds/Tilesets/TilesetRelief.png",
  "tiles/element.png": "Backgrounds/Tilesets/TilesetElement.png",
  "tiles/camp.png": "Backgrounds/Tilesets/tileset_camp.png",
  "tiles/towers.png": "Backgrounds/Tilesets/TilesetTowers.png",
  "tiles/dungeon.png": "Backgrounds/Tilesets/TilesetDungeon.png",
  "tiles/desert.png": "Backgrounds/Tilesets/TilesetDesert.png",
  "tiles/interior.png": "Backgrounds/Tilesets/Interior/TilesetInterior.png",
  "tiles/interior-floor.png": "Backgrounds/Tilesets/Interior/TilesetInteriorFloor.png",
  "tiles/interior-wall.png": "Backgrounds/Tilesets/Interior/TilesetWallSimple.png",
  "tiles/interior-elements.png": "Backgrounds/Tilesets/Interior/Elements.png",
  "tiles/boat.png": "Backgrounds/Vehicles/Boat.png",
  "tiles/sail.png": "Backgrounds/Vehicles/Sail.png",
  // creatures
  "mob/lizard.png": "Actor/Monster/Lizard/Lizard.png",
  "mob/beast.png": "Actor/Monster/Racoon/SpriteSheet.png",
  "mob/dragon.png": "Actor/Monster/Dragon/SpriteSheet.png",
  "mob/fish.png": "Actor/Monster/Fish/SpriteSheet.png",
  "mob/bat.png": "Actor/Monster/BlueBat/SpriteSheet.png",
  "mob/spider.png": "Actor/Monster/SpiderRed/SpriteSheet.png",
  "mob/flam.png": "Actor/Monster/Flam/SpriteSheet.png",
  "mob/snake.png": "Actor/Monster/Snake/Snake.png",
  "mob/slime.png": "Actor/Monster/Slime/Slime.png",
  "mob/spirit.png": "Actor/Monster/Spirit/SpriteSheet.png",
  "mob/mushroom.png": "Actor/Monster/Mushroom/mushroom.png",
  "mob/thief.png": "Actor/Character/MaskRacoon/SpriteSheet.png",
  "mob/cat.png": "Actor/Animal/Cat/SpriteSheet.png",
  "mob/dog.png": "Actor/Animal/Dog/SpriteSheet.png",
  "mob/chicken.png": "Actor/Animal/Chicken/SpriteSheetWhite.png",
  "mob/owl.png": "Actor/Monster/Owl/Owl.png",
  "mob/parrot.png": "Actor/Animal/Parrot/SpriteSheetBlue.png",
  // racing arenas and the World 5 adventure
  "mob/zombie.png": "Actor/Character/DemonGreen/SpriteSheet.png",
  "mob/skeleton.png": "Actor/Character/Skeleton/SpriteSheet.png",
  "mob/knight.png": "Actor/Character/Knight/SpriteSheet.png",
  "mob/gladiator.png": "Actor/Character/GladiatorBlue/SpriteSheet.png",
  "mob/boar.png": "Actor/Animal/WildBoar/SpriteSheet.png",
  "mob/horse-side.png": "Actor/Animal/Horse/SpriteSheetBrownSide.png",
  "mob/horse-front.png": "Actor/Animal/Horse/SpriteSheetBrown.png",
  // World 7's hunting grounds (all face right in the pack)
  // World 10's farm (both face right in the pack)
  "mob/cow.png": "Actor/Animal/Cow/SpriteSheetWhiteSide.png",
  "mob/pig.png": "Actor/Animal/Pig/SpriteSheetPink.png",
  "mob/fox.png": "Actor/Animal/Racoon/SpriteSheet.png",
  "mob/wolf.png": "Actor/Animal/Hyena/SpriteSheet.png",
  "mob/lion.png": "Actor/Animal/Lion/SpriteSheetYellowSide.png",
  "fx/flag-red.png": "Backgrounds/Animated/Flag/FlagRed16x16.png",
  "fx/flag-blue.png": "Backgrounds/Animated/Flag/FlagBlue16x16.png",
  "fx/flag-yellow.png": "Backgrounds/Animated/Flag/FlagYellow16x16.png",
  // big portraits for the pet-care and healing activities
  "faces/dog.png": "Actor/Animal/Dog/Faceset.png",
  "faces/cat.png": "Actor/Animal/Cat/Faceset.png",
  "faces/owl.png": "Actor/Monster/Owl/Faceset.png",
  "faces/parrot.png": "Actor/Animal/Parrot/FacesetBlue.png",
  "faces/racoon.png": "Actor/Monster/Racoon/Faceset.png",
  // weapons held in hand
  "gear/sword.png": "Items/Weapons/Sword/SpriteInHand.png",
  "gear/sword2.png": "Items/Weapons/BigSword/SpriteInHand.png",
  "gear/bow.png": "Items/Weapons/Bow/Sprite.png",
  "gear/wand.png": "Items/Weapons/MagicWand/SpriteInHand.png",
  "gear/arrow.png": "Items/Weapons/Bow/Arrow.png",
  // fx
  "fx/slash.png": "FX/Slash/SpriteSheetArc.png",
  "fx/fireball.png": "FX/Projectile/Fireball.png",
  "fx/energy.png": "FX/Projectile/EnergyBall.png",
  "fx/cannon.png": "FX/Projectile/CanonBall.png",
  "fx/thunder.png": "FX/Elemental/Thunder/SpriteSheet.png",
  "fx/smoke.png": "FX/Elemental/Explosion/SpriteSheet.png",
  "fx/snow.png": "FX/Particle/Snow.png",
  "fx/leaf.png": "FX/Particle/Leaf.png",
  "fx/leaf-pink.png": "FX/Particle/LeafPink.png",
  "fx/rain.png": "FX/Particle/Rain.png",
  "fx/spark.png": "FX/Particle/Spark.png",
  "fx/fire.png": "FX/Particle/Fire.png",
  // item icons
  "items/key-gold.png": "Items/Treasure/GoldKey.png",
  "items/key-silver.png": "Items/Treasure/SilverKey.png",
  "items/chest.png": "Items/Treasure/LittleTreasureChest.png",
  "items/coin.png": "Items/Treasure/GoldCoin.png",
  "items/cup.png": "Items/Treasure/GoldCup.png",
  "items/letter.png": "Items/Other/Letter.png",
  "items/letter2.png": "Items/Other/Letter2.png",
  "items/stamp.png": "Items/Other/Stamp.png",
  "items/book.png": "Items/Object/Book.png",
  "items/bag.png": "Items/Object/Bag.png",
  "items/hourglass.png": "Items/Object/Hourglass.png",
  "items/flute.png": "Items/Object/PanFlute.png",
  "items/gourd.png": "Items/Object/Gourd.png",
  "items/dice.png": "Items/Object/Dice 6.png",
  "items/scroll.png": "Items/Scroll/Scroll.png",
  "items/scroll-empty.png": "Items/Scroll/ScrollEmpty.png",
  "items/hammer.png": "Items/Tool/Hammer.png",
  "items/shovel.png": "Items/Tool/Shovel.png",
  "items/watering-can.png": "Items/Tool/WateringCan.png",
  "items/pickaxe.png": "Items/Tool/Pickaxe.png",
  "items/axe.png": "Items/Tool/Axe.png",
  "items/sickle.png": "Items/Tool/Sickle.png",
  "items/hoe.png": "Items/Tool/Hoe.png",
  "items/copper.png": "Items/Resource/BarCopper.png",
  "items/iron.png": "Items/Resource/BarIron.png",
  "items/gold-bar.png": "Items/Resource/BarGold.png",
  "items/branch.png": "Items/Resource/Branch.png",
  "items/feather.png": "Items/Resource/feather.png",
  "items/gem-green.png": "Items/Resource/GemGreen.png",
  "items/gem-red.png": "Items/Resource/GemRed.png",
  "items/gem-yellow.png": "Items/Resource/GemYellow.png",
  "items/gem-purple.png": "Items/Resource/GemPurple.png",
  "items/rock.png": "Items/Resource/Rock.png",
  "items/water.png": "Items/Resource/Water.png",
  "items/grass.png": "Items/Resource/Grass.png",
  "items/heart-potion.png": "Items/Potion/LifePot.png",
  "items/water-pot.png": "Items/Potion/WaterPot.png",
  "items/milk.png": "Items/Potion/MilkPot.png",
  "items/empty-pot.png": "Items/Potion/EmptyPot.png",
  "items/medipack.png": "Items/Potion/Medipack.png",
  "items/heart.png": "Items/Potion/Heart.png",
  "items/fish.png": "Items/Food/Fish.png",
  "items/honey.png": "Items/Food/Honey.png",
  "items/seed.png": "Items/Food/SeedBig1.png",
  "items/seed2.png": "Items/Food/SeedBig2.png",
  "items/seed3.png": "Items/Food/SeedBig3.png",
  "items/nut.png": "Items/Food/Nut.png",
  "items/tea.png": "Items/Food/TeaLeaf.png",
  "items/onigiri.png": "Items/Food/Onigiri.png",
  "items/noodle.png": "Items/Food/Noodle.png",
  "items/cookie.png": "Items/Food/FortuneCookie.png",
  "items/meat.png": "Items/Food/Meat.png",
  "items/bomb.png": "Items/Projectile/Bomb.png",
  // ui
  "ui/emotes.png": "Ui/Emote/emote1.png",
};
for (let i = 1; i <= 30; i++) files[`ui/emote${i}.png`] = `Ui/Emote/emote${i}.png`;

let n = 0;
for (const [out, src] of Object.entries(files)) {
  const from = join(SRC, src);
  if (!existsSync(from)) {
    console.warn("missing:", src);
    continue;
  }
  const to = join(OUT, out);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  n++;
}
console.log(`copied ${n} files to ${OUT}`);
