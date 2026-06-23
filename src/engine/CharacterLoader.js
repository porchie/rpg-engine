// src/engine/CharacterLoader.js
// Browser-compatible -- uses fetch instead of readFileSync

import { attackRegistry } from "../data/attacks.js";
import { Character }      from "./Character.js";

let _charData = null;

async function getCharData() {
  if (_charData) return _charData;
  const res = await fetch('./data/characters.json');
  _charData = await res.json();
  return _charData;
}

function resolveAttack(key) {
  const attack = attackRegistry[key];
  if (!attack) throw new Error(`[CharacterLoader] Unknown attack: "${key}"`);
  return { ...attack };
}

export async function loadCharacter(idOrConfig, extraOverrides = {}) {
  const id        = typeof idOrConfig === "string" ? idOrConfig : idOrConfig.id;
  const overrides = typeof idOrConfig === "object"  ? (idOrConfig.overrides ?? {}) : {};
  const merged    = { ...overrides, ...extraOverrides };

  const allData = await getCharData();
  const data    = allData[id];
  if (!data) throw new Error(`[CharacterLoader] Unknown character: "${id}"`);

  const charData    = { ...data, ...merged };
  const basicAttacks = (charData.basicAttacks ?? []).map(key => {
    const attack = resolveAttack(key);
    if (attack.cooldown) attack.currentCd = 0;
    return attack;
  });
  const skills       = (charData.skills ?? []).map(entry => {
    const key        = typeof entry === "string" ? entry : entry.id;
    const cdOverride = typeof entry === "object"  ? entry.cooldown : undefined;
    const attack     = resolveAttack(key);
    return { ...attack, cooldown: cdOverride ?? attack.cooldown ?? 0, currentCd: 0 };
  });

  let special = null;
  if (charData.special) {
    const { id: specialId, trigger, cooldown: cdOverride, ...specialOverrides } = charData.special;
    const attack = resolveAttack(specialId);
    special = { ...attack, ...specialOverrides, trigger, cooldown: cdOverride ?? attack.cooldown ?? 0, currentCd: 0 };
  }

  return new Character({
    name: charData.name, level: extraOverrides.level ?? charData.level ?? 1,
    stats: charData.stats, crit: charData.crit,
    typeResists: charData.typeResists ?? {},
    tagResists:  charData.tagResists  ?? {},
    passive: charData.passive ?? null,
    row:     charData.row     ?? "front",
    basicAttacks, skills, special,
  });
}

export async function loadTeam(entries) {
  return Promise.all(entries.map(e => loadCharacter(e)));
}

export async function listCharacters() {
  const data = await getCharData();
  return Object.keys(data);
}

export async function getCharacterMeta(id) {
  const data  = await getCharData();
  return data[id] ?? null;
}