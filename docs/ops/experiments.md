# A/B tests (MSJ-79)

1. Add the experiment to `data/experiments.json`: variants (the first is the control), `goal` (an analytics
   event such as `itinerary_generated` or `plan_from_destination`), `active: false`.
2. In the component: `const v = useExperiment('home-hero-cta')` and render by `v`.
3. Set `active: true`, build, deploy. Each device keeps its variant; exposure (`experiment_view`) is recorded only for
   visitors who accepted analytics.
4. Read results as an admin: `select * from public.experiment_results('home-hero-cta', 'itinerary_generated', 30);`
   (variant, sessions, converted, conversion %).
5. Decide only with enough data: as a rule of thumb, at least a few hundred sessions per variant and a difference that
   holds for two weeks. Then remove the losing variant and set the experiment inactive.

No experiment is active today. `home-hero-cta` is prepared and off.
