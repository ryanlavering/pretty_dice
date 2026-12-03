// Physics engine version stamp. Bump ENGINE_VERSION whenever a change alters the statistics of a throw (solver, colliders, walls, rest handling, friction, damping, drop/throw model), so a per-die calibration (src/oddball-tuned.js, tools/oddball/calibrate.mjs) can record which engine produced it and be recognised as stale after a later change. Exposed as window.__pd.engineVersion.
//   e1  main at the branch point (49e22fe)
//   e2  contact-order fix: symmetric Gauss-Seidel + per-roll collider permutation (pass 3)
//   e3  static-stability gate: unsupported rests never sleep for up to 4 s, flagged leaning (pass 4)
//   e4  low apron walls, coin trays only (pass 5a): see WALLS_DEFAULT, APRON_DEFAULT, WALLH_DEFAULT
//   e5  low apron walls for every tray (pass 6a): WALLS_DEFAULT 'all'; camera keeps the apron (less 0.3) in view
export const ENGINE_VERSION = 'e5';
export const WALLS_DEFAULT = 'all';
export const APRON_DEFAULT = 1.6;
export const WALLH_DEFAULT = 1.9;
