export interface AssetDefinition {
  key: string;
  url: string;
}

export const ASSET_MANIFEST: AssetDefinition[] = [
  { key: 'clearing_bg', url: './assets/clearing_bg.jpg' },
  { key: 'prologue_storm', url: './assets/prologue_storm.jpg' },
  { key: 'concept_art', url: './assets/concept_art.jpg' },
  { key: 'acorn_idle', url: './assets/acorn_idle.png' },
  { key: 'sparrow_ground', url: './assets/sparrow_ground.png' },
  { key: 'mounted_flight', url: './assets/mounted_flight.png' },
  { key: 'leaf_tent', url: './assets/leaf_tent.png' },
  { key: 'berry_bush', url: './assets/berry_bush.png' },
  { key: 'seed_grass', url: './assets/seed_grass.png' },
  { key: 'fallen_stick', url: './assets/fallen_stick.png' },
  { key: 'oak_leaf', url: './assets/oak_leaf.png' },
  { key: 'mushroom_log', url: './assets/mushroom_log.png' },
  { key: 'forest_fern', url: './assets/forest_fern.png' },

  // Expanded world zones (3x3 grid around the home clearing)
  { key: 'zone_lake', url: './assets/zone_lake.jpg' },
  { key: 'zone_boot', url: './assets/zone_boot.jpg' },
  { key: 'zone_post', url: './assets/zone_post.jpg' },
  { key: 'zone_meadow_a', url: './assets/zone_meadow_a.jpg' },
  { key: 'zone_meadow_b', url: './assets/zone_meadow_b.jpg' },

  // Paper-collage map overlay
  { key: 'map_kraft', url: './assets/map_kraft.jpg' },
  { key: 'map_tree', url: './assets/map_tree.png' },
  { key: 'map_home', url: './assets/map_home.png' },
  { key: 'map_boot', url: './assets/map_boot.png' },
  { key: 'map_wagon', url: './assets/map_wagon.png' },
  { key: 'map_compass', url: './assets/map_compass.png' },
  { key: 'map_lake', url: './assets/map_lake.png' },

  // Fellow acorn adventurers & village neighbors
  { key: 'npc_claud', url: './assets/npc_claud.png' },
  { key: 'npc_florin', url: './assets/npc_florin.png' },
  { key: 'npc_chrysanthemum', url: './assets/npc_chrysanthemum.png' },
  { key: 'npc_cliff', url: './assets/npc_cliff.png' },
  { key: 'npc_sweetpea', url: './assets/npc_sweetpea.png' },
  { key: 'npc_poppyseed', url: './assets/npc_poppyseed.png' },
  { key: 'npc_chestnut', url: './assets/npc_chestnut.png' },
  { key: 'npc_thorne', url: './assets/npc_thorne.png' },
  { key: 'npc_cicada', url: './assets/npc_cicada.png' },
  { key: 'npc_twig', url: './assets/npc_twig.png' },
  { key: 'sweetpea_wagon', url: './assets/sweetpea_wagon.png' },
  { key: 'post_sign', url: './assets/post_sign.png' },
  { key: 'pet_mouse', url: './assets/pet_mouse.png' },

  // Chapter 1 materials & crafted items
  { key: 'grass_tuft', url: './assets/grass_tuft.png' },
  { key: 'stone_cluster', url: './assets/stone_cluster.png' },
  { key: 'pinecone', url: './assets/pinecone.png' },
  { key: 'pine_needles', url: './assets/pine_needles.png' },
  { key: 'storage_box', url: './assets/storage_box.png' },
  { key: 'rough_cloth', url: './assets/rough_cloth.png' },
  { key: 'rough_blanket', url: './assets/rough_blanket.png' },
  { key: 'sleeping_bag', url: './assets/sleeping_bag.png' },

  // Enterable interiors
  { key: 'tent_interior_bg', url: './assets/tent_interior_bg.jpg' },
  { key: 'boot_interior_bg', url: './assets/boot_interior_bg.jpg' },
  { key: 'house_interior_bg', url: './assets/house_interior_bg.jpg' },

  // Chapter 2 & 3 tools, furniture, clothes, cooking, and structures
  { key: 'flimsy_axe', url: './assets/flimsy_axe.png' },
  { key: 'flimsy_shovel', url: './assets/flimsy_shovel.png' },
  { key: 'flimsy_door', url: './assets/flimsy_door.png' },
  { key: 'campfire', url: './assets/campfire.png' },
  { key: 'grilled_mushroom', url: './assets/grilled_mushroom.png' },
  { key: 'big_box', url: './assets/big_box.png' },
  { key: 'mailbox', url: './assets/mailbox.png' },
  { key: 'warm_cloak', url: './assets/warm_cloak.png' },
  { key: 'berry_stew', url: './assets/berry_stew.png' },

  // Villager cottages
  { key: 'house_florin', url: './assets/house_florin.png' },
  { key: 'house_poppyseed', url: './assets/house_poppyseed.png' },
  { key: 'house_thorne', url: './assets/house_thorne.png' }
];
