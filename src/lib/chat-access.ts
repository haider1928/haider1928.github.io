export function canAccessConversation(ownerId: string | null | undefined, viewerId: string | null) {
  return Boolean(ownerId && viewerId && ownerId === viewerId);
}
