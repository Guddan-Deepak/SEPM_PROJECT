import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/axios";

export default function GlobalSearchModal({ onClose }) {
  const [query, setQuery] = useState("");
  const [contentType, setContentType] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed && contentType === "all" && !fromDate && !toDate) {
      setResults([]);
      setTotal(0);
      setHasSearched(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get("/private-group/stories/search", {
          params: {
            ...(trimmed && { q: trimmed }),
            ...(contentType !== "all" && { contentType }),
            ...(fromDate && { from: fromDate }),
            ...(toDate && { to: toDate }),
          },
        });
        setResults(res.data?.data?.stories || []);
        setTotal(res.data?.data?.total || 0);
        setHasSearched(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, contentType, fromDate, toDate]);

  const jumpToCircle = (groupId) => {
    onClose();
    navigate(`/private-group?groupId=${groupId}`);
    window.dispatchEvent(new CustomEvent("frameit:select-circle", { detail: { groupId } }));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="glass-card-static w-full max-w-2xl p-6 max-h-[85vh] flex flex-col animate-fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-white">Search Across All Circles</h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Find any memory by title, text, author, month, year, type, or date range.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary text-xs px-3 py-1.5 rounded-lg"
          >
            Close
          </button>
        </div>

        <div className="space-y-3 mb-4">
          <div className="flex gap-2 flex-wrap">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Try "july 2015", a title, or author name...'
              className="input-field text-sm flex-1 min-w-[200px]"
            />
            <select
              value={contentType}
              onChange={(e) => setContentType(e.target.value)}
              className="input-field text-sm"
              style={{ width: "auto" }}
            >
              <option value="all">All types</option>
              <option value="text">Text</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
            </select>
          </div>
          <div className="flex items-center gap-2 flex-wrap text-xs" style={{ color: "var(--text-muted)" }}>
            <span>Memory between</span>
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => setFromDate(e.target.value)}
              className="input-field text-xs py-1.5 px-2.5"
              style={{ width: "auto", colorScheme: "dark" }}
            />
            <span>and</span>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
              className="input-field text-xs py-1.5 px-2.5"
              style={{ width: "auto", colorScheme: "dark" }}
            />
            {hasSearched && (
              <span className="ml-auto font-medium" style={{ color: "var(--accent-light)" }}>
                {total} {total === 1 ? "match" : "matches"}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {loading ? (
            <p className="text-center py-8 text-sm" style={{ color: "var(--accent-light)" }}>
              Searching your circles...
            </p>
          ) : !hasSearched ? (
            <div className="text-center py-10" style={{ color: "var(--text-muted)" }}>
              <div className="text-3xl mb-2">🔍</div>
              <p className="text-sm">Start typing or pick a filter to search all your circles.</p>
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-10" style={{ color: "var(--text-muted)" }}>
              <p className="text-sm">No matching stories found across your circles.</p>
            </div>
          ) : (
            results.map((story) => (
              <div
                key={`${story.group?._id}-${story._id}`}
                onClick={() => jumpToCircle(story.group?._id)}
                className="p-4 rounded-xl cursor-pointer transition-all"
                style={{
                  background: "var(--surface-glass)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full truncate"
                      style={{ background: "rgba(139,92,246,0.2)", color: "var(--accent-light)" }}
                    >
                      {story.group?.name}
                    </span>
                    <span className="text-[11px] uppercase font-semibold" style={{ color: "var(--text-muted)" }}>
                      {story.contentType}
                    </span>
                  </div>
                  <span className="text-[11px] flex-shrink-0" style={{ color: "var(--text-muted)" }}>
                    {new Date(story.memoryDate || story.createdAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </span>
                </div>
                {story.title && <h4 className="text-sm font-bold text-white mb-1">{story.title}</h4>}
                {story.text && (
                  <p className="text-xs line-clamp-2" style={{ color: "var(--text-secondary)" }}>
                    {story.text}
                  </p>
                )}
                <p className="text-[11px] mt-2" style={{ color: "var(--text-muted)" }}>
                  By {story.createdBy?.fullname} · Click to open circle →
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
