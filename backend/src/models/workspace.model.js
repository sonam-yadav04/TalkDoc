import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
    {
        id: { type: String, required: true },
        filename: { type: String, required: true },
        size: { type: Number, required: true },
        totalPages: { type: Number, required: true },
        chunkCount: { type: Number, required: true },
        redactions: { type: mongoose.Schema.Types.Mixed, default: {} },
        createdAt: String,
    },
    { _id: false }
);

const workspaceSchema = new mongoose.Schema(
    {
        _id: String, // the workspaceId (a UUID)
        tokenHash: { type: String, required: true },
        docs: { type: [documentSchema], default: [] },
        lastActive: { type: Date, default: Date.now, index: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

export const Workspace = mongoose.models.Workspace ?? mongoose.model("Workspace", workspaceSchema);