import mongoose from "mongoose";
import { Privategroup } from "../models/privategroup.models.js";
import { User } from "../models/user.models.js";
import { Notification } from "../models/notification.models.js";
import { createNotifications } from "./notification.controller.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { generateStoriesPdf } from "../utils/pdfExporter.js";

// ---------- helpers ----------
const generateInvitationCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no confusing characters
  let code = "FAM-";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

const sameId = (a, b) => String(a) === String(b);
const isMemberOf = (group, userId) => group.members.some((m) => sameId(m.user_id, userId));
const isOwnerOf = (group, userId) => sameId(group.createdBy, userId);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

const VALID_STORY_TYPES = ["text", "image", "video", "audio", "file"];

// Parse a date string; returns Date, null (not provided) or throws 400 if invalid / in the future.
const parseDateParam = (value, label, { allowFuture = true } = {}) => {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, `Invalid ${label}`);
  if (!allowFuture && d.getTime() > Date.now() + 24 * 60 * 60 * 1000)
    throw new ApiError(400, `${label} cannot be in the future`);
  return d;
};

const loadGroup = async (groupId) => {
  if (!mongoose.isValidObjectId(groupId)) throw new ApiError(400, "Invalid group id");
  const group = await Privategroup.findById(groupId);
  if (!group) throw new ApiError(404, "Group not found");
  return group;
};

const userSummaries = async (ids) => {
  if (!ids.length) return {};
  const users = await User.find({ _id: { $in: ids } }).select("fullname username profilePhoto").lean();
  return Object.fromEntries(users.map((u) => [String(u._id), u]));
};

const formatStoryAuthor = (story, userMap) => {
  const u = userMap[String(story.createdBy)] || {};
  return {
    ...story,
    createdBy: {
      user_id: story.createdBy,
      fullname: u.fullname || "Unknown User",
      username: u.username || null,
      profilePhoto: u.profilePhoto || null,
    },
  };
};

/**
 * Shared filter/search/sort pipeline for stories inside a group.
 */
const filterAndSortGroupStories = async (group, queryParams) => {
  const sortBy = queryParams.sort === "created" ? "created" : "memory";
  const dir = queryParams.order === "asc" ? 1 : -1;
  const q = (queryParams.q || "").toString().trim().toLowerCase();
  const contentType = (queryParams.contentType || "").toString().trim().toLowerCase();
  const authorId = (queryParams.authorId || "").toString().trim();
  const from = parseDateParam(queryParams.from, "from date");
  const to = parseDateParam(queryParams.to, "to date");
  if (to) to.setUTCHours(23, 59, 59, 999);

  let all = group.story.map((s) => {
    const o = typeof s.toObject === "function" ? s.toObject() : { ...s };
    o.memoryDate = o.memoryDate || o.createdAt;
    return o;
  });

  if (contentType && contentType !== "all") {
    all = all.filter((s) => s.contentType === contentType);
  }
  if (authorId) {
    all = all.filter((s) => sameId(s.createdBy, authorId));
  }

  const dateOf = (s) => new Date(sortBy === "memory" ? s.memoryDate : s.createdAt).getTime();
  if (from) all = all.filter((s) => dateOf(s) >= from.getTime());
  if (to) all = all.filter((s) => dateOf(s) <= to.getTime());

  if (q) {
    const userMap = await userSummaries([...new Set(all.map((s) => String(s.createdBy)))]);
    const words = q.split(/\s+/).filter(Boolean);
    all = all.filter((s) => {
      const u = userMap[String(s.createdBy)] || {};
      const md = new Date(s.memoryDate);
      const haystack = [
        s.title,
        s.text,
        s.contentType,
        u.fullname,
        u.username,
        MONTHS[md.getUTCMonth()],
        String(md.getUTCFullYear()),
        md.toISOString().slice(0, 10),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
  }

  all.sort((a, b) => {
    const diff = dateOf(a) - dateOf(b);
    if (diff !== 0) return diff * dir;
    return (new Date(a.createdAt) - new Date(b.createdAt)) * dir;
  });

  return { all, sortBy, q, contentType, from: queryParams.from, to: queryParams.to };
};

// ---------- groups ----------
export const createPrivateGroup = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name?.trim()) throw new ApiError(400, "Group name is required");
  if (name.trim().length > 80) throw new ApiError(400, "Circle name cannot exceed 80 characters");

  let inviteCode;
  do {
    inviteCode = generateInvitationCode();
  } while (await Privategroup.exists({ inviteCode }));

  const group = await Privategroup.create({
    name: name.trim(),
    description: description?.trim().slice(0, 400) || "",
    inviteCode,
    createdBy: req.user._id,
    members: [{ user_id: req.user._id, role: "owner" }],
  });
  return res.status(201).json(new ApiResponse(201, group, "Private group created successfully"));
});

export const joinPrivateGroup = asyncHandler(async (req, res) => {
  const inviteCode = req.body.inviteCode?.trim().toUpperCase();
  if (!inviteCode) throw new ApiError(400, "Invite code is required");

  const group = await Privategroup.findOne({ inviteCode });
  if (!group) throw new ApiError(404, "Group not found");
  if (isMemberOf(group, req.user._id)) throw new ApiError(400, "Already a member of this group");

  group.members.push({ user_id: req.user._id, role: "member" });
  await group.save();

  if (!sameId(group.createdBy, req.user._id)) {
    await createNotifications([
      {
        recipient: group.createdBy,
        actor: req.user._id,
        group: group._id,
        type: "member_joined",
        title: "New Member Joined",
        message: `${req.user.fullname} joined "${group.name}" using the invite code.`,
      },
    ]);
  }

  return res.status(200).json(new ApiResponse(200, group, "Joined private group successfully"));
});

export const getMyPrivateGroups = asyncHandler(async (req, res) => {
  const groups = await Privategroup.find({ "members.user_id": req.user._id }, { __v: 0, story: 0 })
    .sort({ updatedAt: -1 })
    .lean();
  return res.status(200).json(new ApiResponse(200, groups, "Fetched your private groups successfully"));
});

export const getGroupDetails = asyncHandler(async (req, res) => {
  const group = await loadGroup(req.params.groupId);
  if (!isMemberOf(group, req.user._id)) throw new ApiError(403, "You are not a member of this group");

  const userMap = await userSummaries(group.members.map((m) => m.user_id));
  const data = {
    _id: group._id,
    name: group.name,
    description: group.description,
    inviteCode: group.inviteCode,
    createdBy: group.createdBy,
    members: group.members.map((m) => {
      const u = userMap[String(m.user_id)];
      return {
        user_id: m.user_id,
        role: m.role,
        joinedAt: m.joinedAt,
        fullname: u?.fullname || null,
        username: u?.username || null,
        profilePhoto: u?.profilePhoto || null,
      };
    }),
  };
  return res.status(200).json(new ApiResponse(200, data, "Group details fetched"));
});

export const updatePrivateGroup = asyncHandler(async (req, res) => {
  const group = await loadGroup(req.params.groupId);
  if (!isOwnerOf(group, req.user._id)) throw new ApiError(403, "Only the owner can update group details");

  const { name, description } = req.body;
  if (name !== undefined) {
    if (!name.trim()) throw new ApiError(400, "Circle name cannot be empty");
    if (name.trim().length > 80) throw new ApiError(400, "Circle name cannot exceed 80 characters");
    group.name = name.trim();
  }
  if (description !== undefined) {
    group.description = String(description).trim().slice(0, 400);
  }
  await group.save();
  return res.status(200).json(new ApiResponse(200, group, "Group updated successfully"));
});

export const deletePrivateGroup = asyncHandler(async (req, res) => {
  const group = await loadGroup(req.params.groupId);
  if (!isOwnerOf(group, req.user._id)) throw new ApiError(403, "Only the owner can delete this group");
  await Promise.all([
    group.deleteOne(),
    Notification.deleteMany({ group: group._id }),
  ]);
  return res.status(200).json(new ApiResponse(200, {}, "Group deleted successfully"));
});

// ---------- members ----------
export const addMember = asyncHandler(async (req, res) => {
  const { identifier, userId, mode = "direct" } = req.body;
  const group = await loadGroup(req.params.groupId);
  if (!isOwnerOf(group, req.user._id)) throw new ApiError(403, "Only the owner can add members");

  let targetUser = null;
  if (userId && mongoose.isValidObjectId(userId)) {
    targetUser = await User.findById(userId);
  } else if (identifier?.trim()) {
    const clean = identifier.trim().toLowerCase();
    targetUser = await User.findOne({ $or: [{ username: clean }, { email: clean }] });
  } else {
    throw new ApiError(400, "Username, email, or userId is required");
  }

  if (!targetUser) throw new ApiError(404, "User not found");
  if (isMemberOf(group, targetUser._id)) {
    throw new ApiError(400, `${targetUser.fullname} is already a member of this circle`);
  }

  if (mode === "invite") {
    const existingInvite = await Notification.findOne({
      recipient: targetUser._id,
      group: group._id,
      type: "circle_invite",
      inviteStatus: "pending",
    });
    if (existingInvite) {
      throw new ApiError(400, `An invitation is already pending for ${targetUser.fullname}`);
    }

    await createNotifications([
      {
        recipient: targetUser._id,
        actor: req.user._id,
        group: group._id,
        type: "circle_invite",
        title: "Circle Invitation",
        message: `${req.user.fullname} invited you to join "${group.name}".`,
        inviteStatus: "pending",
      },
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          mode: "invite",
          user: {
            user_id: targetUser._id,
            fullname: targetUser.fullname,
            username: targetUser.username,
            profilePhoto: targetUser.profilePhoto,
          },
        },
        `Invitation sent to ${targetUser.fullname}`
      )
    );
  }

  group.members.push({ user_id: targetUser._id, role: "member" });
  await group.save();

  await createNotifications([
    {
      recipient: targetUser._id,
      actor: req.user._id,
      group: group._id,
      type: "member_added",
      title: "Added to Circle",
      message: `${req.user.fullname} added you to "${group.name}".`,
    },
  ]);

  const member = {
    user_id: targetUser._id,
    role: "member",
    joinedAt: new Date(),
    fullname: targetUser.fullname,
    username: targetUser.username,
    profilePhoto: targetUser.profilePhoto,
  };

  return res.status(200).json(
    new ApiResponse(200, { mode: "direct", member }, `${targetUser.fullname} added to the circle`)
  );
});

export const removeMember = asyncHandler(async (req, res) => {
  const { memberId } = req.body;
  if (!memberId) throw new ApiError(400, "memberId is required");

  const group = await loadGroup(req.params.groupId);
  if (!isOwnerOf(group, req.user._id)) throw new ApiError(403, "Only owner can remove members");

  const target = group.members.find((m) => sameId(m.user_id, memberId));
  if (!target) throw new ApiError(404, "Member not found in this group");
  if (target.role === "owner") throw new ApiError(400, "Owner cannot be removed from the group");

  group.members = group.members.filter((m) => !sameId(m.user_id, memberId));
  await group.save();

  await createNotifications([
    {
      recipient: memberId,
      actor: req.user._id,
      group: group._id,
      type: "member_removed",
      title: "Removed from Circle",
      message: `You were removed from "${group.name}" by ${req.user.fullname}.`,
    },
  ]);

  return res.status(200).json(new ApiResponse(200, { members: group.members }, "Member removed successfully"));
});

export const leavePrivateGroup = asyncHandler(async (req, res) => {
  const group = await loadGroup(req.params.groupId);
  const idx = group.members.findIndex((m) => sameId(m.user_id, req.user._id));
  if (idx === -1) throw new ApiError(400, "You are not a member of this group");
  if (group.members[idx].role === "owner")
    throw new ApiError(400, "Owner cannot leave the group. Delete the group instead.");

  group.members.splice(idx, 1);
  await group.save();
  return res.status(200).json(new ApiResponse(200, {}, "You left the group successfully"));
});

// ---------- stories ----------
export const addGroupStory = asyncHandler(async (req, res) => {
  const { contentType, text, title, memoryDate } = req.body;
  const file = req.file;
  if (!contentType) throw new ApiError(400, "Story contentType is required");
  if (!VALID_STORY_TYPES.includes(contentType)) throw new ApiError(400, "Unsupported story contentType");

  const parsedMemoryDate = parseDateParam(memoryDate, "Memory date", { allowFuture: false }) || new Date();
  const cleanTitle = title?.trim().slice(0, 120) || undefined;

  const group = await loadGroup(req.params.groupId);
  if (!isMemberOf(group, req.user._id)) throw new ApiError(403, "You are not a member of this group");

  let story;
  if (contentType === "text") {
    if (!text?.trim()) throw new ApiError(400, "Text content is required for text story");
    story = {
      contentType,
      title: cleanTitle,
      memoryDate: parsedMemoryDate,
      text: text.trim(),
      createdBy: req.user._id,
    };
  } else {
    if (!file) throw new ApiError(400, `${contentType} file is required`);
    const resourceType = ["image", "video", "audio"].includes(contentType) ? contentType : "auto";
    const uploaded = await uploadOnCloudinary(file.path, resourceType);
    story = {
      contentType,
      title: cleanTitle,
      memoryDate: parsedMemoryDate,
      url: uploaded.secure_url,
      mimeType: file.mimetype,
      size: file.size,
      text: text?.trim() || "",
      createdBy: req.user._id,
    };
  }

  group.story.push(story);
  await group.save();

  const savedStory = group.story.at(-1);
  const otherMemberIds = group.members
    .map((m) => m.user_id)
    .filter((id) => !sameId(id, req.user._id));

  if (otherMemberIds.length > 0) {
    const label = cleanTitle ? `"${cleanTitle}"` : `a new ${contentType} memory`;
    await createNotifications(
      otherMemberIds.map((recipientId) => ({
        recipient: recipientId,
        actor: req.user._id,
        group: group._id,
        type: "new_story",
        title: `New Story in ${group.name}`,
        message: `${req.user.fullname} shared ${label} in "${group.name}".`,
        storyId: savedStory._id,
      }))
    );
  }

  return res.status(201).json(new ApiResponse(201, savedStory, "Story added successfully"));
});

// GET /private-group/:groupId/stories
export const getGroupStories = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const group = await loadGroup(req.params.groupId);
  if (!isMemberOf(group, req.user._id)) throw new ApiError(403, "You are not a member of this group");

  const { all } = await filterAndSortGroupStories(group, req.query);
  const pageItems = all.slice((page - 1) * limit, page * limit);
  const userMap = await userSummaries([...new Set(pageItems.map((s) => String(s.createdBy)))]);
  const stories = pageItems.map((s) => formatStoryAuthor(s, userMap));

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        stories,
        pagination: { total: all.length, page, limit, totalPages: Math.ceil(all.length / limit) },
      },
      "Group stories fetched successfully"
    )
  );
});

// GET /private-group/stories/search (search stories across ALL user circles)
export const searchAllMyStories = asyncHandler(async (req, res) => {
  const q = (req.query.q || "").toString().trim();
  const contentType = (req.query.contentType || "").toString().trim().toLowerCase();
  const from = req.query.from;
  const to = req.query.to;
  const sort = req.query.sort === "created" ? "created" : "memory";
  const order = req.query.order === "asc" ? "asc" : "desc";
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);

  if (!q && (!contentType || contentType === "all") && !from && !to) {
    return res.status(200).json(new ApiResponse(200, { stories: [], total: 0 }, "Provide a search query or filter"));
  }

  const groups = await Privategroup.find({ "members.user_id": req.user._id });
  const collected = [];

  for (const group of groups) {
    const { all } = await filterAndSortGroupStories(group, { q, contentType, from, to, sort, order });
    for (const story of all) {
      collected.push({
        ...story,
        group: { _id: group._id, name: group.name },
      });
    }
  }

  const dir = order === "asc" ? 1 : -1;
  const dateOf = (s) => new Date(sort === "memory" ? s.memoryDate : s.createdAt).getTime();
  collected.sort((a, b) => (dateOf(a) - dateOf(b)) * dir);

  const sliced = collected.slice(0, limit);
  const userMap = await userSummaries([...new Set(sliced.map((s) => String(s.createdBy)))]);
  const stories = sliced.map((s) => formatStoryAuthor(s, userMap));

  return res.status(200).json(
    new ApiResponse(200, { stories, total: collected.length }, "Global stories searched successfully")
  );
});

// GET /private-group/:groupId/stories/export-pdf
export const exportGroupStoriesPdf = asyncHandler(async (req, res) => {
  const group = await loadGroup(req.params.groupId);
  if (!isMemberOf(group, req.user._id)) throw new ApiError(403, "You are not a member of this group");

  const { all, q, contentType, from, to } = await filterAndSortGroupStories(group, req.query);
  const userMap = await userSummaries([...new Set(all.map((s) => String(s.createdBy)))]);
  const stories = all.map((s) => formatStoryAuthor(s, userMap));

  const filterParts = [];
  if (q) filterParts.push(`"${q}"`);
  if (contentType && contentType !== "all") filterParts.push(`type: ${contentType}`);
  if (from) filterParts.push(`from ${from}`);
  if (to) filterParts.push(`to ${to}`);

  const pdfBuffer = await generateStoriesPdf({
    group,
    stories,
    filterSummary: filterParts.join(" • "),
  });

  const safeName = (group.name || "circle")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "circle";

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${safeName}-memories.pdf"`);
  res.setHeader("Content-Length", pdfBuffer.length);
  return res.status(200).send(pdfBuffer);
});

export const removeGroupStory = asyncHandler(async (req, res) => {
  const group = await loadGroup(req.params.groupId);
  const story = group.story.id(req.params.storyId);
  if (!story) throw new ApiError(404, "Story not found");

  if (!isOwnerOf(group, req.user._id) && !sameId(story.createdBy, req.user._id))
    throw new ApiError(403, "You are not authorized to delete this story");

  story.deleteOne();
  await group.save();
  return res.status(200).json(new ApiResponse(200, {}, "Story removed successfully"));
});

// ---------- search ----------
export const searchPrivateGroups = asyncHandler(async (req, res) => {
  const query = req.body.query?.trim();
  if (!query) throw new ApiError(400, "Search query is required");

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const filter = { "members.user_id": req.user._id, name: new RegExp(escapeRegex(query), "i") };

  const [total, groups] = await Promise.all([
    Privategroup.countDocuments(filter),
    Privategroup.find(filter)
      .select("name description inviteCode createdBy members")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      { groups, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } },
      "Groups fetched successfully"
    )
  );
});
