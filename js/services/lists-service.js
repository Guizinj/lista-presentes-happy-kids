import { supabase } from "../supabase-client.js";

function getClient() {
  if (!supabase) {
    throw new Error("Configure o Supabase antes de gerenciar listas.");
  }

  return supabase;
}

export async function createGiftList({ childName, eventDate }) {
  const { data, error } = await getClient()
    .from("gift_lists")
    .insert({ child_name: childName.trim(), event_date: eventDate })
    .select("id, child_name, event_date, public_slug")
    .single();

  if (error) throw error;
  return { ...data, item_count: 0 };
}

export async function getGiftLists() {
  const client = getClient();
  const columns = "id, child_name, event_date, public_slug, created_at";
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

export async function updateGiftList(id, { childName, eventDate }) {
  const { data, error } = await getClient()
    .from("gift_lists")
    .update({ child_name: childName.trim(), event_date: eventDate })
    .eq("id", id)
    .select("id, child_name, event_date, public_slug")
    .single();

  if (error) throw error;
  return data;
}

export async function deleteGiftList(id) {
  const { data, error } = await getClient()
    .from("gift_lists")
    .delete()
    .eq("id", id)
    .select("id")
    .single();

  if (error) throw error;
  return data;
}
