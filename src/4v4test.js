// src/test.js
// 4v4 sim using the data loader — no more hardcoded character data

import { loadTeam }   from "./engine/CharacterLoader.js";
import { TurnEngine } from "./engine/TurnEngine.js";

// Team 1: Monk (front), Rogue + Wizard + Swordsman (back)
const playerTeam = loadTeam(["rogue", "monk", "wizard", "swordsman"]);

// Team 2: Voidpest (front), Voidreaver + Voidcreep + Voidseeker (back)
const enemyTeam = loadTeam(["voidpest", "voidreaver", "elf", "voidseeker"]);

const gameState = { fieldEffects: [] };
const engine    = new TurnEngine(playerTeam, enemyTeam, gameState);

engine.run(30);