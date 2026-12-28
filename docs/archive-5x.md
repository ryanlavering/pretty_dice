# The archived 5.x work

Owner, 2026-12-27: characters and the table live in [Mostly Doomed](https://github.com/ryanlavering/mostly_doomed). Pretty Dice is the dice app. None of the 5.x work was ever in a Pretty Dice release.

## Where it is

| Tag | Holds |
|---|---|
| `archive/v5.0-sheet` | Character sheet, spells, SRD 5.1 pack, DM kit, replay and audit tools. 1,354 tests passed on 2026-12-18 (docs/release/5.0-readiness-2026-12-18.md there) |
| `archive/v5.1-table` | All of the above, and the table, maps, bots and solo play (was v5.1-e2e; contains v5.1-dev, v5.1-fixes and v5.1-boundary) |
| `archive/v5.1-playtest` | One more playtest scene (PD-425) |

To look at it: `git worktree add ../pretty_dice-5x archive/v5.1-table`. To read a card: `git show "archive/v5.1-table:backlog/tasks/<file>"`.

## Cards

- 22 open cards that were on main are in `backlog/archive/tasks`, labelled `implemented-elsewhere`.
- 7 cards about the dice app were brought to main from the archive: PD-142.14.31, PD-142.14.44, PD-142.14.5.1.8, PD-341, PD-298, PD-308, PD-290.
- The 334 cards below were only ever on the 5.x branches and stay there. Status is that of 2026-12-23. "Done" and "Review Complete" mean built on those branches, not released here. Mostly Doomed lists the unfinished ones it took over in its docs/from-pretty-dice.md.
- PD-285 was used twice: on main it is the 3D models card, on the 5.x branches also "Audit: skills and saves one tap from the sheet top".

| Card | Status | Title |
|---|---|---|
| PD-142.14.4 | To Do | Agent playtest round 4: characters in the bag (spike/characters) |
| PD-142.14.4.1 | To Do | Playtest 4 |
| PD-142.14.4.1.1 | Review Complete | Creator: Roll all six overwrites scores already thrown on the mat, no warning |
| PD-142.14.4.1.2 | Review Complete | Sheet last-roll chip shows a stale roll; Log lists creator rolls that are not the final scores |
| PD-142.14.4.1.3 | Review Complete | Undo for HP changes is only in the Log tab, not where the change is made |
| PD-142.14.4.1.4 | Review Complete | Stat-name formula typed in the dock roll box does nothing (red outline, no message) |
| PD-142.14.4.1.5 | Review Complete | Creator standard array: score dropdowns have no accessible names, no assign help |
| PD-142.14.4.1.6 | Review Complete | Edit form: Save below the fold, no confirmation, long form, Delete shows nothing |
| PD-142.14.4.1.7 | To Do | Level-up: To the mat has no signpost, no Back chip, 5e comparison has no fix action |
| PD-142.14.4.1.8 | Review Complete | Sheet: no species/class line in the header, opens scrolled down, wheel scrolls the page behind |
| PD-142.14.4.1.9 | Review Complete | Traits: toggles show no pressed state; species-specific traits offered to every species |
| PD-142.14.4.1.10 | Review Complete | Item library search is not discoverable and only matches the character own items |
| PD-142.14.4.1.11 | In Progress | Initiative: tracker hard to find on a phone, thin DM kit, no party view |
| PD-142.14.4.1.12 | In Progress | Sheet quick-roll lightning vs row: three agents saw the lightning go to the mat (unconfirmed) |
| PD-142.14.4.1.13 | Review Complete | Mat rolls are slow to settle in software GL and give no rolling cue; UI paused toast |
| PD-142.14.4.1.14 | In Progress | Polish bundle: white Event input, two tabs named Log, 4d6kh3 dropped-die cue, Add by hand fiddly |
| PD-142.14.5 | To Do | Agent playtest round 5: characters in the bag, live table and replay |
| PD-142.14.5.1 | To Do | Playtest 5 |
| PD-142.14.5.1.1 | To Do | Stat names in sets are not supported (guide corrected); character-bound sets are a feature |
| PD-142.14.5.1.2 | Review Complete | Character Log quick-roll lines had no total |
| PD-142.14.5.1.3 | Review Complete | Set editor: first Save tap lost after typing the formula |
| PD-142.14.5.1.4 | Review Complete | A Halfling did not get Halfling Lucky |
| PD-142.14.5.1.5 | Review Complete | Quick roll did not refresh the last-roll chip; stale HP Undo after a level-up; Throw again label; 1 use wording |
| PD-142.14.5.1.6 | Review Complete | Roll shows no busy feedback; UI paused banner for about 10 s (software GL) |
| PD-142.14.5.1.7 | To Do | Initiative: ties have no rule or marker; hint is not tappable; tracker takes three taps to reach |
| PD-142.14.5.1.9 | Review Complete | Healing potion Use only counts the charge |
| PD-142.14.5.1.10 | To Do | Extra mat Roll presses keep the sheet label; Back chip never expires; Fix 1 leaning die warning unexplained |
| PD-142.14.5.1.11 | Review Complete | Two tabs named Log and several duplicate button names (Edit, Save, Undo, Back) |
| PD-142.14.5.1.12 | In Progress | Creator and Edit polish: AC and Standard rules missing in the creator, level-up emphasis, Traits at the bottom of a long Edit |
| PD-142.14.6 | Review Complete | Playtest 6 |
| PD-142.14.6.1 | Review Complete | Mat title showed only the formula for a sheet roll |
| PD-142.14.6.2 | Review Complete | Level-up hint stale after choosing the HP gain |
| PD-142.14.6.3 | Review Complete | Heal roll invisible and undocumented |
| PD-142.14.6.4 | Review Complete | Last-roll chip scrolls away on the sheet |
| PD-142.14.6.5 | Review Complete | UI paused toast shown to players |
| PD-142.14.6.6 | Review Complete | Used ✓ label and two Log tabs reading alike |
| PD-142.14.6.7 | Review Complete | Lucky note on every roll when no 1 came up |
| PD-142.14.6.8 | Review Complete | Back-to-sheet chip looked like a tooltip; stale mat result after a lightning roll |
| PD-142.14.6.9 | Review Complete | Phone 390 px: creator dice buttons clipped, item row cramped |
| PD-142.14.6.10 | To Do | DM kit: hidden rolls, monster HP and conditions, group name, defeated marker |
| PD-142.14.6.11 | To Do | Initiative: middle row rename did not stick once (unconfirmed); DM initiative docs only in the roll-log guide |
| PD-142.14.6.12 | To Do | Halfling Lucky firing not exercised; lightning-to-mat not reproduced |
| PD-142.14.7 | Review Complete | Playtest 7 |
| PD-142.14.7.1 | Review Complete | Initiative renames lost when clicking between names |
| PD-142.14.7.2 | Review Complete | Raising max HP at full health left current HP behind |
| PD-142.14.7.3 | Review Complete | Initiative score cannot be corrected; ties unmarked |
| PD-142.14.7.4 | Review Complete | DM kit tier 1: per-row HP, conditions, defeated; secret roll; group naming |
| PD-142.14.7.5 | Review Complete | Conditions on player sheets (chips) shared with tracker rows |
| PD-142.14.7.6 | To Do | Dock rolls not attributed to a character; rolling-as chip |
| PD-142.14.7.7 | To Do | Sheet rows for spell attack and damage formulas |
| PD-142.14.7.8 | To Do | HP panel closes after one use; Bag closes on a dock roll; result card covers sheet rows on a phone |
| PD-142.14.7.9 | Review Complete | Docs: cube / Show pane wording; + Initiative heading resembles + init |
| PD-142.14.7.10 | To Do | Possible double log on a skill row (unconfirmed) |
| PD-142.14.7.11 | To Do | Data packs: standard pack format, loader, user guide, local test pack |
| PD-142.14.7.12 | To Do | DM kit follow-ups: dock tracker button, drag reorder, DM screen for secret rolls |
| PD-142.14.7.13 | To Do | DM kit tier 2: party view and DM writes to a player's HP (needs table sharing) |
| PD-142.14.8 | To Do | Sessions as games: start, pause, save, load, end (D&D session record) |
| PD-142.14.9 | To Do | Monster visibility and player-facing Table strip (health bands) |
| PD-142.14.10 | To Do | Character purse and item cost tables (buy/sell, party purse) |
| PD-142.14.11 | To Do | Pack reference follow-ups: add pack weapon/spell to a character sheet, roll spell attack/damage |
| PD-142.14.12 | Review Complete | P8: Creator entries lost on Fill in by hand |
| PD-142.14.13 | Review Complete | P8: Equipped is only on the saved item card; add to Add item form; checkbox labels name the item |
| PD-142.14.14 | Review Complete | P8: Item move arrows overlap at 390px |
| PD-142.14.15 | Review Complete | P8: Pack-backed sheet rows: visibility and spell save DC |
| PD-142.14.16 | Review Complete | P8: Pack reference search is hard to find and tracker search is monsters-only with no empty state |
| PD-142.14.17 | Review Complete | P8: Guide: Packs, weapon/spell rows, Equipped, write-in class skills |
| PD-142.14.18 | Review Complete | P8: Initiative row names truncated; group add rolls separately and ties |
| PD-142.14.19 | In Progress | P8: DM wishes: secret roll hides the big result, pack-search results persist, bulk group damage, condition text inline, attack vs target AC |
| PD-142.14.20 | Review Complete | P8: Pinned result card blocks scrolling the sheet on phone; stray Fix 1 leaning die chip |
| PD-142.14.21 | To Do | DM tool: encounter planner (establishing scene + party-appropriate monsters, easy/mid/hard/boss) |
| PD-142.14.22 | To Do | Character sheet edits: undo/redo semantics |
| PD-142.14.23 | To Do | Characters: undo/redo for edits to the character sheet |
| PD-142.14.24 | In Progress | Characters: dice design chooser, and the character's design chip/thumbnail everywhere |
| PD-142.14.25 | Done | Characters: dice design chooser per character, with chip/thumbnail shown everywhere |
| PD-142.14.26 | Done | Bag header shows selected design and selected character; define a separate 'select character' action |
| PD-142.14.27 | Review Complete | Bag header: show the selected design, set on the mat and character; define 'select character' as its own action |
| PD-142.14.28 | Review Complete | P9: Fill it all in overwrites typed name, species, class, background |
| PD-142.14.29 | Review Complete | P9: Standard class saves missing after Fill in by hand (Wizard Int/Wis) |
| PD-142.14.30 | Review Complete | P9: New Scroll, Potion, Food items default to Durable (no Use button) |
| PD-142.14.32 | Review Complete | P9: Weapon, spell and DC rows sit at the bottom of the sheet |
| PD-142.14.33 | Review Complete | P9: Tracker layout: initiative score box, HP amount field, condition panel height, compact mode |
| PD-142.14.34 | Review Complete | P9: Roll log lines: + init on every line, truncated damage line, unexplained r1, selected character not shown in dock |
| PD-142.14.35 | Review Complete | P9: HP panel: Heal is the highlighted default; condition picker Done timed out once |
| PD-142.14.36 | Review Complete | P9: Phone: Bag header takes about 230 of 780 px |
| PD-142.14.37 | Review Complete | P9: Creator has no starting level; XP reads 0/2700 after raising level in Edit |
| PD-142.14.38 | Review Complete | P9: Bag overlay covers the Log tab; Log click times out until the bag is closed |
| PD-142.14.39 | Review Complete | P9: Docs: design picker and Default, SRD-only monsters (no Hobgoblin Captain), Packs path, Frightened is display only |
| PD-142.14.40 | Review Complete | P9: DM feature ideas: dock rolls linked to the active row; conditions that affect rolls (Frightened) |
| PD-142.14.41 | Review Complete | P9: Spell save DC row has no roll chip; spell lookup has no damage roll chip |
| PD-142.14.42 | Review Complete | Characters: built-in rolls (skills, saves) collapse per category |
| PD-142.14.43 | Review Complete | P9: Fill it all in tracks typed vs generated values, so repeats reroll the generated ones |
| PD-142.14.45 | Review Complete | Character sheet: species and class as minor text next to the name at the top of the card |
| PD-142.14.46 | Review Complete | Character edit form: Delete/Cancel/Save at the top next to the Edit heading (optional copy at bottom) |
| PD-142.14.47 | Review Complete | Character edit form: odd gap around the Class selector and dice (🎲) button |
| PD-142.14.48 | Review Complete | Character edit form: explain 'Standard rules' and fix the checkbox layout |
| PD-142.14.49 | Review Complete | Creator: more hints and an explainer link for the ability score methods (roll, array, point buy) |
| PD-142.14.50 | Done | Character card: species, class and level as minor text next to the name |
| PD-142.14.51 | Done | Trait model: temporary (adv/disadv), permanent (Halfling Lucky), situational (Rage) |
| PD-142.14.52 | Review Complete | Traits model: temporary, permanent and situational traits (owner design, tester thread b6ad8282) |
| PD-142.14.53 | Done | Traits model: temporary toggles, permanent traits, and situational (toggleable) traits |
| PD-142.14.54 | Review Complete | DM: pick a target on an attack line and show hit or miss against its AC |
| PD-142.14.55 | To Do | Back-to-sheet chip: center in the mat area, not the screen |
| PD-142.14.56 | Review Complete | Character heading shows the character's dice chip beside the name (sheet and Edit) |
| PD-142.14.57 | To Do | Character last-roll card (#chlast): roll-type chip, rolled-dice chips, and the mat scoring label |
| PD-142.14.58 | Review Complete | Back to NAME chip is centred in the mat area, not the screen |
| PD-142.14.59 | To Do | Roll log: character name on a roll entry links to the character sheet |
| PD-142.14.60 | Review Complete | Roll log: the character's name on a line links to the sheet |
| PD-142.14.61 | Review Complete | P10: Halfling Lucky blocked advantage, disadvantage and Rage (no note, switch stayed on) |
| PD-142.14.62 | Review Complete | P10: Creator at level 3 left Max HP at the level 1 value |
| PD-142.14.63 | Review Complete | P10: Bag tab row clipped Table/Log at 390 px; Back chip floated over the sheet; log chip beside the name; compact tracker names |
| PD-142.14.64 | Review Complete | P10: Standard rules note follows its state; Fill it all in says what it filled; Edit opens with the class hit die; ability check rows |
| PD-142.14.65 | Review Complete | P10: guide gaps (Add by hand wording, Actions note, DC has no roll button, Use before the header chip, quick roll card) |
| PD-142.14.66 | Review Complete | P11: advisory condition note missing on lightning rolls (attack with Poisoned or Frightened) |
| PD-142.14.67 | Review Complete | P11: level up at low XP left XP below the level; creator hint wording; Fill-in line; Target on any d20 line; Applied and Down marks; sheet opens at top from a log name |
| PD-142.14.68 | To Do | P11 ideas (not built): current-turn banner in the tracker; Roll as Attack at the dock; Design mode opens without Log (buried path); Back chip overlaps dice; roll breakdown legend for 2d20kh1 |
| PD-142.14.69 | Review Complete | P12 undo bar for delete, item remove, level up and tracker row remove; character delete needs the typed name (decision 16) |
| PD-142.14.70 | Review Complete | P12 fixes: sheet HP panel neutral buttons and focused amount; plain Edit save errors; phone chips; Add item overflow; Compact looks pressed |
| PD-142.14.71 | To Do | Player death as a topic and a mechanic (design only) |
| PD-142.14.72 | Review Complete | Sheet: movement (speed pill, modes, condition notes) |
| PD-142.14.73 | Review Complete | Sheet: spell slots that deplete and reset (SRD slot tables, pips, spend on cast with Undo) |
| PD-142.14.74 | Review Complete | Sheet: short and long rests (slots, HP, hit dice, exhaustion, per-day item uses; undoable) |
| PD-142.14.75 | Review Complete | Cover 25/50/75/full and Prone on the Target line (tracker row and sheet state) |
| PD-259 | To Do | Table sharing: roll events and public cards by link, QR and LAN relay |
| PD-259.1 | Review Complete | 5.1a Library split and game_table 0.2 (subtree, whisper, loopback, sync) |
| PD-259.2 | Review Complete | 5.1b Party drawer: tracker projection, party cards, roll feed, request inbox |
| PD-259.3 | Review Complete | 5.1c Character claim rule, mid-encounter join, phone layout |
| PD-259.4 | Review Complete | 5.1d DM handoff (two-phase) + Rebuild from table, g/claim takeover, secret-roll whispers |
| PD-259.5 | To Do | 5.1e Token images, log-size measurement/snap ops, real-device relay pass |
| PD-259.6 | In Progress | 5.2 Minis, map, terrain, movement, pathfinding, opportunity attacks |
| PD-259.7 | To Do | 5.3 Encounter polish matrix; v5.x LLM/MCP autopilot (stretch) |
| PD-270 | To Do | Sheet: exhaustion levels (track 1-6, effects as advice, long rest lowers by one, undoable) |
| PD-271 | Review Complete | Save DC row: sorts before its damage, tap posts the DC to the roll log and spends the slot (owner answer on .41) |
| PD-279 | To Do | Creator: unclear button, consider removing (owner comment on .12); log line may not show the condition advisory |
| PD-280 | To Do | Sheet: pane jumps to the top after Confirm use on an item |
| PD-281 | To Do | Undo: one control at a time (floating bar plus inline Undo) |
| PD-282 | To Do | Group roll line: check the + init button and the guide wording |
| PD-283 | To Do | Deep links: test ?demo=dm in a fresh profile and a link into an already-open tab |
| PD-284 | Review Complete | Rounds 13 and 14 fixes (rest link, slots, DC chip, cover chip, Undo bar, recharge) |
| PD-286 | Review Complete | Audit: keep the sheet open for a throw (bottom strip) |
| PD-287 | Review Complete | Audit: offer the damage roll next to a hit |
| PD-288 | To Do | Audit: keep a monster's attack chips in view after a roll |
| PD-289 | To Do | Audit: feature gaps tabletop players would miss |
| PD-291 | To Do | DM: Secret chip is covered by the canvas or side panel when needed |
| PD-292 | Review Complete | Switching character mid-session costs about 5 taps |
| PD-293 | Review Complete | Advantage toggle and rests cost 5 taps per roll (quick roll costs 1.5) |
| PD-295 | Done | v5.0: conditions change the d20 (named sources) |
| PD-296 | Done | v5.0: economy (purse, store, sell, exchange) |
| PD-297 | Done | v5.0 slice 1: Effects core (src/effects.js, port 5 traits, consumed list) |
| PD-299 | Done | v5.0 slice 3: Switches that change rolls (Bless, Bane, Guidance, Rage, Reckless, one-shots) |
| PD-300 | Done | v5.0 slice 4: Armor-driven AC and armor effects |
| PD-301 | Done | v5.0 slice 5: Weapon proficiency, ability choice, fighting styles |
| PD-302 | Done | v5.0 slice 6: Pack v2 extraction (classes, species, backgrounds, features) |
| PD-303 | Done | v5.0 slice 7: Effects data for all SRD features |
| PD-304 | Done | v5.0 slice 8: Class resources (pools, recharge) |
| PD-305 | Done | v5.0 slice 9: Spellcasting details (prepared counts, concentration) |
| PD-306 | Done | v5.0 slice 10: Magic items with roll effects and attunement |
| PD-307 | Done | Hooks for the 5.2 map's opportunity attacks (board JC-134) |
| PD-309 | Review Complete | Tracker: nextTurn() redraws the Log tab; hand-typed PC rows link to the character |
| PD-310 | Done | v5.0: UX scenario per class, bigger phone tap targets |
| PD-311 | Done | v5.0: Strip shows class, level and worked-out AC; Help About and credits |
| PD-312 | Done | v5.0: Resist half, granted proficiencies, Divine Strike, Bardic Inspiration |
| PD-313 | Done | v5.0: PC look-up attack rows, guided pickers, Pick up chip and Strip chip tidy |
| PD-314 | Done | v5.0: Playtest rounds 1 and 2 polish |
| PD-315 | Done | v5.0: Durable play scenarios, player and DM sessions |
| PD-316 | Done | Bug: pack text extraction errors in SRD classes (orig PD-302) |
| PD-317 | Review Complete | v5.0: Hooks H6 applyDamage and H7 spellArea (5.1 request) |
| PD-318 | To Do | Undo stack from state diffs: roll back any number of changes, survives reload (follow-on to PD-308) |
| PD-319 | Review Complete | Condition halos on map tokens (2D now, 3D with a 3D board) |
| PD-320 | Review Complete | v5.0: Spell list on the sheet (design draft, then build) |
| PD-321 | Review Complete | Diary: notes edits recorded in the character log |
| PD-322 | Review Complete | Spell list: level-up lines (new book spells, swap a known spell, prepared count) |
| PD-323 | Review Complete | Table leak guard: drop refused ops, shared leak oracle, UI leak fuzz |
| PD-324 | Review Complete | Spell list: Circle of the Land terrain spells and innate once-per-rest racial spells |
| PD-325 | To Do | Extract playtest infrastructure as game_table testkit |
| PD-326 | To Do | DM setup: gentler 'what you really need to start' guidance |
| PD-327 | To Do | Map generator: inside/outside, room type, doors, windows, lighting, story height, paintable outdoor terrain |
| PD-328 | To Do | Room features: 5-10 discoverable/describable features per map or room |
| PD-329 | To Do | NPC generator: who are they going to be? |
| PD-330 | To Do | Rewards: room treasure and DM help choosing amount and items |
| PD-331 | To Do | Scenario generator: fully automatic room/map + characters + monsters + NPCs + rewards |
| PD-332 | To Do | Discoverability: make finding character sheets and the table obvious; add a character from the table-start flow |
| PD-333 | To Do | Quick view switcher: flip between table, character and mat views once a table is open (phone first) |
| PD-334 | To Do | Random character shortcut: one-tap new character with everything filled (character screen and table Party/members view) |
| PD-335 | Review Complete | Sample maps: three indoor and three outdoor premade scenes (pick in the DM map pane) |
| PD-336 | Review Complete | Simple monster picker: add monsters from the SRD tables to the tracker and map in a few taps |
| PD-337 | To Do | Custom monster maker (later): build and save original monsters |
| PD-338 | To Do | Map placement tools: place monsters, NPCs, party start, furniture, features, rewards, trees and items on the map (prepare the scenario ahead of time) |
| PD-339 | Review Complete | Map visibility: sample maps start with unexplored areas hidden; DM 'auto unhide' by player line of sight |
| PD-340 | Review Complete | Map paint shapes: line, rectangle and circle/ellipse tools (outline or filled) for terrain painting |
| PD-342 | In Progress | End-to-end encounter spike: start to finish on a fresh phone (solo or table) |
| PD-342.1 | Review Complete | E0 Entry: new visitor lands in Play, top-level Start game (Just me \| Table join/new), solo table without invites |
| PD-342.2 | Review Complete | E1 Party: chooser of shared sheets, New Character round trip, Random Character (one per click), public flag on bag characters |
| PD-342.3 | Review Complete | E2 Scene: map chooser (presets and saved in bag), placement with auto-place rules, monsters with difficulty heuristic, NPCs, rewards, party at entry door |
| PD-342.4 | Review Complete | E3 Run: Start encounter, free movement with move queue, auto-initiative when a monster is visible, action + bonus action, encounter end, leave map |
| PD-342.5 | Review Complete | E4 Seats: DM + 1 human PC, bot seats, Pass / Got it overlay for shared devices |
| PD-342.6 | Review Complete | E5 Lite agent playtest: heuristic bot brain behind an LLM-ready interface and a Playwright end-to-end harness |
| PD-343 | To Do | Several players on one device, each with their own character |
| PD-344 | Review Complete | Real healing for bots: Cure Wounds from sheet spells and healing potions on allies |
| PD-345 | In Progress | Secret positions for hand-placed hidden tokens and scene items |
| PD-346 | Review Complete | Doors: open, close, unlock, search (player requests, DM resolves, bots explore through them) |
| PD-347 | Review Complete | Encounter flow graph and top-down UI reorganisation (model, evaluation, proposal) |
| PD-348 | Needs Review | Phone review feedback on the stage-driven drawer (R1+R2) |
| PD-348.1 | Review Complete | Entry: start at the play mat, not dropped into the table; a discoverable way to start a table from there |
| PD-348.2 | Review Complete | DM: an Edit map link on the board instead of scrolling down to Map tools |
| PD-348.3 | Review Complete | Map: Zoom - cannot show the whole map; add Fit and let it zoom out further |
| PD-348.4 | Review Complete | Cast area: controls should open below the Cast area button, not above the map |
| PD-348.5 | Review Complete | Set the scene checklist said no monsters after Populate scene; a draught horse turned up as a monster |
| PD-348.6 | Review Complete | Quit the encounter and start fresh: confirmed Start over next to Edit map |
| PD-348.7 | Review Complete | DM leaves the table: players need a handoff |
| PD-348.8 | Review Complete | Page loads zoomed in on phone |
| PD-348.9 | Review Complete | Populate again replaces instead of piling on; button text; more monster variety |
| PD-348.10 | Review Complete | Encounter snapshots: initial, optional DM snapshots, final; End keeps final, Reset restores initial |
| PD-348.11 | Review Complete | Make design mode vs play mode unmistakable |
| PD-348.12 | Review Complete | Start game on the play mat |
| PD-348.13 | Review Complete | Design mode: sight reveals are provisional (recalculate when the players move) |
| PD-348.14 | Review Complete | Assemble party: separate what I'm adding from my bag from who is in the party now |
| PD-348.15 | Review Complete | Map painting on mobile: no drag-scroll while painting; terrain palette and layers |
| PD-348.16 | Review Complete | Map edit: undo and redo easily available |
| PD-348.17 | Review Complete | Map starts at Fit zoom; two-finger pinch zoom and pan never edit the map |
| PD-348.18 | Review Complete | Free move with no visible monsters: not clear that movement is expected |
| PD-348.19 | Review Complete | All-bot party: nobody moves in free play; the DM had to move them by hand |
| PD-348.20 | Review Complete | An enemy disappeared when it should have come out |
| PD-348.21 | Review Complete | Captive and treasure cannot be interacted with |
| PD-348.22 | To Do | Thorough play testing of the stage-driven table |
| PD-348.23 | Review Complete | Line of sight: seen-but-out-of-sight areas dim by a third instead of going dark |
| PD-348.24 | To Do | Encounter story log and rules beats: checks requested, outcomes, what is known or unknown |
| PD-348.25 | Review Complete | Populate never puts the drawer into tracker mode (Start encounter vanishes) |
| PD-348.26 | Review Complete | Combat stops when the party is down (defeat state) |
| PD-348.27 | Review Complete | Populate works on maps with doors (Crypt, Tavern got zero monsters) |
| PD-348.28 | Review Complete | Start over confirm in view |
| PD-348.29 | Review Complete | Table actions do not leave a permanent Undo toast |
| PD-348.30 | Review Complete | Reload resumes the table in Play; New table really starts empty |
| PD-348.31 | Review Complete | Bot seat HP and conditions reach the table |
| PD-348.32 | Review Complete | Door log cleared on leave/restore; DM-device bot lines reach the table |
| PD-348.33 | Review Complete | Small DM affordances |
| PD-348.34 | Review Complete | DM big Pause button; players Raise hand in the same spot |
| PD-348.35 | Review Complete | Attack from the Now strip (pick the adjacent foe, roll vs AC, offer damage) |
| PD-348.36 | Review Complete | Round-4 playtest friction (run 4 minors): blocked-move reason, roll-initiative prompt, autopilot default, Sheet follows active character, toast auto-dismiss, repeat Examine at higher DC |
| PD-349 | To Do | v5.2 candidate: Story log (g/log) with a scrollable log section |
| PD-350 | To Do | v5.2 candidate: Checks and known/unknown facts: examine, request-check, answer-check, reveal-fact |
| PD-351 | To Do | v5.2 candidate: Pause and step for bot combat |
| PD-352 | To Do | v5.2 candidate: Bot free play: the party moves together |
| PD-353 | Review Complete | v5.2 candidate: Death saves and stabilize, then defeat outcomes (W5) |
| PD-354 | To Do | v5.2 candidate: Bots ask before taking loot or freeing captives |
| PD-355 | To Do | Design question: separate the D&D layer from Pretty Dice and use the dice as a rolling library (boundary first) |
| PD-356 | To Do | Bardic Inspiration and other class features that target an ally: one bonus action, pick a target, the target holds the die |
| PD-357 | Review Complete | Change a character's HP from the table in at most 3 taps |
| PD-358 | Review Complete | Bots all move in free movement, not only the first |
| PD-359 | Review Complete | Table play speed: pace bot turns so people can follow |
| PD-360 | Review Complete | XP for defeated monsters after a fight |
| PD-361 | Review Complete | Party rest offer from the DM |
| PD-362 | Review Complete | Table vote anyone can start |
| PD-363 | Review Complete | Rescued captive joins the fight, retreats, or is carried |
| PD-364 | Review Complete | Quiet rounds: bots stop after 3 with nothing new and the DM is told to move on |
| PD-365 | Review Complete | Weapons in hand: attack only with what is held, and changing it costs an action |
| PD-366 | Review Complete | Badly hurt bots flee properly instead of shuffling 5 ft |
| PD-367 | Review Complete | Opportunity attack warning shows next to the move, not above the map |
| PD-368 | Review Complete | Monster resistances, immunities and vulnerabilities |
| PD-369 | Review Complete | SRD monsters missing from the pack |
| PD-370 | Review Complete | Attack: choose the weapon and see the target before rolling; off-hand attack at the table |
| PD-371 | Review Complete | Monsters that do something when they die (Magmin Death Burst, mephits, Balor): roll it or remind the DM |
| PD-372 | Review Complete | Cover: a creature or obstacle in the line gives +2 AC, and the attack row says so |
| PD-373 | Review Complete | Short rest at the table: offer to spend Hit Dice |
| PD-374 | Review Complete | Try the lock uses the character: their Dexterity and thieves' tools, a DC the DM can set, and a line in the rolls |
| PD-390 | Review Complete | SRD pack: older monsters have attack lists and types that differ from the SRD text |
| PD-410 | Review Complete | Captives and old cards after a fight or a map change |
| PD-411 | Review Complete | Take back an action or bonus action marked by hand |
| PD-412 | Review Complete | Initiative: keep the score the DM entered, and monsters' Dexterity on the fallback button |
| PD-413 | Review Complete | Game state at a glance: what just happened, and a palette of legal actions with Other (tell the DM) |
| PD-414 | Review Complete | Token initials from the name's words, and the full name on hover |
| PD-415 | Review Complete | Describe a map tile: hover (or Describe and tap on a phone) shows the terrain and everything on it |
| PD-416 | Review Complete | A character back up from 0 HP starts prone |
| PD-417 | Review Complete | Playtest 11 leftovers: small table wording and layout |
| PD-418 | Review Complete | Spells that hit do more than damage: Ray of Frost, Shocking Grasp, Guiding Bolt, Chill Touch |
| PD-419 | Review Complete | The DM chooses a monster's attack and target |
| PD-420 | Review Complete | Monster attacks use their reach, extra damage and saves |
| PD-421 | Review Complete | Conditions on a sheet or in the tracker count in the fight |
| PD-422 | Review Complete | Captives are found with hit points or dying |
| PD-423 | Review Complete | Playtest 16 leftovers: rules and layout |
| PD-424 | To Do | The host takes over a DM who dropped out: no map record, no bot sheets |
| PD-425 | Needs Review | The DM sees each declared move: Allow, Wait or Deny, with Allow on a countdown |
| PD-426 | Review Complete | Owner testing: a new character is missing at the table, Sharing folds, the pane has a fixed width |
| PD-427 | Review Complete | Maps have named entry and exit points, and the party starts there |
| PD-428 | Review Complete | The DM can move a monster out of the party's sight |
| PD-429 | Review Complete | Hit points show as a bar behind each row of the fight list |
| PD-430 | Review Complete | On desktop the rolling mat sits beside the table pane, not behind it |
| PD-431 | Review Complete | A lock gets harder after a failed pick |
| PD-432 | Review Complete | Damage and healing pop over the token as a badge that drifts away |
| PD-433 | Review Complete | Notifications sit in a fixed-size box; the table view stops bouncing |
| PD-434 | Needs Review | A dead character is labelled wherever the name is printed, cheekily |
| PD-435 | Review Complete | Clicking a character name opens their sheet |
| PD-436 | Needs Review | Bots roll their dice on the mat when playing alone |
| PD-437 | Review Complete | Roll random dice in character creation, with a link to customize them |
| PD-438 | Review Complete | Coins and used items survive a DM handover |
| PD-439 | Review Complete | House rule: what players learn when a monster heals |
| PD-440 | Review Complete | Random character scrolls the panel up on a phone |
| PD-441 | Review Complete | Add from my bag: dead characters last, controls disabled |
| PD-442 | Review Complete | Token HP bars in a fight; damage badges scale with the token |
| PD-443 | Review Complete | Skull and class icons in front of character names |
| PD-444 | Review Complete | Starting weapons, armor and spells for new characters |
| PD-445 | Review Complete | The last-roll bar no longer covers the sheet |
| PD-446 | Review Complete | The bag does not scroll sideways on a phone |
| PD-447 | Review Complete | Play stops while the DM has a call to make |
| PD-448 | Review Complete | Deleting a character takes one question |
| PD-449 | Review Complete | Random map generator |
| PD-450 | Review Complete | Roll the scene: tables for place, layout, time, weather, trouble and prize |
| PD-451 | Review Complete | Temporary characters, and survivors who may stay |
| PD-452 | Review Complete | Solo adventure: Just me, party, scene, begin |
| PD-453 | Review Complete | More built maps, in categories |
| PD-454 | Needs Review | DM map: layers on and off, and a player view |
| PD-455 | Review Complete | Tokens walk their path, at a speed that fits a six-second turn |
| PD-456 | Review Complete | The class icon as a badge on character tokens |
| PD-457 | In Progress | Table panel redesign for the phone: do the thing, then back to the map |
| PD-458 | Needs Review | Map edit mode with a toolbar and a palette |
| PD-459 | Review Complete | Structured action log |
| PD-460 | Review Complete | Home screen: map, log, party |
| PD-461 | Review Complete | Watch and take over from the top line |
| PD-462 | Review Complete | A tap aims, a button acts |
| PD-463 | Review Complete | Questions in one place |
| PD-464 | Review Complete | Undo on the log line |
| PD-465 | Needs Review | One tap for area spells, and Wrap up |
| PD-466 | Needs Review | Decisions wait for you: big moments, every turn, or full auto |
| PD-467 | Needs Review | Fold a screen down to look at the map, without losing your place |
| PD-468 | Review Complete | Roll all again shows the new scene in the drop-downs |
| PD-469 | Needs Review | Search the body after defeating an enemy |
| PD-470 | Needs Review | An open drop-down stays open while bots move |
| PD-471 | Needs Review | Fights a bit slower to read, exploring a touch quicker |
| PD-472 | Needs Review | A die badge on the map shows what was rolled |
| PD-473 | Needs Review | House rules: XP for the living, the grapple number, stepping out of hiding |
| PD-474 | In Progress | The table game as its own game, Pretty Dice as an optional tie-in |
| PD-475 | Needs Review | The table game on its own page (play.html), without the 3D code |
| PD-476 | Needs Review | The new game's look: start screen, scene, characters, sheet, desktop |
| PD-477 | To Do | Dice: rolled for you, I throw mine, everyone on the mat |
| PD-478 | Review Complete | Bots give up in front of a door they have not opened |
