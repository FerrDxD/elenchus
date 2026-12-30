// Lightweight index (id/group/order only) for the menu screen, so first paint
// does not pay for the full level definitions (test cases, positions).
// Regenerate when levels are added/renamed; src/data/levels.ts stays the source of truth for play.
export interface LevelIndexEntry { id: string; group: string; order: number }
export const levelIndex: LevelIndexEntry[] = [
  {
    "id": "t_wire",
    "group": "Tutorial",
    "order": 1
  },
  {
    "id": "t_and",
    "group": "Tutorial",
    "order": 2
  },
  {
    "id": "t_or",
    "group": "Tutorial",
    "order": 3
  },
  {
    "id": "t_not",
    "group": "Tutorial",
    "order": 4
  },
  {
    "id": "t_xor",
    "group": "Tutorial",
    "order": 5
  },
  {
    "id": "t_nand",
    "group": "Tutorial",
    "order": 6
  },
  {
    "id": "t_nor",
    "group": "Tutorial",
    "order": 7
  },
  {
    "id": "t_xnor",
    "group": "Tutorial",
    "order": 8
  },
  {
    "id": "gd_0",
    "group": "Gerbang Dasar",
    "order": 1
  },
  {
    "id": "gd_1",
    "group": "Gerbang Dasar",
    "order": 2
  },
  {
    "id": "gd_2",
    "group": "Gerbang Dasar",
    "order": 3
  },
  {
    "id": "gd_3",
    "group": "Gerbang Dasar",
    "order": 4
  },
  {
    "id": "gd_4",
    "group": "Gerbang Dasar",
    "order": 5
  },
  {
    "id": "gd_5",
    "group": "Gerbang Dasar",
    "order": 6
  },
  {
    "id": "gd_6",
    "group": "Gerbang Dasar",
    "order": 7
  },
  {
    "id": "gd_7",
    "group": "Gerbang Dasar",
    "order": 8
  },
  {
    "id": "gd_8",
    "group": "Gerbang Dasar",
    "order": 9
  },
  {
    "id": "gd_9",
    "group": "Gerbang Dasar",
    "order": 10
  },
  {
    "id": "gd_10",
    "group": "Gerbang Dasar",
    "order": 11
  },
  {
    "id": "gd_11",
    "group": "Gerbang Dasar",
    "order": 12
  },
  {
    "id": "gd_12",
    "group": "Gerbang Dasar",
    "order": 13
  },
  {
    "id": "gd_13",
    "group": "Gerbang Dasar",
    "order": 14
  },
  {
    "id": "gd_14",
    "group": "Gerbang Dasar",
    "order": 15
  },
  {
    "id": "gd_15",
    "group": "Gerbang Dasar",
    "order": 16
  },
  {
    "id": "gd_16",
    "group": "Gerbang Dasar",
    "order": 17
  },
  {
    "id": "gd_17",
    "group": "Gerbang Dasar",
    "order": 18
  },
  {
    "id": "gd_18",
    "group": "Gerbang Dasar",
    "order": 19
  },
  {
    "id": "gd_19",
    "group": "Gerbang Dasar",
    "order": 20
  },
  {
    "id": "gd_20",
    "group": "Gerbang Dasar",
    "order": 21
  },
  {
    "id": "gd_21",
    "group": "Gerbang Dasar",
    "order": 22
  },
  {
    "id": "gd_22",
    "group": "Gerbang Dasar",
    "order": 23
  },
  {
    "id": "gd_23",
    "group": "Gerbang Dasar",
    "order": 24
  },
  {
    "id": "gd_24",
    "group": "Gerbang Dasar",
    "order": 25
  },
  {
    "id": "gd_25",
    "group": "Gerbang Dasar",
    "order": 26
  },
  {
    "id": "gd_26",
    "group": "Gerbang Dasar",
    "order": 27
  },
  {
    "id": "gd_27",
    "group": "Gerbang Dasar",
    "order": 28
  },
  {
    "id": "gd_28",
    "group": "Gerbang Dasar",
    "order": 29
  },
  {
    "id": "gd_29",
    "group": "Gerbang Dasar",
    "order": 30
  },
  {
    "id": "gd_30",
    "group": "Gerbang Dasar",
    "order": 31
  },
  {
    "id": "gd_31",
    "group": "Gerbang Dasar",
    "order": 32
  },
  {
    "id": "gd_32",
    "group": "Gerbang Dasar",
    "order": 33
  },
  {
    "id": "gd_33",
    "group": "Gerbang Dasar",
    "order": 34
  },
  {
    "id": "gd_34",
    "group": "Gerbang Dasar",
    "order": 35
  },
  {
    "id": "gd_35",
    "group": "Gerbang Dasar",
    "order": 36
  },
  {
    "id": "gd_36",
    "group": "Gerbang Dasar",
    "order": 37
  },
  {
    "id": "gd_37",
    "group": "Gerbang Dasar",
    "order": 38
  },
  {
    "id": "gd_38",
    "group": "Gerbang Dasar",
    "order": 39
  },
  {
    "id": "gd_39",
    "group": "Gerbang Dasar",
    "order": 40
  },
  {
    "id": "gd_40",
    "group": "Gerbang Dasar",
    "order": 41
  },
  {
    "id": "gd_41",
    "group": "Gerbang Dasar",
    "order": 42
  },
  {
    "id": "gd_42",
    "group": "Gerbang Dasar",
    "order": 43
  },
  {
    "id": "gd_43",
    "group": "Gerbang Dasar",
    "order": 44
  },
  {
    "id": "gd_44",
    "group": "Gerbang Dasar",
    "order": 45
  },
  {
    "id": "gd_45",
    "group": "Gerbang Dasar",
    "order": 46
  },
  {
    "id": "gd_46",
    "group": "Gerbang Dasar",
    "order": 47
  },
  {
    "id": "gd_47",
    "group": "Gerbang Dasar",
    "order": 48
  },
  {
    "id": "gd_extra_1",
    "group": "Gerbang Dasar",
    "order": 49
  },
  {
    "id": "gd_extra_2",
    "group": "Gerbang Dasar",
    "order": 50
  },
  {
    "id": "l3",
    "group": "Kombinasi Logika",
    "order": 1
  },
  {
    "id": "kl_0",
    "group": "Kombinasi Logika",
    "order": 2
  },
  {
    "id": "kl_1",
    "group": "Kombinasi Logika",
    "order": 3
  },
  {
    "id": "kl_2",
    "group": "Kombinasi Logika",
    "order": 4
  },
  {
    "id": "kl_3",
    "group": "Kombinasi Logika",
    "order": 5
  },
  {
    "id": "kl_4",
    "group": "Kombinasi Logika",
    "order": 6
  },
  {
    "id": "kl_5",
    "group": "Kombinasi Logika",
    "order": 7
  },
  {
    "id": "kl_6",
    "group": "Kombinasi Logika",
    "order": 8
  },
  {
    "id": "kl_7",
    "group": "Kombinasi Logika",
    "order": 9
  },
  {
    "id": "kl_8",
    "group": "Kombinasi Logika",
    "order": 10
  },
  {
    "id": "kl_9",
    "group": "Kombinasi Logika",
    "order": 11
  },
  {
    "id": "kl_10",
    "group": "Kombinasi Logika",
    "order": 12
  },
  {
    "id": "kl_11",
    "group": "Kombinasi Logika",
    "order": 13
  },
  {
    "id": "kl_12",
    "group": "Kombinasi Logika",
    "order": 14
  },
  {
    "id": "kl_13",
    "group": "Kombinasi Logika",
    "order": 15
  },
  {
    "id": "kl_14",
    "group": "Kombinasi Logika",
    "order": 16
  },
  {
    "id": "kl_15",
    "group": "Kombinasi Logika",
    "order": 17
  },
  {
    "id": "kl_16",
    "group": "Kombinasi Logika",
    "order": 18
  },
  {
    "id": "kl_17",
    "group": "Kombinasi Logika",
    "order": 19
  },
  {
    "id": "kl_18",
    "group": "Kombinasi Logika",
    "order": 20
  }
];
