interface Item {
  readonly name: string;
  readonly text: string;
  readonly go?: { readonly label: string; readonly to: string };
  /** Only true for the edition on the owner's PC. */
  readonly pc?: true;
}

/**
 * What came with the last update. The booklet opens once for every `id`, so change it together with the list, and only for
 * something the owner would want to know.
 */
export const NEWS: { readonly id: string; readonly items: readonly Item[] } = {
  id: '2026-12-24',
  items: [
    {
      name: 'Team maker',
      text: 'Builds the strongest teams from the costumes you own, at the level you have them. Say who it should work for, who has to be on it, and what it fights.',
      go: { label: 'Make a team', to: '/maker' },
    },
    {
      name: 'What would help most',
      text: 'Battle shows which upgrade adds the most damage to the open team, and which costume you miss would add more.',
      go: { label: 'Open Battle', to: '/battle' },
    },
    {
      name: 'Your real stats',
      text: 'Until now everybody counted with example stats. Your screenshots can fill in the real ones, the way they did for your costumes.',
      go: { label: 'Read my stats', to: '/mine?page=stats' },
    },
    {
      name: 'Fill the team',
      text: 'Put one or two people on a board, and Teams finds the others.',
      go: { label: 'Open Teams', to: '/teams' },
    },
    {
      name: 'A team as a picture',
      text: 'Copy it in Teams, or right-click a cartridge to save it. Both sides are on it.',
    },
    {
      name: 'New pictures',
      text: 'A button in Settings brings in new costumes from GitHub.',
      go: { label: 'Open Settings', to: '/settings' },
      pc: true,
    },
    {
      name: 'Low copies count for less',
      text: 'Many skills are only listed at +5. A +0 of those used to hit like a +5 in Battle. Now it does about 60% of it, as it does in every skill where both are known, so some totals went down.',
    },
  ],
};
