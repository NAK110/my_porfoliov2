'use client';

import {
  educationEditSchema,
  type EducationEdit,
  type OwnerEducation,
} from '@portfolio/contracts';
import {
  addEducation,
  deleteEducation,
  getEducation,
  orderEducation,
  saveEducation,
} from '@/lib/api';
import { DatedEntries, type Kind } from './dated-entries';

const kind: Kind<
  EducationEdit,
  OwnerEducation,
  Awaited<ReturnType<typeof addEducation>>
> = {
  id: 'education',
  title: 'Education',
  noun: 'Education',
  fields: [
    { name: 'title', label: 'Title', type: 'text' },
    { name: 'institution', label: 'Institution', type: 'text' },
    { name: 'url', label: 'Link', type: 'url' },
    { name: 'startDate', label: 'Start', type: 'date' },
    { name: 'endDate', label: 'End', type: 'date', clearable: true },
  ],
  blank: {
    title: '',
    institution: '',
    url: '',
    startDate: '',
    endDate: '',
    hidden: false,
  },
  valuesOf: entry => ({
    title: entry.title,
    institution: entry.institution,
    url: entry.url ?? '',
    startDate: entry.startDate,
    endDate: entry.endDate ?? '',
    hidden: entry.hidden,
  }),
  parse: value => educationEditSchema.parse(value),
  get: getEducation,
  add: addEducation,
  save: saveEducation,
  remove: deleteEducation,
  order: orderEducation,
  list: saved => saved.education,
};

export function EducationEditor() {
  return <DatedEntries kind={kind} />;
}
