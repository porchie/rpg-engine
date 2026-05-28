## How Status' are handled

For each status we want applied, ideally, the HitPipeline should catch that. This means that any "modifiers" to status applicators should also go through this pipeline.

The same goes for buffs/debuffs

The main issue we face is that there are some "explicit" checks for status' (such as Tired or Stun). Should we have these placed else where? (well the relevant effects are in the same area, so no?)



yea