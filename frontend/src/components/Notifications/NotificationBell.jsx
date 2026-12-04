import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/axios";

function timeAgo(dateValue) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateValue).toLocaleDateString();
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  const fetchNotifications = useCallback(async (silent = true) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get("/notifications?limit=30");
      setNotifications(res.data?.data?.notifications || []);
      setUnreadCount(res.data?.data?.unreadCount || 0);
    } catch {
      // ignore transient poll errors
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(false);
    const interval = setInterval(() => fetchNotifications(true), 20000);
    const onFocus = () => fetchNotifications(true);
    const onRefresh = () => fetchNotifications(true);
    window.addEventListener("focus", onFocus);
    window.addEventListener("frameit:refresh-notifications", onRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("frameit:refresh-notifications", onRefresh);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) fetchNotifications(false);
  };

  const handleMarkRead = async (n) => {
    if (!n.read) {
      try {
        const res = await api.patch(`/notifications/${n._id}/read`);
        setNotifications((prev) => prev.map((item) => (item._id === n._id ? { ...item, read: true } : item)));
        setUnreadCount(res.data?.data?.unreadCount ?? Math.max(0, unreadCount - 1));
      } catch {
        // ignore
      }
    }
    if (n.group?._id && n.type !== "member_removed" && n.type !== "circle_invite") {
      setOpen(false);
      navigate(`/private-group?groupId=${n.group._id}`);
      window.dispatchEvent(new CustomEvent("frameit:select-circle", { detail: { groupId: n.group._id } }));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleDismiss = async (e, id) => {
    e.stopPropagation();
    try {
      const res = await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      setUnreadCount(res.data?.data?.unreadCount ?? 0);
    } catch {
      // ignore
    }
  };

  const handleRespondInvite = async (e, notificationId, action) => {
    e.stopPropagation();
    setBusyId(notificationId);
    try {
      const res = await api.post(`/notifications/${notificationId}/respond`, { action });
      const updatedStatus = action === "accept" ? "accepted" : "declined";
      setNotifications((prev) =>
        prev.map((n) =>
          n._id === notificationId ? { ...n, read: true, inviteStatus: updatedStatus } : n
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      if (action === "accept") {
        const groupId = res.data?.data?.groupId;
        window.dispatchEvent(new CustomEvent("frameit:circle-changed", { detail: { groupId } }));
        if (groupId) {
          setOpen(false);
          navigate(`/private-group?groupId=${groupId}`);
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || "Could not respond to invitation");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        className="relative p-2 rounded-xl transition-all cursor-pointer border-0 flex items-center justify-center"
        style={{
          background: open ? "rgba(139,92,246,0.2)" : "var(--surface-glass)",
          color: open ? "var(--accent-light)" : "var(--text-secondary)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <span
            className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white"
            style={{
              background: "linear-gradient(135deg, #ec4899, #8b5cf6)",
              boxShadow: "0 2px 8px rgba(236,72,153,0.45)",
            }}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl overflow-hidden shadow-2xl z-50 animate-fade-in"
          style={{
            background: "rgba(17, 17, 40, 0.98)",
            backdropFilter: "blur(20px)",
            border: "1px solid var(--border-accent)",
          }}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">Notifications</span>
              {unreadCount > 0 && (
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: "rgba(139,92,246,0.2)", color: "var(--accent-light)" }}
                >
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-medium bg-transparent border-0 cursor-pointer hover:underline"
                style={{ color: "var(--accent-light)" }}
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center">
                <div className="text-2xl mb-2">🔔</div>
                <p className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  You're all caught up!
                </p>
                <p className="text-[11px] mt-1" style={{ color: "var(--text-muted)" }}>
                  Circle invites, new stories, and member updates appear here.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const actorName = n.actor?.fullname || "Someone";
                return (
                  <div
                    key={n._id}
                    onClick={() => handleMarkRead(n)}
                    className="p-3.5 transition-colors cursor-pointer flex items-start gap-3"
                    style={{
                      background: n.read ? "transparent" : "rgba(139,92,246,0.08)",
                      borderBottom: "1px solid var(--border-subtle)",
                    }}
                  >
                    {n.actor?.profilePhoto ? (
                      <img
                        src={n.actor.profilePhoto}
                        alt={actorName}
                        className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                        style={{ border: "1px solid var(--border-accent)" }}
                      />
                    ) : (
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{
                          background: "linear-gradient(135deg, var(--accent), var(--accent-pink))",
                          color: "#fff",
                        }}
                      >
                        {actorName.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-white truncate">{n.title}</p>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {!n.read && <span className="notification-dot" />}
                          <button
                            type="button"
                            onClick={(e) => handleDismiss(e, n._id)}
                            aria-label="Dismiss notification"
                            className="bg-transparent border-0 cursor-pointer text-xs px-1"
                            style={{ color: "var(--text-muted)" }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                      <p className="text-xs mt-0.5 leading-snug" style={{ color: "var(--text-secondary)" }}>
                        {n.message}
                      </p>
                      <p className="text-[11px] mt-1" style={{ color: "var(--text-muted)" }}>
                        {timeAgo(n.createdAt)}
                      </p>

                      {n.type === "circle_invite" && n.inviteStatus === "pending" && (
                        <div className="flex items-center gap-2 mt-2.5">
                          <button
                            type="button"
                            disabled={busyId === n._id}
                            onClick={(e) => handleRespondInvite(e, n._id, "accept")}
                            className="btn-primary text-xs px-3 py-1.5 rounded-lg"
                          >
                            {busyId === n._id ? "..." : "Accept"}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === n._id}
                            onClick={(e) => handleRespondInvite(e, n._id, "decline")}
                            className="btn-secondary text-xs px-3 py-1.5 rounded-lg"
                          >
                            Decline
                          </button>
                        </div>
                      )}

                      {n.type === "circle_invite" && n.inviteStatus && n.inviteStatus !== "pending" && (
                        <span
                          className="inline-block mt-1.5 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full"
                          style={{
                            background:
                              n.inviteStatus === "accepted"
                                ? "rgba(34,197,94,0.15)"
                                : "rgba(255,255,255,0.08)",
                            color: n.inviteStatus === "accepted" ? "#86efac" : "var(--text-muted)",
                          }}
                        >
                          {n.inviteStatus}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
