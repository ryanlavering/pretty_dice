#!/usr/bin/env bash
# Unattended, low-priority fairness farm for the approximated oddball dice (gem calibration + high-sample fairness records).
# Runs on a SNAPSHOT copy of the repo (git archive of a commit), so it never touches the working tree; results are reviewed and merged by hand.
#   Start (detached):  setsid nohup tools/oddball/farm.sh /home/ryan/oddball-farm >/dev/null 2>&1 &
#   Stop gracefully:   touch /home/ryan/oddball-farm/STOP        (finishes the current step, then exits)
#   Resume:            run it again; finished entries are listed in done.txt and skipped
#   Log:               <farm>/farm.log     results: <farm>/results.jsonl     one-line summaries: <farm>/summary.txt
#   Output files:      <farm>/snapshot/src/oddball-tuned.js (recalibrated gem planes) and <farm>/snapshot/src/oddball-fairness.js (records)
# Uses at most 2 cores (PD_WORKERS=2 browser pages), nice 19 and idle IO priority. Queue: <farm>/queue.txt, lines "gem N" or "gum N" (gem: calibrate then measure; gum: measure only).
set -u
FARM=${1:-/home/ryan/oddball-farm}; SNAP=$FARM/snapshot; LOG=$FARM/farm.log; RES=$FARM/results.jsonl; DONE=$FARM/done.txt; SUM=$FARM/summary.txt
export PATH=$HOME/.local/opt/node/bin:$HOME/.local/npm-global/bin:$PATH PD_WORKERS=2 PD_PORT=${PD_PORT:-8130}
GAIN=${GAIN:-0.4}; ROUNDS=${ROUNDS:-3}; PER=${PER:-500}; GEM_THROWS=${GEM_THROWS:-30000}; GUM_THROWS=${GUM_THROWS:-12000}
mkdir -p "$FARM"; touch "$DONE" "$RES" "$SUM"
[ -d "$SNAP/tools/oddball" ] || { echo "no snapshot at $SNAP (create it with git archive; see header)" | tee -a "$LOG"; exit 1; }
cd "$SNAP" || exit 1
LOW="nice -n 19 ionice -c3"
say() { echo "$(date '+%F %T') $*" | tee -a "$LOG" >/dev/null; }
say "farm start: gain $GAIN rounds $ROUNDS per $PER gem-throws $GEM_THROWS gum-throws $GUM_THROWS workers $PD_WORKERS port $PD_PORT"
while read -r kind N; do
  [ -z "${kind:-}" ] && continue; case "$kind" in \#*) continue;; esac
  key="$kind:$N"; grep -qx "$key" "$DONE" && continue
  [ -e "$FARM/STOP" ] && { say "STOP file present: exiting"; exit 0; }
  t0=$(date +%s); say "=== $key start"
  if [ "$kind" = gem ]; then
    $LOW node tools/oddball/calibrate.mjs "$N" --rounds "$ROUNDS" --per "$PER" --pages 2 --gain "$GAIN" >>"$LOG" 2>&1 || say "$key calibrate exit $?"
    [ -e "$FARM/STOP" ] && { say "STOP after calibrate of $key (not marked done)"; exit 0; }
    id="d${N}~gem"; thr=$GEM_THROWS
  else
    id="d${N}~gum"; thr=$GUM_THROWS
  fi
  out=$($LOW node tools/oddball/fair-record.mjs "$id" --throws "$thr" --pages 2 --seed 77 2>&1); echo "$out" >>"$LOG"
  line=$(echo "$out" | grep "^$id:" | head -1)
  dt=$(( $(date +%s) - t0 ))
  echo "{\"key\":\"$key\",\"id\":\"$id\",\"seconds\":$dt,\"line\":$(printf '%s' "$line" | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read()))')}" >>"$RES"
  echo "$(date '+%F %H:%M') $line (${dt}s)" >>"$SUM"
  echo "$key" >>"$DONE"; say "=== $key done in ${dt}s: $line"
done <"$FARM/queue.txt"
say "queue finished"
