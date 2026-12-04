import { Link, useSearchParams } from 'react-router-dom';
import { useEffect, useState, useCallback, useMemo } from "react";
import axios from "../../utils/axios";
import { useAuth } from "../../utils/authContext";
import AddStory from './AddStory';
import CreateGroup from './CreateGroup';
import AddMemberModal from './AddMemberModal';

// --- Icons ---
const GroupIcon = ({ isSelected }) => (
    <svg className={`w-5 h-5 mr-3 flex-shrink-0 transition-colors ${isSelected ? 'text-white' : 'text-purple-400'}`} fill="currentColor" viewBox="0 0 20 20">
        <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 9h2l-2 3h-2l-2-3h2V9z" />
    </svg>
);
const AddStoryIcon = () => (
    <svg className="w-4 h-4 mr-1.5" fill="currentColor" viewBox="0 0 20 20">
        <path d="M11 3a1 1 0 10-2 0v5H4a1 1 0 100 2h5v5a1 1 0 102 0v-5h5a1 1 0 100-2h-5V3z" />
    </svg>
);
const DeleteIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
    </svg>
);
const EditIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
    </svg>
);
const LeaveGroupIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
    </svg>
);
const CopyIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" />
        <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" />
    </svg>
);
const PdfIcon = () => (
    <svg className="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);

// Join Group Form
const JoinGroupForm = ({ onGroupJoined }) => {
    const [inviteCode, setInviteCode] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);
        const trimmedCode = inviteCode.trim().toUpperCase();
        if (!trimmedCode) { setError("Invite code cannot be empty."); return; }
        setIsSubmitting(true);
        try {
            const res = await axios.post('/private-group/join', { inviteCode: trimmedCode });
            setSuccess("Successfully joined the circle!");
            setInviteCode('');
            onGroupJoined(res.data?.data?._id);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to join circle.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="glass-card-static p-5 mt-4">
            <h3 className="text-sm font-bold mb-3" style={{ color: "var(--text-primary)" }}>Join with Invite Code</h3>
            <form onSubmit={handleSubmit}>
                <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="e.g. FAM-XXXXXX"
                    className="input-field text-sm mb-3 font-mono"
                    disabled={isSubmitting}
                    required
                />
                {error && (
                    <p className="text-xs mb-2 p-2 rounded-lg" style={{ color: "#fca5a5", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}>
                        {error}
                    </p>
                )}
                {success && (
                    <p className="text-xs mb-2 p-2 rounded-lg" style={{ color: "#86efac", background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
                        {success}
                    </p>
                )}
                <button
                    type="submit"
                    className="btn-primary w-full py-2.5 text-sm rounded-xl"
                    disabled={isSubmitting || !inviteCode.trim()}
                >
                    {isSubmitting ? 'Joining...' : 'Join Circle'}
                </button>
            </form>
        </div>
    );
};

// --- Main Component ---
export default function PrivateGroups() {
    const { auth, isAuthenticated } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const [groups, setGroups] = useState([]);
    const [circleSearch, setCircleSearch] = useState('');
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [stories, setStories] = useState([]);
    const [members, setMembers] = useState([]);
    const [isLoadingGroups, setIsLoadingGroups] = useState(true);
    const [isFetchingDetails, setIsFetchingDetails] = useState(false);
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const [error, setError] = useState(null);
    const [expandedDescriptions, setExpandedDescriptions] = useState({});
    const [showAddStoryModal, setShowAddStoryModal] = useState(false);
    const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
    const [editingGroup, setEditingGroup] = useState(null);
    const [showAddMemberModal, setShowAddMemberModal] = useState(false);
    const [selectedGroupOwnerId, setSelectedGroupOwnerId] = useState(null);
    const [selectedGroupInviteCode, setSelectedGroupInviteCode] = useState(null);
    const [copiedCode, setCopiedCode] = useState(null);

    // search / sort / filter for the story feed
    const [searchInput, setSearchInput] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [contentTypeFilter, setContentTypeFilter] = useState('all');
    const [authorFilter, setAuthorFilter] = useState('');
    const [sortBy, setSortBy] = useState('memory'); // 'memory' | 'created'
    const [order, setOrder] = useState('desc');     // 'desc' = newest first
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
    const [isLoadingMore, setIsLoadingMore] = useState(false);

    const currentUserId = auth?.user?.user_id || auth?.user?._id;
    const isCurrentGroupOwner = Boolean(selectedGroup && String(currentUserId) === String(selectedGroupOwnerId));

    const clearAllData = useCallback(() => {
        setGroups([]); setSelectedGroup(null); setStories([]); setMembers([]);
        setSelectedGroupOwnerId(null); setSelectedGroupInviteCode(null);
        setExpandedDescriptions({}); setError(null); setIsLoadingGroups(true); setIsFetchingDetails(false);
        setSearchInput(''); setSearchQuery(''); setContentTypeFilter('all'); setAuthorFilter('');
        setFromDate(''); setToDate('');
        setPagination({ total: 0, page: 1, totalPages: 1 });
    }, []);

    // Loads one page of stories using the current search / sort / date filters.
    const fetchStories = useCallback(async (groupId, page = 1, append = false) => {
        if (!groupId) return;
        append ? setIsLoadingMore(true) : setIsFetchingDetails(true);
        try {
            const res = await axios.get(`/private-group/${groupId}/stories`, {
                params: {
                    page, limit: 10, sort: sortBy, order,
                    ...(searchQuery && { q: searchQuery }),
                    ...(contentTypeFilter !== 'all' && { contentType: contentTypeFilter }),
                    ...(authorFilter && { authorId: authorFilter }),
                    ...(fromDate && { from: fromDate }),
                    ...(toDate && { to: toDate }),
                },
            });
            const data = res.data?.data;
            setStories((prev) => (append ? [...prev, ...(data?.stories || [])] : data?.stories || []));
            setPagination(data?.pagination || { total: 0, page: 1, totalPages: 1 });
            setError(null);
        } catch {
            setError('Failed to load stories.');
        } finally {
            append ? setIsLoadingMore(false) : setIsFetchingDetails(false);
        }
    }, [sortBy, order, searchQuery, contentTypeFilter, authorFilter, fromDate, toDate]);

    // Group info (members, invite code). Stories are loaded by the effect below.
    const fetchGroupDetails = useCallback(async (groupId) => {
        if (!groupId) return;
        setSelectedGroup(groupId);
        setMembers([]);
        setAuthorFilter('');
        setError(null);
        setSelectedGroupOwnerId(null);
        setSelectedGroupInviteCode(null);
        try {
            const detailRes = await axios.get(`/private-group/${groupId}`);
            setMembers(detailRes.data?.data?.members || []);
            setSelectedGroupOwnerId(detailRes.data?.data?.createdBy);
            setSelectedGroupInviteCode(detailRes.data?.data?.inviteCode);
        } catch {
            setError(`Failed to load data for circle.`);
        }
    }, []);

    const refreshStoryFeed = useCallback(() => {
        if (selectedGroup) fetchStories(selectedGroup, 1, false);
    }, [selectedGroup, fetchStories]);

    // Debounce the search box so we don't hit the API on every keystroke.
    useEffect(() => {
        const t = setTimeout(() => setSearchQuery(searchInput.trim()), 350);
        return () => clearTimeout(t);
    }, [searchInput]);

    // (Re)load stories whenever the group or any filter changes.
    useEffect(() => {
        if (selectedGroup) { setStories([]); fetchStories(selectedGroup, 1, false); }
    }, [selectedGroup, fetchStories]);

    const hasActiveFilters = Boolean(searchQuery || contentTypeFilter !== 'all' || authorFilter || fromDate || toDate);
    const clearFilters = () => {
        setSearchInput('');
        setSearchQuery('');
        setContentTypeFilter('all');
        setAuthorFilter('');
        setFromDate('');
        setToDate('');
    };

    const reFetchGroupsAndSelect = useCallback(async (preferredGroupId = null) => {
        clearAllData();
        setIsLoadingGroups(true);
        try {
            const res = await axios.get("/private-group/my");
            const groupsData = res?.data?.data || [];
            setGroups(groupsData);
            if (groupsData.length > 0) {
                const targetId =
                    preferredGroupId && groupsData.some((g) => g._id === preferredGroupId)
                        ? preferredGroupId
                        : groupsData[0]._id;
                await fetchGroupDetails(targetId);
            }
        } catch {
            setError("Failed to fetch your list of private circles.");
        } finally {
            setIsLoadingGroups(false);
        }
    }, [fetchGroupDetails, clearAllData]);

    useEffect(() => {
        const paramGroupId = searchParams.get("groupId");
        if (isAuthenticated) reFetchGroupsAndSelect(paramGroupId);
        else clearAllData();
    }, [isAuthenticated, reFetchGroupsAndSelect, clearAllData]);

    // React to notifications or global search modal switching circles
    useEffect(() => {
        const onCircleChanged = (e) => reFetchGroupsAndSelect(e.detail?.groupId || null);
        const onSelectCircle = (e) => {
            const gid = e.detail?.groupId;
            if (gid) {
                if (groups.some((g) => g._id === gid)) fetchGroupDetails(gid);
                else reFetchGroupsAndSelect(gid);
            }
        };
        window.addEventListener("frameit:circle-changed", onCircleChanged);
        window.addEventListener("frameit:select-circle", onSelectCircle);
        return () => {
            window.removeEventListener("frameit:circle-changed", onCircleChanged);
            window.removeEventListener("frameit:select-circle", onSelectCircle);
        };
    }, [groups, fetchGroupDetails, reFetchGroupsAndSelect]);

    useEffect(() => { return () => clearAllData(); }, [clearAllData]);

    const filteredGroups = useMemo(() => {
        const q = circleSearch.trim().toLowerCase();
        if (!q) return groups;
        return groups.filter(
            (g) =>
                g.name?.toLowerCase().includes(q) ||
                g.description?.toLowerCase().includes(q)
        );
    }, [groups, circleSearch]);

    const copyInviteCode = async (code) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(code);
            setTimeout(() => setCopiedCode(null), 2000);
        } catch {
            const textArea = document.createElement('textarea');
            textArea.value = code;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            setCopiedCode(code);
            setTimeout(() => setCopiedCode(null), 2000);
        }
    };

    const handleGroupClick = (groupId) => {
        if (selectedGroup !== groupId) {
            setSearchParams({ groupId }, { replace: true });
            fetchGroupDetails(groupId);
        }
    };

    const handleDeleteGroup = async (groupId, groupName) => {
        if (!window.confirm(`Permanently delete "${groupName || 'this circle'}"? This cannot be undone.`)) return;
        try {
            await axios.delete(`/private-group/${groupId}`);
            setSearchParams({}, { replace: true });
            reFetchGroupsAndSelect();
        } catch {
            alert("Failed to delete. Only the owner can do this.");
        }
    };

    const handleLeaveGroup = async (groupId, groupName) => {
        if (!window.confirm(`Leave "${groupName || 'this circle'}"? You'll need an invite to rejoin.`)) return;
        try {
            await axios.delete(`/private-group/${groupId}/members/me`);
            setSearchParams({}, { replace: true });
            reFetchGroupsAndSelect();
        } catch {
            alert("Failed to leave. Owners must delete the circle instead.");
        }
    };

    const handleRemoveMember = async (member) => {
        if (!window.confirm(`Remove ${member.fullname} (@${member.username}) from this circle?`)) return;
        try {
            await axios.delete(`/private-group/${selectedGroup}/members`, {
                data: { memberId: member.user_id },
            });
            setMembers((prev) => prev.filter((m) => String(m.user_id) !== String(member.user_id)));
        } catch (err) {
            alert(err.response?.data?.message || "Failed to remove member.");
        }
    };

    const handleDeleteStory = async (storyId) => {
        if (!window.confirm("Delete this story? This cannot be undone.")) return;
        if (!selectedGroup) return;
        try {
            await axios.delete(`/private-group/${selectedGroup}/stories/${storyId}`);
            setStories(prev => prev.filter(s => s._id !== storyId));
            setPagination(p => ({ ...p, total: Math.max(0, p.total - 1) }));
        } catch {
            alert("Failed to delete story.");
        }
    };

    const handleExportPdf = async () => {
        if (!selectedGroup || isExportingPdf) return;
        setIsExportingPdf(true);
        try {
            const res = await axios.get(`/private-group/${selectedGroup}/stories/export-pdf`, {
                params: {
                    sort: sortBy,
                    order,
                    ...(searchQuery && { q: searchQuery }),
                    ...(contentTypeFilter !== 'all' && { contentType: contentTypeFilter }),
                    ...(authorFilter && { authorId: authorFilter }),
                    ...(fromDate && { from: fromDate }),
                    ...(toDate && { to: toDate }),
                },
                responseType: 'blob',
            });

            const blob = new Blob([res.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            const safeName = (currentGroupName || 'circle')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || 'circle';
            a.href = url;
            a.download = `${safeName}-memories.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch {
            alert("Failed to export PDF. Please make sure the backend server and Chrome/Puppeteer are available.");
        } finally {
            setIsExportingPdf(false);
        }
    };

    const toggleDescription = (groupId) => setExpandedDescriptions(prev => ({ ...prev, [groupId]: !prev[groupId] }));

    if (!isAuthenticated) {
        return (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "calc(100vh - 56px)", color: "var(--accent-light)" }}>
                Redirecting to authentication...
            </div>
        );
    }

    if (isLoadingGroups) {
        return (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "calc(100vh - 56px)", gap: 12, color: "var(--accent-light)" }}>
                <svg style={{ width: 20, height: 20 }} className="animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle style={{ opacity: 0.25 }} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path style={{ opacity: 0.75 }} fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Loading your circles...
            </div>
        );
    }

    const currentGroupName = groups.find(g => g._id === selectedGroup)?.name;

    const userHasDeletePermission = (story) => {
        const storyCreatorId = story.createdBy?.user_id;
        return String(currentUserId) === String(storyCreatorId) || isCurrentGroupOwner;
    };

    return (
        <div style={{ display: "flex", height: "calc(100vh - 56px)", background: "var(--bg-primary)" }}>
            {/* Modals */}
            {showAddStoryModal && (
                <div className="modal-overlay" onClick={() => setShowAddStoryModal(false)}>
                    <AddStory
                        privateGroupId={selectedGroup}
                        onClose={() => setShowAddStoryModal(false)}
                        onStoryAdded={() => {
                            setShowAddStoryModal(false);
                            clearFilters();
                            fetchStories(selectedGroup, 1, false);
                        }}
                    />
                </div>
            )}
            {showCreateGroupModal && (
                <div className="modal-overlay" onClick={() => setShowCreateGroupModal(false)}>
                    <CreateGroup
                        onClose={() => setShowCreateGroupModal(false)}
                        onGroupCreated={(created) => {
                            setShowCreateGroupModal(false);
                            reFetchGroupsAndSelect(created?._id || null);
                        }}
                    />
                </div>
            )}
            {editingGroup && (
                <div className="modal-overlay" onClick={() => setEditingGroup(null)}>
                    <CreateGroup
                        group={editingGroup}
                        onClose={() => setEditingGroup(null)}
                        onGroupUpdated={(updated) => {
                            setEditingGroup(null);
                            if (updated) {
                                setGroups((prev) =>
                                    prev.map((g) => (g._id === updated._id ? { ...g, name: updated.name, description: updated.description } : g))
                                );
                            }
                        }}
                    />
                </div>
            )}
            {showAddMemberModal && selectedGroup && (
                <div className="modal-overlay" onClick={() => setShowAddMemberModal(false)}>
                    <AddMemberModal
                        groupId={selectedGroup}
                        groupName={currentGroupName}
                        existingMemberIds={members.map((m) => String(m.user_id))}
                        onClose={() => setShowAddMemberModal(false)}
                        onMemberAdded={(newMember) => {
                            if (newMember) {
                                setMembers((prev) => [...prev, newMember]);
                            }
                        }}
                    />
                </div>
            )}

            {/* ── Left Sidebar ── */}
            <div className="w-[280px] flex-shrink-0 p-4 overflow-y-auto border-r" style={{ background: "var(--bg-secondary)", borderColor: "var(--border-subtle)" }}>
                <div className="flex items-center justify-between mb-3 pb-3 border-b" style={{ borderColor: "var(--border-subtle)" }}>
                    <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>Your Circles</h2>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: "rgba(139,92,246,0.15)", color: "var(--accent-light)" }}>
                        {groups.length}
                    </span>
                </div>

                {groups.length > 0 && (
                    <div className="relative mb-3">
                        <input
                            type="text"
                            value={circleSearch}
                            onChange={(e) => setCircleSearch(e.target.value)}
                            placeholder="Filter circles..."
                            className="input-field text-xs py-2 px-3"
                            style={{ paddingRight: 28 }}
                        />
                        {circleSearch && (
                            <button
                                type="button"
                                onClick={() => setCircleSearch('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer text-xs"
                                style={{ color: "var(--text-muted)" }}
                            >✕</button>
                        )}
                    </div>
                )}

                <div className="space-y-2 stagger-children">
                    {groups.length === 0 ? (
                        <div className="glass-card-static p-4 text-center">
                            <p className="text-xs" style={{ color: "var(--text-muted)" }}>No circles yet. Create or join one!</p>
                        </div>
                    ) : filteredGroups.length === 0 ? (
                        <div className="glass-card-static p-4 text-center">
                            <p className="text-xs" style={{ color: "var(--text-muted)" }}>No circles match "{circleSearch}".</p>
                        </div>
                    ) : (
                        filteredGroups.map((group) => {
                            const isSelected = selectedGroup === group._id;
                            const isDescriptionExpanded = expandedDescriptions[group._id];
                            const shortDescription = group.description?.substring(0, 70);
                            const needsExpansion = group.description && group.description.length > 70;
                            const isGroupOwner = String(group.createdBy) === String(currentUserId);
                            const isMember = group.members?.some(m => String(m.user_id) === String(currentUserId));

                            return (
                                <div
                                    key={group._id}
                                    onClick={() => handleGroupClick(group._id)}
                                    className="cursor-pointer p-3 rounded-xl transition-all duration-200 animate-fade-in-up"
                                    style={{
                                        opacity: 0,
                                        background: isSelected
                                            ? "linear-gradient(135deg, var(--accent), #7c3aed)"
                                            : "var(--surface-glass)",
                                        border: `1px solid ${isSelected ? "transparent" : "var(--border-subtle)"}`,
                                        boxShadow: isSelected ? "0 4px 20px var(--accent-glow)" : "none",
                                    }}
                                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.borderColor = "var(--border-accent)"; }}
                                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.borderColor = "var(--border-subtle)"; }}
                                >
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-center flex-1 min-w-0 pr-2">
                                            <GroupIcon isSelected={isSelected} />
                                            <p className={`font-semibold text-sm truncate ${isSelected ? 'text-white' : ''}`}
                                               style={{ color: isSelected ? undefined : "var(--text-primary)" }}>
                                                {group.name}
                                            </p>
                                        </div>
                                        <div className="flex space-x-1 flex-shrink-0">
                                            {isGroupOwner && (
                                                <>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setEditingGroup(group); }}
                                                        className="p-1 rounded-lg transition-colors cursor-pointer border-0"
                                                        style={{
                                                            background: isSelected ? "rgba(255,255,255,0.15)" : "var(--surface-glass-strong)",
                                                            color: isSelected ? "rgba(255,255,255,0.85)" : "var(--text-secondary)",
                                                        }}
                                                        title={`Edit ${group.name}`}
                                                    >
                                                        <EditIcon />
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleDeleteGroup(group._id, group.name); }}
                                                        className="p-1 rounded-lg transition-colors cursor-pointer border-0"
                                                        style={{
                                                            background: isSelected ? "rgba(255,255,255,0.15)" : "rgba(239,68,68,0.1)",
                                                            color: isSelected ? "rgba(255,255,255,0.85)" : "#fca5a5",
                                                        }}
                                                        title={`Delete ${group.name}`}
                                                    >
                                                        <DeleteIcon />
                                                    </button>
                                                </>
                                            )}
                                            {!isGroupOwner && isMember && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleLeaveGroup(group._id, group.name); }}
                                                    className="p-1 rounded-lg transition-colors cursor-pointer border-0"
                                                    style={{
                                                        background: isSelected ? "rgba(255,255,255,0.15)" : "var(--surface-glass-strong)",
                                                        color: isSelected ? "rgba(255,255,255,0.8)" : "var(--text-muted)",
                                                    }}
                                                    title={`Leave ${group.name}`}
                                                >
                                                    <LeaveGroupIcon />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    {group.description && (
                                        <p className="text-xs mt-1.5 leading-relaxed" style={{ color: isSelected ? "rgba(255,255,255,0.75)" : "var(--text-muted)" }}>
                                            {isDescriptionExpanded ? group.description : shortDescription}
                                            {needsExpansion && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); toggleDescription(group._id); }}
                                                    className="ml-1 text-xs font-medium bg-transparent border-0 cursor-pointer underline"
                                                    style={{ color: isSelected ? "rgba(255,255,255,0.9)" : "var(--accent-light)" }}
                                                >
                                                    {isDescriptionExpanded ? 'Less' : 'More'}
                                                </button>
                                            )}
                                        </p>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* ── Middle — Stories Feed ── */}
            <div className="flex-1 p-8 overflow-y-auto mesh-bg">
                <div className="flex flex-wrap justify-between items-center gap-4 mb-6 pb-4 border-b" style={{ borderColor: "var(--border-subtle)" }}>
                    <div>
                        <h2 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>Stories</h2>
                        {selectedGroup && <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>{currentGroupName}</p>}
                    </div>
                    {selectedGroup && (
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <button
                                onClick={handleExportPdf}
                                disabled={isExportingPdf || stories.length === 0}
                                className="btn-secondary inline-flex items-center text-sm px-4 py-2.5 rounded-xl"
                                title="Export current circle stories as PDF using Puppeteer"
                            >
                                <PdfIcon />
                                {isExportingPdf ? 'Generating PDF...' : 'Export PDF'}
                            </button>
                            <button onClick={() => setShowAddStoryModal(true)} className="btn-primary inline-flex items-center text-sm px-5 py-2.5 rounded-xl">
                                <AddStoryIcon /> Add Story
                            </button>
                        </div>
                    )}
                </div>

                {selectedGroup && (
                    <div className="glass-card-static p-4 mb-6 space-y-3">
                        <div className="flex gap-2.5 flex-wrap">
                            <div className="relative flex-1 min-w-[200px]">
                                <input
                                    type="text"
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    placeholder="Search title, text, person, month or year…"
                                    className="input-field text-sm"
                                    style={{ paddingRight: 36 }}
                                />
                                {searchInput && (
                                    <button
                                        onClick={() => setSearchInput('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer text-sm"
                                        style={{ color: "var(--text-muted)" }}
                                        aria-label="Clear search"
                                    >✕</button>
                                )}
                            </div>
                            <select value={contentTypeFilter} onChange={(e) => setContentTypeFilter(e.target.value)} className="input-field text-sm" style={{ width: "auto" }}>
                                <option value="all">All types</option>
                                <option value="text">Text</option>
                                <option value="image">Image</option>
                                <option value="video">Video</option>
                                <option value="audio">Audio</option>
                            </select>
                            <select value={authorFilter} onChange={(e) => setAuthorFilter(e.target.value)} className="input-field text-sm" style={{ width: "auto" }}>
                                <option value="">All members</option>
                                {members.map((m) => (
                                    <option key={m.user_id} value={m.user_id}>
                                        {m.fullname || m.username}
                                    </option>
                                ))}
                            </select>
                            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input-field text-sm" style={{ width: "auto" }}>
                                <option value="memory">Memory date</option>
                                <option value="created">Date posted</option>
                            </select>
                            <button
                                type="button"
                                onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
                                className="btn-secondary text-sm px-4"
                                title="Toggle sort order"
                            >
                                {order === 'desc' ? '↓ Newest first' : '↑ Oldest first'}
                            </button>
                        </div>
                        <div className="flex gap-3 flex-wrap items-center">
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                                {sortBy === 'memory' ? 'Memory date' : 'Posted'} between
                            </span>
                            <input type="date" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} className="input-field text-sm" style={{ width: "auto", colorScheme: "dark" }} />
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>and</span>
                            <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} className="input-field text-sm" style={{ width: "auto", colorScheme: "dark" }} />
                            {hasActiveFilters && (
                                <button onClick={clearFilters} className="text-xs underline bg-transparent border-0 cursor-pointer" style={{ color: "var(--accent-light)" }}>
                                    Clear filters
                                </button>
                            )}
                            <span className="text-xs ml-auto" style={{ color: "var(--text-muted)" }}>
                                {pagination.total} {pagination.total === 1 ? 'story' : 'stories'}
                            </span>
                        </div>
                    </div>
                )}

                {error && selectedGroup && (
                    <p className="text-sm mb-4 p-3 rounded-xl" style={{ color: "#fca5a5", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}>
                        {error}
                    </p>
                )}

                {isFetchingDetails ? (
                    <div className="text-center p-10 flex items-center justify-center gap-3" style={{ color: "var(--accent-light)" }}>
                        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Loading stories...
                    </div>
                ) : stories.length === 0 ? (
                    <div className="glass-card-static p-10 text-center mt-10">
                        <div className="text-4xl mb-4">{selectedGroup ? "📸" : "👈"}</div>
                        <p style={{ color: "var(--text-secondary)" }}>
                            {!selectedGroup
                                ? "Select a circle to view stories."
                                : hasActiveFilters
                                    ? "No stories match your search or filters."
                                    : "No stories yet. Share your first memory!"}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-6 stagger-children">
                        {stories.map((story) => {
                            const canDeleteStory = userHasDeletePermission(story);
                            return (
                                <div key={story._id} className="glass-card p-6 animate-fade-in-up" style={{ opacity: 0 }}>
                                    <div className="flex justify-between items-start mb-4">
                                        <Link
                                            to={`/user/${story.createdBy?.user_id}`}
                                            className="flex items-center gap-3 no-underline group"
                                        >
                                            {story.createdBy?.profilePhoto ? (
                                                <img
                                                    src={story.createdBy.profilePhoto}
                                                    alt={story.createdBy?.fullname}
                                                    className="w-11 h-11 rounded-full object-cover"
                                                    style={{ border: "2px solid var(--border-accent)" }}
                                                />
                                            ) : (
                                                <div
                                                    className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold"
                                                    style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-pink))", color: "white" }}
                                                >
                                                    {story.createdBy?.fullname?.charAt(0)?.toUpperCase()}
                                                </div>
                                            )}
                                            <div>
                                                <p className="font-bold text-sm group-hover:underline" style={{ color: "var(--text-primary)" }}>
                                                    {story.createdBy?.fullname}
                                                </p>
                                                <p className="text-xs" style={{ color: "var(--accent-light)" }}>@{story.createdBy?.username}</p>
                                            </div>
                                        </Link>
                                        {canDeleteStory && (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleDeleteStory(story._id)}
                                                    className="btn-danger text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                                                >
                                                    <DeleteIcon /> Delete
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <div className="mt-3">
                                        {story.title && (
                                            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>{story.title}</h3>
                                        )}
                                        {story.contentType === "text" && (
                                            <p className="text-base leading-relaxed whitespace-pre-wrap" style={{ color: "var(--text-secondary)" }}>{story.text}</p>
                                        )}
                                        {story.contentType === "image" && (
                                            <>
                                                {story.text && <p className="mb-3 text-sm" style={{ color: "var(--text-secondary)" }}>{story.text}</p>}
                                                <img src={story.url} alt={story.title || "story"} className="rounded-xl mt-2 max-h-[500px] w-full object-contain" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }} />
                                            </>
                                        )}
                                        {story.contentType === "video" && (
                                            <>
                                                {story.text && <p className="mb-3 text-sm" style={{ color: "var(--text-secondary)" }}>{story.text}</p>}
                                                <video controls src={story.url} className="rounded-xl mt-2 w-full max-h-[500px]" style={{ background: "black" }} />
                                            </>
                                        )}
                                        {story.contentType === "audio" && (
                                            <>
                                                {story.text && <p className="mb-3 text-sm" style={{ color: "var(--text-secondary)" }}>{story.text}</p>}
                                                <audio controls src={story.url} className="w-full mt-2" />
                                            </>
                                        )}
                                    </div>
                                    <div className="flex justify-between items-center flex-wrap gap-2 mt-4 text-xs" style={{ color: "var(--text-muted)" }}>
                                        <span className="px-2.5 py-1 rounded-full font-medium" style={{ background: "rgba(139,92,246,0.15)", color: "var(--accent-light)" }}>
                                            📅 Memory: {new Date(story.memoryDate || story.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })}
                                        </span>
                                        <span>Posted {new Date(story.createdAt).toLocaleString()}</span>
                                    </div>
                                </div>
                            );
                        })}
                        {pagination.page < pagination.totalPages && (
                            <div className="text-center pt-2">
                                <button
                                    onClick={() => fetchStories(selectedGroup, pagination.page + 1, true)}
                                    className="btn-secondary text-sm px-6 py-2.5"
                                    disabled={isLoadingMore}
                                >
                                    {isLoadingMore ? 'Loading…' : 'Load more'}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ── Right Sidebar ── */}
            <div className="w-[300px] flex-shrink-0 p-5 overflow-y-auto border-l" style={{ background: "var(--bg-secondary)", borderColor: "var(--border-subtle)" }}>
                <h2 className="text-base font-bold mb-5 pb-3 border-b" style={{ color: "var(--text-primary)", borderColor: "var(--border-subtle)" }}>
                    Management
                </h2>

                {/* Create Group */}
                <div className="glass-card-static p-5 mb-4">
                    <p className="text-xs mb-3" style={{ color: "var(--text-secondary)" }}>Start a new private circle.</p>
                    <button onClick={() => setShowCreateGroupModal(true)} className="btn-primary w-full py-2.5 text-sm rounded-xl">
                        ➕ New Circle
                    </button>
                </div>

                {/* Join Group */}
                <JoinGroupForm onGroupJoined={(gid) => reFetchGroupsAndSelect(gid)} />

                {/* Invite Code */}
                {selectedGroup && selectedGroupInviteCode && (
                    <div className="glass-card-static p-5 mt-4">
                        <h3 className="text-sm font-bold mb-3" style={{ color: "var(--text-primary)" }}>Invite Code</h3>
                        <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "var(--surface-glass-strong)", border: "1px solid var(--border-accent)" }}>
                            <code className="text-sm font-mono font-bold" style={{ color: "var(--accent-light)" }}>
                                {selectedGroupInviteCode}
                            </code>
                            <button
                                onClick={() => copyInviteCode(selectedGroupInviteCode)}
                                className="flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer border-0"
                                style={{
                                    background: copiedCode === selectedGroupInviteCode ? "rgba(34,197,94,0.15)" : "rgba(139,92,246,0.15)",
                                    color: copiedCode === selectedGroupInviteCode ? "#86efac" : "var(--accent-light)",
                                }}
                            >
                                <CopyIcon />
                                {copiedCode === selectedGroupInviteCode ? 'Copied!' : 'Copy'}
                            </button>
                        </div>
                        <p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>
                            Share this code to invite members.
                        </p>
                    </div>
                )}

                {/* Members */}
                <div className="flex items-center justify-between mb-3 mt-6">
                    <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
                        Members
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: "rgba(139,92,246,0.15)", color: "var(--accent-light)" }}>
                            {isFetchingDetails ? '...' : members.length}
                        </span>
                    </h3>
                    {isCurrentGroupOwner && (
                        <button
                            type="button"
                            onClick={() => setShowAddMemberModal(true)}
                            className="text-xs font-semibold px-2.5 py-1 rounded-lg cursor-pointer border-0"
                            style={{ background: "rgba(139,92,246,0.2)", color: "var(--accent-light)" }}
                        >
                            + Add
                        </button>
                    )}
                </div>

                <div className="space-y-2">
                    {members.length > 0 ? (
                        members.map((member) => (
                            <div
                                key={member.user_id}
                                className="flex items-center gap-2.5 p-2.5 rounded-xl transition-all"
                                style={{ background: "var(--surface-glass)", border: "1px solid var(--border-subtle)" }}
                            >
                                <Link
                                    to={`/user/${member.user_id}`}
                                    className="flex items-center gap-2.5 flex-1 min-w-0 no-underline"
                                >
                                    {member.profilePhoto ? (
                                        <img src={member.profilePhoto} alt={member.fullname} className="w-9 h-9 rounded-full object-cover flex-shrink-0" style={{ border: "2px solid var(--border-accent)" }} />
                                    ) : (
                                        <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-pink))", color: "white" }}>
                                            {member.fullname?.charAt(0)?.toUpperCase()}
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-xs truncate" style={{ color: "var(--text-primary)" }}>{member.fullname}</p>
                                        <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>@{member.username}</p>
                                    </div>
                                </Link>
                                <span className={member.role === 'owner' ? 'badge badge-owner' : 'badge badge-member'}>
                                    {member.role}
                                </span>
                                {isCurrentGroupOwner && member.role !== 'owner' && (
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveMember(member)}
                                        title={`Remove ${member.fullname}`}
                                        className="p-1 rounded-lg bg-transparent border-0 cursor-pointer"
                                        style={{ color: "#fca5a5" }}
                                    >
                                        <DeleteIcon />
                                    </button>
                                )}
                            </div>
                        ))
                    ) : (
                        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                            {selectedGroup ? (isFetchingDetails ? "Loading..." : "No members found.") : "Select a circle."}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
