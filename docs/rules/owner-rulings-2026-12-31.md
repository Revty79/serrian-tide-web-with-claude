# The owner's 50 rulings, December 31, 2026

Copied from the owner's message. They are the newest word: where an older document in this folder says something else, these count. What was already right, what changed and what is still open is in [owner-rulings-status-2026-12-31.md](owner-rulings-status-2026-12-31.md).

## Anatomy and healing

1. Total Health at 0 causes unconsciousness. At −1 the character dies, even if vital parts remain healthy.
2. Neck normally shares Head's hit location. A separately defined Neck follows Head rules, unconscious at 0 and dead at −1.
3. Cephalothorax follows Head rules.
4. Tail, Claw, Foot, Fin and Fin Skirt become unusable at 0 local Health.
5. Headless creatures without a vital equivalent use total Health for unconsciousness at 0 and death at −1.
6. Separate anatomical body parts with Health pools from hit-location entries. Multiple entries can point to one part. Apply whole-body damage once per distinct part and deduct the sum from total Health once. A Human with six parts taking 4 each loses 24 total, even if ten hit-location results map to those six parts. No extra 4. Support custom creature anatomy. Preserve existing IDs and mappings, preview ambiguous migrations and prevent duplicate deductions on single-pool bodies.
7. Restore local Health and total Health by the amount actually healed, respecting each maximum. A 5-point treatment on an arm missing 3 restores 3 locally and up to 3 total. Redirect surplus only if the method allows it. Salves stay local. Discard unused points. Exceed maximums only by explicit effect.
8. Follow the healing effect's wording. Most whole-body healing applies per injured part. A 5-point potion can restore 30 total across six sufficiently injured parts.

## Recovery and Initiative

9. Once all causes of unconsciousness clear, use a recovery roll subject to G.O.D. discretion. Full automation wakes the character immediately. Preserve G.O.D. override.
10. Regaining consciousness mid-Round grants half normal Initiative immediately.
11. Same-Round paralysis freezes remaining Initiative. Resume the balance without another grant. Starting with 12 and spending 4 leaves 8 on recovery.
12. If already paralyzed at the start of a new Round, recovery that Round grants half normal Initiative immediately. Preserve existing debt handling and prevent duplicate grants.

## Combat and movement

13. Unconscious holders release immediately. Paralysis preserves the hold, but a captive can declare escape and spend 1 Initiative without rolling.
14. Moving with a captive uses normal carrying and encumbrance rules.
15. A holder can attack another opponent with a free limb or suitable ability.
16. The holder wins escape ties unless only the escaper rolled 00 (100). In that tied case the escaper wins.
17. If both roll 00 and tie, the holder wins.
18. Forced interruption charges the full current step only. If 1 of 3 was paid, charge 2 more. Never charge an unstarted step.
19. Voluntary cancellation charges only the amount already spent.
20. With one functioning arm, attacking, drawing and reloading a two-handed weapon each cost double Initiative.
21. During combat allow Quintessence for rerolls and Fate Points. Block Experience spending and advancement through Quintessence, including converting it for new skills in combat.

## Casting

22. Outside combat retain casting rolls, successes, mana costs and effects. Omit Initiative.
23. Before Master, defending while continuing to cast requires Combat Casting. At Master and above, a caster without it can defend normally.
24. Before Master, any Combat Casting skill value permits an attempt. A success allows a normal defense while continuing the spell.
25. On failure before Master, let the caster abandon the spell to defend or continue without defending.
26. Master and higher ranks roll Combat Casting for a bonus. Success adds its full percentage to the defense roll. Dodge 45% plus Combat Casting 30% gives 75%.
27. Failure at Master or above still permits normal defense while continuing to cast.
28. Special Abilities require activation rolls only when explicitly specified. Passive abilities work automatically.

## Poison and progression

29. Build a shared poison and venom system for creatures including the Rattlesnake. The specific Rattlesnake effect remains undefined. Keep G.O.D. adjudication until defined.
30. CON 40 automatically grants fixed, passive Poison Resistance. It does not grow or grant Poison Immunity. Poison Immunity is a separate Special Ability with its own progression. Keep the records independent.
31. Use the existing derived ability description for Poison Resistance. Locate and cite it before implementing the effect. If missing, flag it. Do not substitute the Poison Immunity description.
32. *Settled further in [the added rulings](owner-rulings-added-2026-12-31.md). The double cost is no longer put off: see [January 1](owner-rulings-2027-01-01.md#attributes-past-the-maximum).* Enforce racial Attribute limits for normal advancement. Magic may exceed them. Evolution is separate and cannot bypass them. Defer double-cost Quintessence purchases above the cap to a future update.

## Environment, equipment and campaign settings

33. Traps affect everyone in their effective area, including player characters, NPCs and creatures.
34. Allow exceeding carrying capacity with a movement penalty.
35. *Settled further in [the added rulings](owner-rulings-added-2026-12-31.md).* Each 10% over capacity reduces movement by 20% of normal. At 10%, 20%, 30%, 40% and 50% over, movement remaining is 80%, 60%, 40%, 20% and 0% respectively. Avoid negative movement.
36. Multiple armor pieces may cover the same part only on different armor layers. Keep mechanical layers distinct from cosmetic wardrobe layers.
37. Valid layers provide full combined protection. Padding 2 plus plate 6 gives 8 on the covered part.
38. Preserve fractional currency exactly and show the remainder. Spending 0.15 from 1 leaves 0.85.
39. At campaign setup the G.O.D. selects given or rolled Fate Points and sets rounding up or down where applicable. For rolled points the G.O.D. selects full or half face value. The player rolls 1d10 and the system awards the calculated result. A 7 gives 7, 4 or 3 respectively for full, half rounded up or half rounded down. This replaces the earlier range proposal.
40. Area spells automatically affect everyone in the mapped area. No mandatory manual target selection.
41. Players can choose public, private or selectively shared rolls subject to G.O.D. enforcement. The G.O.D. always sees every roll. Enforce visibility in delivery and history.

## Retain these calculations

42. Ranged hit modifiers are +10% short, unchanged medium, −10% long.
43. Casting Initiative equals half the mana cost rounded up. A cost of 15 takes 8 Initiative.
44. Keep the existing mastery-based mana reductions. Distinguish base and effective costs when reviewing spell data.
45. Quintessence costs are 5 per Attribute point, 10 per Fate Point, 25 per quarter step and 1 per 10 Experience. Respect rules 21 and 32.
46. Add modifiers to the same statistic. +10%, +15% and −5% give +20%.
47. Each attack success lands one projectile and each defense success cancels one hit. Never exceed projectiles fired or go below zero. Five fired with four attack successes and two defense successes gives two hits.
48. Use the percentile attack roll's ones digit for the target's hit-location table. An 87 uses entry 7.
49. Apply recovered Dexterity and Movement immediately, including while in Initiative debt.
50. Reduce damage in order through armor, resistance, natural Soak, then temporary Soak. Round fractional damage up once at the end. Never round between stages.

## Verification and handoff

- Map each ruling to existing code and tests. Identify what already passes, what changed and what still requires a decision. Check live actions, persisted state and multiplayer behavior alongside formula tests.
- Prioritize anatomy mapping before damage and healing changes. Test a six-part Human with repeated hit mappings, custom creatures, a single Health pool, localized surplus, whole-body healing and incapacitation from effects.
- Exercise both casting tiers, both 00 tie cases, recovery across Round boundaries, changed campaign settings, roll privacy and combined fractional protection. Verify corrections survive imports of Cody's work.
- Use existing documented rules for details these answers leave open. Flag gaps such as partial encumbrance increments, an undefined recovery roll or overlapping poison effects. Do not invent defaults or block unrelated work.
- Report tested examples, actual commands and outcomes, migration impact, changed files, commit references and remaining manual mechanics. Distinguish owner decisions from implementation and playtest status. Keep the separate spell discrepancy review open.
