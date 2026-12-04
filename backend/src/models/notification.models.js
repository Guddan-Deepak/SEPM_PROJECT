import mongoose, { Schema } from "mongoose";

const notificationSchema = new Schema(
  {
    recipient: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    group: { type: Schema.Types.ObjectId, ref: "Privategroup", required: true },
    type: {
      type: String,
      enum: [
        "new_story",
        "member_added",
        "member_joined",
        "member_removed",
        "circle_invite",
        "invite_accepted",
        "invite_declined",
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    storyId: { type: Schema.Types.ObjectId, default: null },
    inviteStatus: {
      type: String,
      enum: ["pending", "accepted", "declined"],
      default: null,
    },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, read: 1 });

export const Notification = mongoose.model("Notification", notificationSchema);
