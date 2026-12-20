
export class MemoryWorkspaceStore {
    #workspaces = new Map();

    async count() {
        return this.#workspaces.size;
    }

    async create({ id, tokenHash }) {
        this.#workspaces.set(id, { id, tokenHash, docs: new Map(), lastActive: Date.now() });
    }


    async get(id) {
        const w = this.#workspaces.get(id);
        return w ? { id: w.id, tokenHash: w.tokenHash, docs: [...w.docs.values()], lastActive: w.lastActive } : null;
    }

    async touch(id) {
        const w = this.#workspaces.get(id);
        if (w) w.lastActive = Date.now();
    }

    async addDoc(id, record) {
        const w = this.#workspaces.get(id);
        if (!w) return false;
        w.docs.set(record.id, record);
        return true;
    }

    async removeDoc(id, docId) {
        const w = this.#workspaces.get(id);
        return w ? w.docs.delete(docId) : false;
    }

    async remove(id) {
        return this.#workspaces.delete(id);
    }

    async findIdle(cutoff) {
        return [...this.#workspaces.values()].filter((w) => w.lastActive < cutoff).map((w) => w.id);
    }
}