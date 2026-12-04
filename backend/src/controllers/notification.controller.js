import mongoose from "mongoose";
import { Notification } from "../models/notification.models.js";
import { Privategroup } from "../models/privategroup.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * Safely creates one or more notifications without breaking the caller's request.
 */
export const createNotifications = async (items) => {
  if (!Array.isArray(items) || items.length === 0) return [];
  try {
    return await Notification.insertMany(items, { ordered: false });
  } catch (err) {
    console.error("Failed to create notifications:", err.message);
    return [];
  }
};

export const getMyNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  const unreadOnly = req.query.unreadOnly === "true";

  const filter = { recipient: req.user._id };
  if (unreadOnly) filter.read = false;

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("actor", "fullname username profilePhoto")
      .populate("group", "name")
      .lean(),
    Notification.countDocuments({ recipient: req.user._id, read: false }),
  ]);

  return res.status(200).json(
    new ApiResponse(200, { notifications, unreadCount }, "Notifications fetched successfully")
  );
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  if (!mongoose.isValidObjectId(notificationId)) throw new ApiError(400, "Invalid notification id");

  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: req.user._id },
    { read: true },
    { new: true }
  );
  if (!notification) throw new ApiError(404, "Notification not found");

  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });
  return res.status(200).json(
    new ApiResponse(200, { notification, unreadCount }, "Notification marked as read")
  );
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, read: false }, { read: true });
  return res.status(200).json(
    new ApiResponse(200, { unreadCount: 0 }, "All notifications marked as read")
  );
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  if (!mongoose.isValidObjectId(notificationId)) throw new ApiError(400, "Invalid notification id");

  const deleted = await Notification.findOneAndDelete({ _id: notificationId, recipient: req.user._id });
  if (!deleted) throw new ApiError(404, "Notification not found");

  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });
  return res.status(200).json(
    new ApiResponse(200, { unreadCount }, "Notification deleted")
  );
});

export const respondToCircleInvite = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const action = String(req.body?.action || "").toLowerCase();
  if (!mongoose.isValidObjectId(notificationId)) throw new ApiError(400, "Invalid notification id");
  if (!["accept", "decline"].includes(action)) {
    throw new ApiError(400, "Action must be 'accept' or 'decline'");
  }

  const notification = await Notification.findOne({
    _id: notificationId,
    recipient: req.user._id,
    type: "circle_invite",
  });
  if (!notification) throw new ApiError(404, "Invite notification not found");
  if (notification.inviteStatus !== "pending") {
    throw new ApiError(400, `Invite already ${notification.inviteStatus}`);
  }

  const group = await Privategroup.findById(notification.group);
  if (!group) {
    notification.inviteStatus = "declined";
    notification.read = true;
    await notification.save();
    throw new ApiError(404, "This circle no longer exists");
  }

  if (action === "accept") {
    const alreadyMember = group.members.some((m) => String(m.user_id) === String(req.user._id));
    if (!alreadyMember) {
      group.members.push({ user_id: req.user._id, role: "member" });
      await group.save();
    }
    notification.inviteStatus = "accepted";
    notification.read = true;
    await notification.save();

    if (String(notification.actor) !== String(req.user._id)) {
      await createNotifications([
        {
          recipient: notification.actor,
          actor: req.user._id,
          group: group._id,
          type: "invite_accepted",
          title: "Invitation Accepted",
          message: `${req.user.fullname} accepted your invite to "${group.name}".`,
        },
      ]);
    }

    return res.status(200).json(
      new ApiResponse(200, { notification, groupId: group._id, groupName: group.name }, "Joined circle successfully")
    );
  }

  notification.inviteStatus = "declined";
  notification.read = true;
  await notification.save();

  if (String(notification.actor) !== String(req.user._id)) {
    await createNotifications([
      {
        recipient: notification.actor,
        actor: req.user._id,
        group: group._id,
        type: "invite_declined",
        title: "Invitation Declined",
        message: `${req.user.fullname} declined your invite to "${group.name}".`,
      },
    ]);
  }

  return res.status(200).json(
    new ApiResponse(200, { notification }, "Invite declined")
  );
});
