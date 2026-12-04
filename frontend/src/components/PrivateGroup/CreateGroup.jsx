import React, { useEffect, useState } from 'react';
import axios from '../../utils/axios';

export default function CreateGroup({ group = null, onClose, onGroupCreated, onGroupUpdated }) {
    const isEdit = Boolean(group?._id);
    const [name, setName] = useState(group?.name || '');
    const [description, setDescription] = useState(group?.description || '');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !isSubmitting && onClose) onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isSubmitting, onClose]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        const trimmedName = name.trim();
        if (!trimmedName) {
            setError("Circle name is required.");
            return;
        }
        if (trimmedName.length > 80) {
            setError("Circle name cannot exceed 80 characters.");
            return;
        }

        setIsSubmitting(true);
        try {
            if (isEdit) {
                const res = await axios.patch(`/private-group/${group._id}`, {
                    name: trimmedName,
                    description: description.trim(),
                });
                if (onGroupUpdated) onGroupUpdated(res.data?.data);
            } else {
                const res = await axios.post('/private-group/create', {
                    name: trimmedName,
                    description: description.trim(),
                });
                if (onGroupCreated) onGroupCreated(res.data?.data);
            }
            if (onClose) onClose();
        } catch (err) {
            setError(err.response?.data?.message || (isEdit ? 'Failed to update circle.' : 'Failed to create circle.'));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="glass-card-static p-8 w-full max-w-md mx-auto animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
        >
            <h2 className="text-2xl font-bold mb-1" style={{ color: "var(--text-primary)" }}>
                {isEdit ? 'Edit Circle' : 'Create New Circle'}
            </h2>
            <p className="text-sm mb-6" style={{ color: "var(--text-secondary)" }}>
                {isEdit ? 'Update your circle name or description.' : "A private space for your group's memories."}
            </p>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                    <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                            Circle Name <span style={{ color: "var(--accent-light)" }}>*</span>
                        </label>
                        <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                            {name.length}/80
                        </span>
                    </div>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={80}
                        placeholder="e.g., Family Memories"
                        className="input-field"
                        required
                        autoFocus
                        disabled={isSubmitting}
                    />
                </div>

                <div>
                    <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                            Description <span style={{ color: "var(--text-muted)" }}>(optional)</span>
                        </label>
                        <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                            {description.length}/400
                        </span>
                    </div>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={400}
                        rows={3}
                        placeholder="What's this circle about?"
                        className="input-field"
                        disabled={isSubmitting}
                        style={{ resize: "vertical" }}
                    />
                </div>

                {error && (
                    <div
                        className="p-3 rounded-xl text-sm"
                        style={{ color: "#fca5a5", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}
                    >
                        {error}
                    </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                    <button type="button" onClick={onClose} className="btn-secondary text-sm" disabled={isSubmitting}>
                        Cancel
                    </button>
                    <button type="submit" className="btn-primary text-sm inline-flex items-center gap-2" disabled={isSubmitting || !name.trim()}>
                        {isSubmitting
                            ? (isEdit ? 'Saving...' : 'Creating...')
                            : (isEdit ? 'Save Changes' : '✨ Create Circle')}
                    </button>
                </div>
            </form>
        </div>
    );
}
