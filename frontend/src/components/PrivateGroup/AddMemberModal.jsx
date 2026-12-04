import { useEffect, useState } from "react";
import api from "../../utils/axios";

export default function AddMemberModal({ groupId, groupName, existingMemberIds = [], onClose, onMemberAdded }) {
  const [mode, setMode] = useState("direct"); // 'direct' | 'invite'
  const [identifier, setIdentifier] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submitting, onClose]);

  useEffect(() => {
    const q = identifier.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get("/user/search", { params: { q } });
        const users = (res.data?.data || []).filter(
          (u) => !existingMemberIds.includes(String(u._id || u.user_id))
        );
        setSuggestions(users);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [identifier, existingMemberIds]);

  const submitUser = async (payload) => {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await api.post(`/private-group/${groupId}/members`, {
        ...payload,
        mode,
      });
      setSuccess(res.data?.message || (mode === "invite" ? "Invitation sent!" : "Member added!"));
      setIdentifier("");
      setSuggestions([]);
      if (mode === "direct" && onMemberAdded) {
        onMemberAdded(res.data?.data?.member);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add member.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError("Please enter a username or email.");
      return;
    }
    submitUser({ identifier: identifier.trim() });
  };

  return (
    <div className="glass-card-static p-7 w-full max-w-md mx-auto animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xl font-bold text-white">Add Member</h2>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Add someone to <span style={{ color: "var(--accent-light)" }}>{groupName}</span>
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn-secondary text-xs px-3 py-1.5 rounded-lg">
          Close
        </button>
      </div>

      {/* Mode Switch */}
      <div
        className="grid grid-cols-2 p-1 rounded-xl mb-5"
        style={{ background: "var(--surface-glass)", border: "1px solid var(--border-subtle)" }}
      >
        {[
          { id: "direct", label: "Add Directly" },
          { id: "invite", label: "Send Invite" },
        ].map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setMode(tab.id); setError(null); setSuccess(null); }}
              className="py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer border-0"
              style={{
                background: active ? "linear-gradient(135deg, var(--accent), #7c3aed)" : "transparent",
                color: active ? "#fff" : "var(--text-secondary)",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
        {mode === "direct"
          ? "Adds the user immediately to your circle and sends them a notification."
          : "Sends an in-app invitation notification that the user can accept or decline."}
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
            Search by Name, Username, or Email
          </label>
          <input
            type="text"
            value={identifier}
            onChange={(e) => { setIdentifier(e.target.value); setError(null); setSuccess(null); }}
            placeholder="e.g., alice or alice@example.com"
            className="input-field text-sm"
            autoFocus
            disabled={submitting}
          />
        </div>

        {/* Autocomplete Suggestions */}
        {searching && (
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>Searching users...</p>
        )}
        {suggestions.length > 0 && (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {suggestions.map((user) => {
              const uid = user._id || user.user_id;
              return (
                <div
                  key={uid}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl"
                  style={{ background: "var(--surface-glass)", border: "1px solid var(--border-subtle)" }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.profilePhoto ? (
                      <img
                        src={user.profilePhoto}
                        alt={user.fullname}
                        className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                      />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-pink))", color: "#fff" }}
                      >
                        {user.fullname?.charAt(0)?.toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{user.fullname}</p>
                      <p className="text-[11px] truncate" style={{ color: "var(--accent-light)" }}>@{user.username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitUser({ userId: uid })}
                    className="btn-primary text-xs px-3 py-1.5 rounded-lg flex-shrink-0"
                  >
                    {mode === "invite" ? "Invite" : "Add"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {error && (
          <div
            className="p-3 rounded-xl text-xs"
            style={{ color: "#fca5a5", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}
          >
            {error}
          </div>
        )}
        {success && (
          <div
            className="p-3 rounded-xl text-xs"
            style={{ color: "#86efac", background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}
          >
            {success}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary text-xs px-4 py-2" disabled={submitting}>
            Done
          </button>
          <button type="submit" className="btn-primary text-xs px-4 py-2" disabled={submitting || !identifier.trim()}>
            {submitting ? "Sending..." : mode === "invite" ? "Send Invite" : "Add Member"}
          </button>
        </div>
      </form>
    </div>
  );
}
