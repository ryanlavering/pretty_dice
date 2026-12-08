# A script language for game turns, actions and scoring (idea catalog)

Status: idea catalog, 2026-12-08. Owner: "expand our dice grammar to describe game turns, actions, scoring, etc.; keep in mind and catalog as we add and consider games: what are the categories of game-language words, and how can we express them in a script-like language (of which our dice are a subset)". Companion cards: the grammar overhaul (PD-251) and this catalog (PD-253). Nothing here is decided.

## 1. Vocabulary: the categories of game "words"

Each row lists the words, then where the games we have (Yacht/Yahtzee, Farkle, Pig, Craps, Liar's dice, Story dice, and the dreidel spike) already use them.

| # | Category | Words (examples) | In our games |
|---|---|---|---|
| 1 | **Components** (the things) | die, set of dice, cup, token/chip, card, deck, board/mat, track, pot, bank | dice (all), chips (Craps), pot (dreidel), cup (Liar's dice), scorecard (Yacht) |
| 2 | **Values and faces** | pips, numerals, glyphs, named sides (nun, gimel), colours, ranks, suits, void faces | glyph packs, `d%`, Story glyphs, dreidel letters |
| 3 | **Randomizing acts** | roll, reroll, explode, keep/drop (kh/kl/dl), advantage/disadvantage, spin, flip, shuffle, draw, deal, secret roll | NdS notation, adv/dis, keep/drop, spin (dreidel), cup roll (Liar's dice) |
| 4 | **Places and state** | zones (hand, table, pot, discard), per-player vs shared, counters (score, gelt, hp), flags (held, out, locked), tracks | held dice, gelt, scores, `out` players |
| 5 | **Selection** | hold, set aside, choose a category, pick a target player, pick dice, bid | hold (Yacht), set aside (Farkle), category (Yacht), bid (Liar's dice) |
| 6 | **Turn structure** | turn, round, phase, order, simultaneous, extra turn, pass, end of game | rollsLeft (Yacht), roll-or-bank (Pig/Farkle), come-out vs point (Craps) |
| 7 | **Verbs (actions)** | roll, hold, bank, score, bid, challenge, bet, take, put/pay, pass, reveal, concede | `act({type})` in `games/*.js` |
| 8 | **Conditions and triggers** | on a face, on a sum, on a match (pair, kind, run, full house), bust, threshold, compare to target, nat 20/1, chained rolls | bust (1 in Pig), Farkle scoring sets, Craps pass/seven-out, `:trigger(action)` roll chains (memory: chained rolls proposal) |
| 9 | **Scoring and payoff** | sum, count, per-face value, pattern table, multiplier, bonus, pot split, odds payout, rank and tiebreak | Yacht categories, Farkle `scoreSet`, Craps payouts, `rank()` |
| 10 | **Information** | public, hidden, secret, reveal, bluff, per-viewer redaction | `redact`, hidden-info doc (Liar's dice, Craps secret) |
| 11 | **Meta** | players, teams, bots, options/variants, house rules, seed, time limit, undo | `options` in each `info`, bots, seeded rolls |

Observation: our dice notation covers only category 3 (and a slice of 2 and 8). Games need 4 to 11 as well, and those are currently JavaScript in `games/*.js` (data-defined rules for the scoring games, a state machine for Craps).

## 2. A script-like language (sketch)

Goals: readable by a player, small, deterministic (the host rolls; the script only describes), serialisable (state stays plain JSON as in games-engine.md), and **the dice grammar is the expression sublanguage**: any place a value is needed, `4d6kh3+2` or `{pack#n}` is legal.

Shape of a script (one game):

```
game pig "Pig"
  options target: int 20..200 = 100
  dice    1d6
  state   score[player]=0, turn.total=0
  turn:
    roll 1d6 as r
    when r == 1  -> turn.total = 0; end turn            # bust
    otherwise    -> turn.total += r
    choose roll | bank                                    # a selection (category 5)
  bank: score[me] += turn.total; end turn
  win:  score[me] >= target
```

```
game dreidel "Dreidel"
  options gelt: int 4..30 = 10, ante: int 1..3 = 1
  die    spinner = faces nun gimel hey shin
  zone   pot ; state gelt[player]=gelt
  setup: everyone pays ante to pot
  turn:  spin spinner as f
    nun   -> nothing
    gimel -> take all of pot
    hey   -> take half of pot (round up)
    shin  -> pay 1 to pot
  after: when pot <= 1 -> everyone pays ante to pot ; players with no gelt are out
  win:   last player in
```

Design questions to settle, grouped by the categories above:
1. **Expressions**: reuse the dice notation as the value syntax. Add references (`score[me]`, `pot`, `turn.total`) and the usual arithmetic and comparisons. Face lists and sets as first-class values (`faces nun gimel hey shin`): this is the same problem as the face-definition overhaul (PD-251).
2. **Statements**: a small set of verbs (roll, spin, take, pay, put, hold, set aside, bid, reveal, pass, end turn, end game) and `when/otherwise`; patterns for category 8 (`kind 3`, `run 4`, `full house`) as named predicates over a roll.
3. **State**: declared counters and zones with a scope (player or shared) and visibility (public, hidden, secret); this lets redaction be derived instead of hand-written.
4. **Turn structure**: phases as labelled blocks (`turn:`, `after:`, `come-out:` / `point:`), loops (`until bust or bank`), simultaneous phases (Liar's dice).
5. **Scoring tables**: tabular data (Yacht categories, Farkle sets, Craps odds) as `score` tables, not code.
6. **Interop with what exists**: compile a script to the current engine interface (`info`, `init`, `status`, `rollSpec`, `act`, `result`) so existing games, bots and the UI keep working; port Pig and dreidel first as proof (they fit on a page), Yacht and Craps last.
7. **Round trip with the UI**: the script should also say what to show (pot, gelt, last roll) or default from the declared state; and what the dice look like (set, glyph pack) via the same die grammar.

Not decided: syntax style (indentation vs braces vs sentences), whether scripts are text players can edit/share (like roll notation in a URL), sandboxing for user-authored games, and how far it should go before JavaScript engines are simply better (Craps, Liar's dice have deep logic).

## 3. Next steps
- Keep this table as the checklist when a new game is added or considered: add the words it needs to the matching row.
- Do the grammar overhaul (PD-251) first for dice and face definitions; the script language builds on that expression syntax.
- Prototype: express Pig and dreidel as scripts and compile to the engine interface; see what is missing.
