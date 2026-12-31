import { z } from 'zod';

export type FieldType = 'channel' | 'channels' | 'role' | 'roles' | 'text' | 'number' | 'choice' | 'switch' | 'pairs' | 'replies' | 'rules' | 'items';

export interface RolePair {
  when: string;
  then: string;
  mode: 'add' | 'remove';
}

export interface AutoReply {
  word: string;
  text: string;
}

export const EVENTS = ['join', 'leave', 'boost', 'level', 'voice', 'reaction', 'unreaction'] as const;

export interface EventRule {
  on: (typeof EVENTS)[number];
  match: string;
  do: 'message' | 'add' | 'remove';
  channel: string | null;
  role: string | null;
  text: string;
}

export type Item = Record<string, string | number | null>;
export type FieldValue = string | string[] | number | boolean | null | RolePair[] | AutoReply[] | EventRule[] | Item[];
export type Values = Record<string, FieldValue>;

export interface Field {
  key: string;
  type: FieldType;
  label: string;
  hint?: string;
  fallback: FieldValue;
  required?: boolean;
  min?: number;
  max?: number;
  unit?: string;
  options?: Array<[string, string]>;
  pattern?: string;
  item?: Field[];
}

export interface ExtraAction {
  id: string;
  label: string;
}

export interface ExtraDef {
  id: string;
  label: string;
  emoji: string;
  icon: string;
  category: 'security' | 'moderation' | 'members' | 'fun' | 'tools';
  description: string;
  commands: string[];
  fields: Field[];
  actions?: ExtraAction[];
}

const id = z.string().regex(/^\d{17,20}$/);

export const empty = (v: FieldValue): boolean => v === null || v === '' || (Array.isArray(v) && v.length === 0);

const TYPES: Record<FieldType, (f: Field) => z.ZodType> = {
  channel: () => id.nullable(),
  role: () => id.nullable(),
  channels: (f) => z.array(id).max(f.max ?? 25),
  roles: (f) => z.array(id).max(f.max ?? 25),
  text: (f) => (f.pattern ? z.string().trim().max(f.max ?? 1000).regex(new RegExp(f.pattern)) : z.string().trim().max(f.max ?? 1000)),
  number: (f) => z.number().int().min(f.min ?? 0).max(f.max ?? 1000),
  choice: (f) => z.enum((f.options ?? []).map(([v]) => v) as [string, ...string[]]),
  switch: () => z.boolean(),
  pairs: (f) => z.array(z.object({ when: id, then: id, mode: z.enum(['add', 'remove']) }).strict().refine((p) => p.when !== p.then)).max(f.max ?? 25),
  replies: (f) =>
    z
      .array(z.object({ word: z.string().trim().min(1).max(80), text: z.string().trim().min(1).max(1500) }).strict())
      .max(f.max ?? 25)
      .refine((list) => new Set(list.map((r) => r.word.toLowerCase())).size === list.length),
  rules: (f) =>
    z
      .array(
        z
          .object({ on: z.enum(EVENTS), match: z.string().trim().max(80), do: z.enum(['message', 'add', 'remove']), channel: id.nullable(), role: id.nullable(), text: z.string().trim().max(1000) })
          .strict()
          .refine((r) => (r.do === 'message' ? Boolean(r.channel && r.text) : Boolean(r.role) && r.on !== 'leave'))
          .refine((r) => (r.on.endsWith('reaction') ? r.match !== '' : r.on !== 'level' || /^\d{0,4}$/.test(r.match)))
      )
      .max(f.max ?? 25),
  items: (f) =>
    z
      .array(z.object(Object.fromEntries((f.item ?? []).map((sub) => [sub.key, TYPES[sub.type](sub)]))).strict().refine((row) => (f.item ?? []).every((sub) => !sub.required || !empty(row[sub.key] as FieldValue))))
      .max(f.max ?? 25),
};

export const fieldSchema = (f: Field): z.ZodType => TYPES[f.type](f);

export const patchSchema = (def: ExtraDef) => z.object(Object.fromEntries(def.fields.map((f) => [f.key, fieldSchema(f).optional()]))).strict();

export const defaults = (def: ExtraDef): Values => Object.fromEntries(def.fields.map((f) => [f.key, f.fallback]));

export const missingFields = (def: ExtraDef, values: Values): Field[] => def.fields.filter((f) => f.required && empty(values[f.key] ?? null));
