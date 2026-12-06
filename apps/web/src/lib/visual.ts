/** 每篇作文固定一种封面色，书架和编辑页共享，刷新后不会变。 */
const COVER_COUNT = 6;

export function coverTone(id: string): number {
  // FNV-1a：UUID 前缀相同，简单累加会让相邻 id 落到同一种颜色。
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % COVER_COUNT;
}
