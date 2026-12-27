'use client';

import {
  achievementEditSchema,
  type AchievementEdit,
  type OwnerAchievement,
} from '@portfolio/contracts';
import {
  addAchievement,
  deleteAchievement,
  getAchievements,
  orderAchievements,
  saveAchievement,
} from '@/lib/api';
import { DatedEntries, type Kind } from './dated-entries';

const kind: Kind<AchievementEdit, OwnerAchievement> = {
  id: 'achievements',
  title: 'Achievements',
  noun: 'Achievement',
  fields: [
    { name: 'title', label: 'Title', type: 'text' },
    { name: 'organisation', label: 'Organisation', type: 'text' },
    { name: 'url', label: 'Link', type: 'url' },
    { name: 'date', label: 'Date', type: 'date' },
  ],
  blank: {
    title: '',
    organisation: '',
    url: '',
    date: '',
    hidden: false,
  },
  valuesOf: entry => ({
    title: entry.title,
    organisation: entry.organisation,
    url: entry.url ?? '',
    date: entry.date,
    hidden: entry.hidden,
  }),
  parse: value => achievementEditSchema.parse(value),
  get: getAchievements,
  add: addAchievement,
  save: saveAchievement,
  remove: deleteAchievement,
  order: orderAchievements,
  list: saved =>
    (saved as Awaited<ReturnType<typeof addAchievement>>).achievements,
};

export function AchievementsEditor() {
  return <DatedEntries kind={kind} />;
}
