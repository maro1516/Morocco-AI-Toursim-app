import { Tent, Landmark, Waves, MountainSnow, CookingPot, TreePalm, Moon, Snowflake, Wind, Sparkles, type LucideIcon } from 'lucide-react';

/**
 * One line-icon per trip mood (MSJ-390): the mood chips used raw emojis, which render differently on every
 * phone and clash with the lucide icons used everywhere else. Unknown ids get a neutral sparkle.
 */
const ICONS: Record<string, LucideIcon> = {
  dunes: Tent, medinas: Landmark, ocean: Waves, mountains: MountainSnow, food: CookingPot,
  'y-beach': TreePalm, 'y-nights': Moon, 'y-snow': Snowflake, 'y-adrenaline': Wind,
};

export default function MoodIcon({ id, className = 'w-5 h-5' }: { id: string; className?: string }) {
  const Icon = ICONS[id] ?? Sparkles;
  return <Icon className={`${className} text-gold-deep shrink-0`} aria-hidden="true" strokeWidth={1.75} />;
}
