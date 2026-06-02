import { ChromaClient } from "chromadb";
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const client = new ChromaClient({
    path: process.env.CHROMA_URL || "http://localhost:8000"
});

const COLLECTION_NAME = "ecommerce_users";

async function getCollection() {
    return await client.getOrCreateCollection({
        name: COLLECTION_NAME,
        metadata: { "hnsw:space": "cosine" }
    });
}

app.post('/api/vectors/users', async (req, res) => {
    try {
        const { users } = req.body; 
        // users is an array of { id: string, vector: number[], data: object }
        if (!users || !users.length) return res.status(400).send("No users provided");

        const collection = await getCollection();
        
        const ids = users.map(u => String(u.id));
        const embeddings = users.map(u => u.vector);
        // ChromaDB metadata só aceita strings, números ou booleanos.
        const metadatas = users.map(u => ({ data: JSON.stringify(u.data) }));

        await collection.upsert({
            ids,
            embeddings,
            metadatas
        });

        res.json({ success: true, count: users.length });
    } catch (e) {
        console.error('Error during upsert:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/vectors/search', async (req, res) => {
    try {
        const { vector, limit = 10 } = req.body;
        if (!vector) return res.status(400).send("No vector provided");

        const collection = await getCollection();

        // Faz a busca usando o vetor
        const results = await collection.query({
            queryEmbeddings: [vector],
            nResults: limit
        });

        // results.metadatas[0] contém os top K metadados para o nosso único vetor de busca
        const nearestUsers = (results.metadatas[0] || []).map(meta => JSON.parse(meta.data));

        res.json({ users: nearestUsers });
    } catch (e) {
        console.error('Error during search:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/status', async (req, res) => {
    try {
        const heartbeat = await client.heartbeat();
        const collection = await getCollection();
        const count = await collection.count();
        res.json({
            status: 'ok',
            chromadb: { connected: true, heartbeat },
            collection: { name: COLLECTION_NAME, vectorsStored: count }
        });
    } catch (e) {
        res.status(500).json({ status: 'error', chromadb: { connected: false }, error: e.message });
    }
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`🚀 Backend rodando na porta ${port}`));
