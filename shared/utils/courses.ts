export const courseStates: Record<string, string> = { BORRADOR: 'Borrador', PUBLICADO: 'Publicado', ARCHIVADO: 'Archivado' }
export const levels = ['MODULO', 'UNIDAD', 'SESION', 'LECCION']
export const levelNames: Record<string, string> = { MODULO: 'Módulo', UNIDAD: 'Unidad', SESION: 'Sesión', LECCION: 'Lección' }
export const materialTypes: Record<string, string> = {
  pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}
export const maxMaterial = 100 * 1024 * 1024
export const extension = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''
export function childKinds(parent?: string) {
  return levels.slice(parent ? levels.indexOf(parent) + 1 : 0)
}
export function outline<T extends { id: string, parentId: string | null, position: number }>(nodes: T[]) {
  const ordered: { item: T, depth: number, first: boolean, last: boolean }[] = []
  function append(parent: string | null, depth: number) {
    const children = nodes.filter(n => n.parentId === parent).sort((a, b) => a.position - b.position)
    children.forEach((item, i) => {
      ordered.push({ item, depth, first: !i, last: i === children.length - 1 })
      append(item.id, depth + 1)
    })
  }
  append(null, 0)
  return ordered
}
