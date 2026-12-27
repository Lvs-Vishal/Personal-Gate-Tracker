import { parseISODate } from './dateAndStats.ts';

export interface DistractionTip {
  id: number;
  tag: string;
  text: string;
}

export const DISTRACTION_TIPS: DistractionTip[] = [
  {
    id: 1,
    tag: 'Stuck loop',
    text: "Hit something hard? Don't open YouTube — write the doubt down in one line and switch to a different topic instead.",
  },
  {
    id: 2,
    tag: 'Breaks',
    text: 'Open-ended breaks become hours. Set a timer for your break too, not just your focus session.',
  },
  {
    id: 3,
    tag: 'Breaks',
    text: 'Decide your break activity BEFORE you start studying, not during the break when willpower is lowest.',
  },
  {
    id: 4,
    tag: 'Phone',
    text: 'Phone face-down and out of reach, even if you need it for hotspot or internet.',
  },
  {
    id: 5,
    tag: 'Mindset',
    text: "One slip doesn't erase the trend. Log it honestly and keep going — hiding data is what turns one bad day into a bad week.",
  },
  {
    id: 6,
    tag: 'YouTube',
    text: 'Watching a lecture on YouTube? Bookmark the direct playlist URL and turn off home feed history so one click never turns into three videos.',
  },
  {
    id: 7,
    tag: 'Starting',
    text: "Don't negotiate a 4-hour block when you feel flat. Commit to 10 focused minutes on a single PYQ; starting breaks most resistance.",
  },
  {
    id: 8,
    tag: 'Environment',
    text: 'Keep Steam, Discord, and social media logged out on your study browser profile. Extra friction beats trying to resist in the moment.',
  },
  {
    id: 9,
    tag: 'Sleep',
    text: 'Charge your phone across the room before bed. Ten minutes of scrolling in bed quietly taxes the next morning’s first study block.',
  },
  {
    id: 10,
    tag: 'Planning',
    text: 'If you wake up deciding what to study, you will stall. Lock one specific subject, time, and first action the night before.',
  },
  {
    id: 11,
    tag: 'PYQs',
    text: 'Getting a GATE PYQ wrong is useful data, not a signal to check Instagram. Circle the step where you broke down and attempt one more.',
  },
  {
    id: 12,
    tag: 'Urges',
    text: 'When the urge to escape hits, leave your chair for 60 seconds and drink water instead of opening a new tab. Most urges peak fast.',
  },
  {
    id: 13,
    tag: 'Desk',
    text: 'Clear everything off your desk except notebook, pen, calculator, and the active lecture tab. Visual clutter invites context switching.',
  },
  {
    id: 14,
    tag: 'Tabs',
    text: 'Run one browser window with fullscreen lecture playback. Every visible tab is a micro-exit waiting for a confusing formula.',
  },
  {
    id: 15,
    tag: 'Gaming',
    text: 'Keep gaming strictly on weekends after your weekly log is filled. Treating it as a scheduled reward removes the mid-week guilt loop.',
  },
  {
    id: 16,
    tag: 'All-or-nothing',
    text: 'Missed your 07:00 start? Do not declare the day ruined. A messy 1.5-hour session protects your streak and keeps tomorrow easy to start.',
  },
  {
    id: 17,
    tag: 'Accountability',
    text: 'Share raw numbers — hours and zero days — not excuses. Putting the honest summary in front of one friend cuts drift fast.',
  },
  {
    id: 18,
    tag: 'Re-entry',
    text: 'Coming back from a distraction? Close the tab silently without lecturing yourself. Note the trigger word in one line and resume the clock.',
  },
];

export function getDailyTipIndex(dateStr: string, count: number = DISTRACTION_TIPS.length): number {
  if (count <= 0) return 0;
  const days = Math.floor(parseISODate(dateStr).getTime() / (24 * 60 * 60 * 1000));
  return ((days % count) + count) % count;
}

export function getNextTipIndex(currentIndex: number, count: number = DISTRACTION_TIPS.length): number {
  if (count <= 0) return 0;
  return (Math.max(0, Math.floor(currentIndex)) + 1) % count;
}
