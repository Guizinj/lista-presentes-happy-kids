import { supabase } from "../supabase-client.js";

function getClient() {
  if (!supabase) {
    throw new Error("Configure o Supabase antes de gerenciar listas.");
  }

  return supabase;
}

const LIST_COLUMNS = "id, child_name, event_date, public_slug, cover_image_url, cover_image_path";

export async function createGiftList({ id, childName, eventDate, coverImageUrl = null, coverImagePath = null }) {
  const { data, error } = await getClient()
    .from("gift_lists")
    .insert({
      ...(id ? { id } : {}),
      child_name: childName.trim(), event_date: eventDate,
      cover_image_url: coverImageUrl, cover_image_path: coverImagePath,
    })
    .select(LIST_COLUMNS)
    .single();

  if (error) throw error;
  return { ...data, item_count: 0 };
}

export async function getGiftLists() {
  const client = getClient();
  const columns = `${LIST_COLUMNS}, created_at`;
  const { data, error } = await client
    .from("gift_lists")
    .select(`${columns}, gift_items(count)`)
    .order("created_at", { ascending: false });

  if (error) {
    // A prévia não deve impedir o acesso às listas se a contagem não estiver disponível.
    const fallback = await client.from("gift_lists").select(columns)
      .order("created_at", { ascending: false });
    if (fallback.error) throw fallback.error;
    return (fallback.data || []).map((list) => ({ ...list, item_count: null }));
  }

  return (data || []).map(({ gift_items: itemCounts, ...list }) => {
    const count = Array.isArray(itemCounts) && itemCounts.length === 0 ? 0 : itemCounts?.[0]?.count;
    return { ...list, item_count: Number.isSafeInteger(count) && count >= 0 ? count : null };
  });
}

export async function updateGiftList(id, { childName, eventDate, coverImageUrl, coverImagePath }) {
  const changes = { child_name: childName.trim(), event_date: eventDate };
  if (coverImageUrl !== undefined && coverImagePath !== undefined) {
    changes.cover_image_url = coverImageUrl;
    changes.cover_image_path = coverImagePath;
  }
  const { data, error } = await getClient()
    .from("gift_lists")
    .update(changes)
    .eq("id", id)
    .select(LIST_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteGiftList(id) {
  const { data, error } = await getClient()
    .from("gift_lists")
    .delete()
    .eq("id", id)
    .select("id, cover_image_path")
    .single();

  if (error) throw error;
  return data;
}
