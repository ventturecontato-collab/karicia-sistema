import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLeads } from "@/hooks/useLeads";
import ConversationList from "./ConversationList";

const CRMConversations = () => {
  const [search, setSearch] = useState("");
  const { data: result } = useLeads({ search: search || undefined, pageSize: 500 });
  const leads = result?.data ?? [];
  const snippets = result?.snippets;
  const navigate = useNavigate();
  const [channelFilter, setChannelFilter] = useState<"all" | "whatsapp" | "manual">("all");

  const handleSelect = (id: string) => {
    navigate(`/crm/chat/${id}`);
  };

  return (
    <div className="flex h-[calc(100vh-220px)] overflow-hidden rounded-xl border bg-card">
      {/* Left - conversation list */}
      <div className="w-full">
        <ConversationList
          leads={leads}
          selectedId={null}
          onSelect={handleSelect}
          search={search}
          onSearch={setSearch}
          channelFilter={channelFilter}
          onChannelFilter={setChannelFilter}
          snippets={snippets}
        />
      </div>
    </div>
  );
};

export default CRMConversations;
