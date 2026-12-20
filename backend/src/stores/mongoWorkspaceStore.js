import { Workspace } from "../models/workspace.model.js";

const toRecord = (d) => ({
  id: d.id,
  filename: d.filename,
  size: d.size,
  totalPages: d.totalPages,
  chunkCount: d.chunkCount,
  redactions: d.redactions ?? {},
  createdAt: d.createdAt,
});

export class MongoWorkspaceStore {
  async count() {
    return Workspace.countDocuments();
  }
   async create({ id, tokenHash }) {
    await Workspace.create({ _id: id, tokenHash, docs: [], lastActive: new Date() });
  }
  async get(id) {
    const w = await Workspace.findById(id).lean();
    if (!w) return null;
    return { id: w._id, tokenHash: w.tokenHash, docs: (w.docs ?? []).map(toRecord), lastActive: w.lastActive.getTime() };
  }
  async touch(id) {
    await Workspace.updateOne({ _id: id }, { $set: { lastActive: new Date() } });
  }

    async addDoc(id, record) {
    const probe = new Workspace({ _id: id, tokenHash: "-", docs: [record] });
    await probe.validate(["docs"]);
    const clean = probe.toObject().docs[0];
    const result = await Workspace.updateOne({ _id: id }, { $push: { docs: clean } });
    return result.matchedCount > 0;
  }
  async removeDoc(id, docId) {
    const result = await Workspace.updateOne({ _id: id }, { $pull: { docs: { id: docId } } });
    return result.modifiedCount > 0;
  }
   async remove(id) {
    const result = await Workspace.deleteOne({ _id: id });
    return result.deletedCount > 0;
  }
   async findIdle(cutoff) {
    const found = await Workspace.find({ lastActive: { $lt: new Date(cutoff) } }, { _id: 1 }).lean();
    return found.map((w) => w._id);
  }
}