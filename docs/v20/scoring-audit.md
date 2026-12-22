# Scoring audit (v20)

Rule: points only where something is judged right/wrong or voted.
No wrong answer = no points, no winner, no equal-point ties.

| Game | Judging | Points | Fix in v20 |
|---|---|---|---|
| Who's Faking? | votes + last guess | voters 100, caught faker guess 100/150, uncaught impostor 100, escaped 150 | help now lists all cases; earned chips on reveal |
| Secret Missions | claim settled by others | mission 100, catcher 50 | catcher can no longer settle their own catch (2-player room excepted) |
| Lie & Vote | find real / fool others | finder 100, per fooled 50 | earned chips |
| Two Truths | spot lie, optional bet | spotter 100+bet, subject 50/fooled, bet lost if wrong | earned chips incl. negative bet |
| Maybe Faking? | call partner right/wrong | 100 per right call | kept (judged skill); reveal shows each call ✓/✕ |
| Caption Clash | votes | winner(s) 100, crown 50 | crown in help scoring; earned chips |
| Most Likely To | votes | crowned 50, their voters 25 | engine now rejects self-vote (UI already did) |
| Truth or Dare | do the card, skip free | 50 done | bottle now rotates: fewest turns first, nobody repeats before all had a turn |
| Forehead Guess | words before clock | holder 20/word | no comeback promise (final holder is fixed rotation) |
| Bomb Pass | not holding at boom | others 50; hearts winner 150; teams other team 50 | help lists modes |
| Emoji Decode | first correct | 100 | earned chips |
| Just One Clue | team guess | team score +1 | removed equal +50 to everyone; team score is the score, no winner |
| Know Me? | guess partner's answer | 100 per right guess + compat | kept (judged); earned chips |
| Would You Rather | none — no wrong pick | none | removed match +50/+50 and predict points; match %, streak, per-round history (question, both picks, matched/different, running %) on reveal + results; predict shows called-it/missed, no points |
| Who Am I? | guess own card | 100 | no comeback promise (turn rotation) |
| Deep Talk | none — conversation | none | results no longer crown a winner/champion |

Cross-cutting:
- Every reveal shows "Points this round" with the real gain per player
  (difficulty multiplier and comeback double included), or "no points".
- Points-off mode: no winner declared, scores hidden, note shown.
- Comeback (final-round double, announced, lone last place, 3+ players)
  only in games where last place can actually score that round:
  faking, secret, lie, twotruths, caption, mostlikely, bomb, emoji.
  Removed from forehead/whoami/truthdare (fixed turn may never reach
  last place) and from no-point games; config toggle + help note match.
- WYR defend phase no longer leaks match/compat/history before reveal.
- Just One clue equal to one word of a multi-word answer now rejected
  (was a flaky-test find: "cha" clue for "cha stall" slipped through).
- Result card + share text: no winner band/medals/scores for no-point
  or points-off games; compatibility % still shown.
- Config: difficulty/scoring controls hidden for no-point games.
