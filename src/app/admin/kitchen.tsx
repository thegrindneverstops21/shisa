import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

async function loadTickets() {
  const { data, error } = await supabase.from("orders")
    .select("id,order_number,fulfilment,status,placed_at,preparing_at,special_instructions,order_items(item_name_snapshot,quantity,instructions_snapshot,order_item_options(option_name_snapshot))")
    .in("status", ["placed", "accepted", "preparing", "ready"]).order("placed_at");
  if (error) throw new Error("Could not load kitchen tickets.");
  return data || [];
}

type Ticket = Awaited<ReturnType<typeof loadTickets>>[number];
const columns = [
  { label: "Incoming", statuses: ["placed", "accepted"] },
  { label: "Preparing", statuses: ["preparing"] },
  { label: "Ready", statuses: ["ready"] },
];

function nextStatus(ticket: Ticket) {
  if (ticket.status === "placed") return "accepted";
  if (ticket.status === "accepted") return "preparing";
  if (ticket.status === "preparing") return "ready";
  if (ticket.status === "ready") return ticket.fulfilment === "delivery" ? "out_for_delivery" : "completed";
  return null;
}

export default function KitchenDisplay() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const client = useQueryClient();
  const tickets = useQuery({ queryKey: ["kitchen-orders"], queryFn: loadTickets, refetchInterval: 15000 });
  const advance = useMutation({
    mutationFn: async (input: { id: string; status: string }) => {
      const { error } = await supabase.from("orders").update({ status: input.status }).eq("id", input.id);
      if (error) throw new Error("Could not advance this ticket.");
    },
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["kitchen-orders"] }); await client.invalidateQueries({ queryKey: ["admin-orders"] }); },
  });
  useEffect(() => {
    const channel = supabase.channel("admin-kitchen-live").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
      void client.invalidateQueries({ queryKey: ["kitchen-orders"] });
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [client]);
  return <ScrollView contentContainerStyle={{ gap: theme.spacing.lg }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }}>Kitchen</Text>
    {tickets.isLoading && <Text style={{ color: colors.textMuted }}>Loading tickets...</Text>}
    {tickets.isError && <Text style={{ color: colors.danger }}>{tickets.error.message}</Text>}
    {advance.isError && <Text style={{ color: colors.danger }}>{advance.error.message}</Text>}
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.lg }}>
      {columns.map((column) => <View key={column.label} style={{ flexGrow: 1, flexBasis: 240, gap: theme.spacing.md }}>
        <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{column.label}</Text>
        {tickets.data?.filter((ticket) => column.statuses.includes(ticket.status)).map((ticket) => <KitchenTicket key={ticket.id} ticket={ticket} pending={advance.isPending} onAdvance={() => {
          const status = nextStatus(ticket);
          if (status) advance.mutate({ id: ticket.id, status });
        }} />)}
      </View>)}
    </View>
  </ScrollView>;
}

function KitchenTicket({ ticket, pending, onAdvance }: { ticket: Ticket; pending: boolean; onAdvance: () => void }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const started = ticket.preparing_at || ticket.placed_at;
  const minutes = Math.max(0, Math.floor((now - new Date(started).getTime()) / 60000));
  return <View style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{ticket.order_number}</Text>
    <Text style={{ color: colors.textMuted }}>{ticket.fulfilment.replaceAll("_", " ")} · {ticket.status} · {minutes} min</Text>
    <Text style={{ color: colors.textMuted }}>Received {new Date(ticket.placed_at).toLocaleTimeString()}</Text>
    {ticket.special_instructions && <Text style={{ color: colors.danger }}>{ticket.special_instructions}</Text>}
    {ticket.order_items?.map((item, index) => <View key={`${ticket.id}-${index}`} style={{ gap: theme.spacing.xs }}>
      <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{item.quantity} × {item.item_name_snapshot}</Text>
      {item.order_item_options?.map((option, optionIndex) => <Text key={optionIndex} style={{ color: colors.textMuted }}>• {option.option_name_snapshot}</Text>)}
      {item.instructions_snapshot && <Text style={{ color: colors.danger }}>{item.instructions_snapshot}</Text>}
    </View>)}
    <Pressable disabled={pending} onPress={onAdvance} style={{ backgroundColor: colors.primary, padding: theme.spacing.md, borderRadius: theme.radius.md }}>
      <Text style={{ color: colors.primaryText }}>{nextStatus(ticket)?.replaceAll("_", " ")}</Text>
    </Pressable>
  </View>;
}
