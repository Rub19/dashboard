const ids = new Map<string, string>();

export function setCommandIds(list: Array<{ id: string; name: string }>): void {
  ids.clear();
  for (const c of list) ids.set(c.name, c.id);
}

export function cmd(path: string): string {
  const id = ids.get(path.split(' ')[0]);
  return id ? `</${path}:${id}>` : `\`/${path}\``;
}
