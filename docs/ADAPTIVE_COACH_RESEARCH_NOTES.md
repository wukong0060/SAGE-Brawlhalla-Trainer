# Adaptive Coach research notes — Forge 1.2.0

## Purpose

This note records how the user-supplied research pack informed the Adaptive Practice Studio. It is a design register, not an endorsement of every community claim and not an attempt to reproduce third-party code.

## Source set supplied for this iteration

- Flexhalla: https://flexhalla.com/
- Reddit community: https://www.reddit.com/r/Brawlhalla/
- Reddit discussion, neural-network agent: https://www.reddit.com/r/Brawlhalla/comments/1ogjdrk/making_an_aibot_with_neural_network/
- Reddit discussion, procedural learning agent: https://www.reddit.com/r/Brawlhalla/comments/1hc7or1/me_and_my_friend_tried_making_a_procedural/
- Reddit discussion, player improvement: https://www.reddit.com/r/Brawlhalla/comments/1rs59zo/how_do_you_actually_become_good_at_this_game/
- Reddit discussion, defensive fundamentals: https://www.reddit.com/r/Brawlhalla/comments/1x0ev6d/defensive_fundamentals_in_brawlhalla/
- GitHub RL agent: https://github.com/janu000/brawlhalla-rl-agent
- GitHub ML project: https://github.com/Tiger767/ML-Brawlhalla
- Steam Workshop guide: https://steamcommunity.com/sharedfiles/filedetails/?id=2200688410

The attached research pack also contained an AI-generated summary of Reddit discussions. That summary itself warns that generated summaries may be inaccurate. It is treated as a lead to inspect, not as a verified survey or authoritative game reference. Links that were not directly reviewed remain reference leads only.

## Verified repository README observations

### janu000/brawlhalla-rl-agent

The GitHub repository metadata marks this repository as archived. Its README labels the project discontinued and provided as-is for educational and archival purposes. The README describes a screen-observation pipeline with simulated keyboard/mouse input and a reinforcement-learning agent. It also says the project may need updates for later game and Python versions.

Forge does not import this code, run it, or connect to a live game. It is retained as a research reference for the general distinction between observation, training data and automated action.

### Tiger767/ML-Brawlhalla

The README describes the project as an experiment rather than a competitive tool. It says the game is observed through screenshots and actions are sent through keypresses, and that the training environments are not published. It documents simplified experimental trials and mixed results; those historical results are not treated as evidence that an agent is currently competitive or a useful human coach.

Forge does not import this code or implement its screen-to-keypress loop.

## Product decisions derived from the research

| Research theme | Forge response | Boundary |
|---|---|---|
| Replay analysis can surface recurring observations | Existing Coach Desk and Match Notebook remain the evidence layer | Input samples do not prove position, intent, hit-confirmation or skill |
| Practice should focus on a small learning goal | Adaptive Studio builds one 15/20/30-minute session around one Training Studio blueprint | Each suggestion is optional and inspectable |
| Progress should inform the next practice | Local session history, cycle reflections and recommendation feedback influence future suggestions | Self-report is not a verified performance metric |
| AI/self-play can be explored as a research topic | Documented as an external research area | No in-game agent, simulated controls, process access or ranked/public automation is included |
| Community coaching and replay review add context | Users can retain their own notes and evidence | Forge does not claim to replace human coaching or live opponent adaptation |

## Adaptive recommendation rules

1. An active three-session Practice Cycle takes priority to avoid switching goals mid-cycle.
2. A completed cycle with low self-rated clarity or an outcome of `unclear` / `needs-more-practice` suggests a simpler observation plan.
3. A completed cycle with higher self-rated clarity and a `clearer` outcome may suggest a different review lens. This is explicitly not a mastery claim.
4. Repeated `too-hard` feedback shifts the next suggestion to a simpler plan; repeated `not-useful` feedback offers a different plan.
5. When a replay snapshot is available, the suggestion follows the replay's available evidence fields (for example, sparse input data or recorded KO markers), not a guessed weakness.
6. With limited local history, Forge starts with a foundation observation session.

All rules are local and deterministic. Recommendations are accompanied by their reason and evidence label. There is no connected generative AI model in this build.

## Explicit non-goals

- No game-process inspection, memory reading/writing or injection.
- No simulated keyboard/mouse input or screen-to-control agent.
- No live ranked/public-match automation.
- No weapon-specific moves, move timings, combo routes or combat execution instructions in the coaching curriculum.
- No claims that an AI agent can replace human opponent reading, coaching or adaptation.
