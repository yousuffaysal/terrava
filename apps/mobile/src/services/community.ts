/**
 * Community reports (S12). Reading uses the `community_feed` function; posting,
 * likes and "I saw this too" confirmations go straight to tables under RLS.
 * Three confirmations from other travellers verify a report (database trigger).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { useSession } from './auth';

export type Reaction = 'like' | 'confirm';

export function useMyReactions() {
  const session = useSession();
  return useQuery({
    queryKey: ['community-reactions', session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.from('community_reactions').select('post_id, kind');
      if (error) throw error;
      return new Set(data.map((r) => `${r.post_id}:${r.kind}`));
    },
  });
}

export function useReact() {
  const session = useSession();
  const qc = useQueryClient();
  const key = ['community-reactions', session?.user.id];
  return useMutation({
    mutationFn: async ({ postId, kind, on }: { postId: string; kind: Reaction; on: boolean }) => {
      if (!session) throw new Error('signin');
      const q = on
        ? supabase.from('community_reactions').delete().match({ post_id: postId, user_id: session.user.id, kind })
        : supabase.from('community_reactions').insert({ post_id: postId, user_id: session.user.id, kind });
      const { error } = await q;
      if (error) throw error;
    },
    onMutate: async ({ postId, kind, on }) => {
      const prev = qc.getQueryData<Set<string>>(key);
      const next = new Set(prev);
      if (on) next.delete(`${postId}:${kind}`);
      else next.add(`${postId}:${kind}`);
      qc.setQueryData(key, next);
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ['community'] });
    },
  });
}

/** Upload a picked photo to community/<user id>/… and return its storage path. */
async function uploadPhoto(userId: string, uri: string, mime: string) {
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const body = await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage.from('community').upload(path, body, { contentType: mime, upsert: false });
  if (error) throw error;
  return path;
}

export function useCreatePost() {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { body: string; destinationId?: string; photo?: { uri: string; mime: string } }) => {
      if (!session) throw new Error('signin');
      const photo_path = p.photo ? await uploadPhoto(session.user.id, p.photo.uri, p.photo.mime) : null;
      const { error } = await supabase.from('community_posts').insert({
        author_id: session.user.id,
        destination_id: p.destinationId ?? null,
        body: p.body.trim().slice(0, 1000),
        photo_path,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['community'] }),
  });
}
