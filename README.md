# 🛒 E-commerce Recommendation System

Sistema de recomendação de produtos com **TensorFlow.js**, **ChromaDB** (banco de dados vetorial) e backend **Node.js/Express**. O modelo é treinado localmente no browser usando um Web Worker, e utiliza busca por similaridade vetorial para recomendar produtos com base no perfil do usuário selecionado.

---

## 🏗️ Arquitetura

```
Browser (Vanilla JS MVC)
│
├── Web Worker (TensorFlow.js)
│   ├── Gera vetores de usuários e produtos
│   ├── POST /api/vectors/users → ingere vetores no ChromaDB
│   ├── POST /api/vectors/search → busca os K vizinhos mais próximos
│   └── Treina o modelo neural apenas com usuários similares
│
└── Backend (Node.js + Express) :3001
    └── ChromaDB :8000  (banco vetorial persistente via Docker)
```

**Fluxo de recomendação:**
1. Usuário é selecionado na interface
2. Ao clicar em **"Train Recommendation Model"**, o Worker:
   - Na **primeira execução**: codifica todos os usuários em vetores e os salva no ChromaDB
   - Nas execuções seguintes: busca os **10 vizinhos mais próximos** do usuário selecionado
3. O modelo neural é treinado apenas com esse subconjunto relevante
4. As recomendações de produtos são exibidas ordenadas por score de similaridade

---

## 📁 Estrutura do Projeto

```
├── index.html                  # Interface principal
├── index.js                    # Entry point da aplicação
├── src/
│   ├── controller/             # Controladores MVC
│   │   ├── WorkerController.js         # Gerencia o Web Worker
│   │   ├── ModelTrainingController.js  # Controla o fluxo de treino
│   │   └── TFVisorController.js        # Integração com TF Visor
│   ├── workers/
│   │   └── modelTrainingWorker.js  # TensorFlow.js + integração ChromaDB
│   ├── view/                   # Camada de visualização DOM
│   └── events/
│       └── constants.js        # Eventos do sistema
├── data/
│   ├── users.json              # 100 usuários com histórico de compras
│   └── products.json           # 35 produtos em 6 categorias
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       └── server.js           # API Express + cliente ChromaDB
└── docker-compose.yml          # ChromaDB + Backend
```

---

## 🚀 Como Iniciar o Projeto

### Pré-requisitos

- [Node.js](https://nodejs.org/) v18+
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) rodando

---

### 1️⃣ Subir o ChromaDB e o Backend (Docker)

```bash
docker-compose up -d --build
```

Aguarde até ambos os containers estarem `Up`:

```bash
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

**Resultado esperado:**
```
NAMES               STATUS          PORTS
ecommerce-backend   Up X minutes    0.0.0.0:3001->3001/tcp
chromadb            Up X minutes    0.0.0.0:8000->8000/tcp
```

---

### 2️⃣ Instalar dependências do frontend

```bash
npm install
```

---

### 3️⃣ Iniciar o servidor do frontend

```bash
npm start
```

Abra o browser em: **http://localhost:8080**

---

## ✅ Como Validar que Está Funcionando

### 🔵 1. Verificar se o ChromaDB está vivo

```bash
curl http://localhost:8000/api/v2/heartbeat
```

**Esperado:**
```json
{"nanosecond heartbeat": 1780366911835114166}
```

---

### 🟢 2. Verificar status do Backend + conexão com ChromaDB

```bash
curl http://localhost:3001/api/status
```

**Esperado:**
```json
{
  "status": "ok",
  "chromadb": { "connected": true, "heartbeat": ... },
  "collection": {
    "name": "ecommerce_users",
    "vectorsStored": 0
  }
}
```

> `vectorsStored: 0` é normal antes do primeiro treino. Após treinar, o valor será `100` (um vetor por usuário).

---

### 🟡 3. Testar a interface e o fluxo de recomendação

1. Acesse **http://localhost:8080**
2. Selecione um usuário na lista lateral
3. Clique em **"Train Recommendation Model"**
4. Aguarde o progresso (a barra avançará durante a ingestão e o treino)
5. Os produtos recomendados serão exibidos ordenados por relevância

---

### 🔴 4. Confirmar que os vetores foram salvos no ChromaDB

Após o primeiro treino, execute novamente:

```bash
curl http://localhost:3001/api/status
```

**Esperado:**
```json
{
  "status": "ok",
  "chromadb": { "connected": true },
  "collection": {
    "name": "ecommerce_users",
    "vectorsStored": 100
  }
}
```

---

### 🔵 5. Inspecionar a coleção diretamente no ChromaDB

```bash
curl "http://localhost:8000/api/v2/tenants/default_tenant/databases/default_database/collections" \
  | python3 -m json.tool
```

Você verá a coleção `ecommerce_users` com `"dimension": 14` (tamanho do vetor gerado pelo TF.js).

---

## 🧠 Como Funciona o Banco Vetorial

Cada usuário é codificado em um **vetor de 14 dimensões** pelo TensorFlow.js, baseado em:

| Componente | Peso | Descrição |
|---|---|---|
| Preço médio das compras | 20% | Normalizado entre min/max |
| Faixa etária | 10% | Normalizado entre min/max |
| Categorias preferidas | 40% | One-hot encoding |
| Cores preferidas | 30% | One-hot encoding |

Esses vetores são armazenados no ChromaDB com métrica **cosine similarity** (algoritmo HNSW). Quando um usuário é selecionado, o sistema busca os **10 usuários mais similares** e treina o modelo apenas com esse subconjunto — tornando o treino mais rápido e as recomendações mais precisas.

---

## 📦 Dados de Exemplo

| Dataset | Quantidade |
|---|---|
| Usuários | 100 (idades 17–64) |
| Produtos | 35 itens |
| Categorias | 6 (eletrônicos, vestuário, calçados, acessórios, beleza, livros) |

### Perfis comportamentais representados:
- 💻 **Tech:** Notebook, teclado, mouse, tablet
- 👗 **Moda:** Vestidos, calças, sapatilhas
- 🏃 **Esporte:** Tênis, câmera de ação, short
- 💄 **Beleza:** Perfume, hidratante, protetor solar
- 📚 **Leitores:** Livros, agenda, mochila
- 🎩 **Premium:** Couro, relógio, sapato social

---

## 🐳 Gerenciamento dos Containers

```bash
# Parar os serviços
docker-compose down

# Parar e apagar os dados do ChromaDB (volume)
docker-compose down -v

# Ver logs do backend
docker logs ecommerce-backend -f

# Ver logs do ChromaDB
docker logs chromadb -f

# Reiniciar apenas o backend (após mudanças no código)
docker restart ecommerce-backend
```

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologia |
|---|---|
| Frontend | Vanilla JS (MVC pattern) |
| ML / Recomendação | TensorFlow.js 4.22 (Web Worker) |
| Banco Vetorial | ChromaDB 1.0 (cosine similarity / HNSW) |
| Backend API | Node.js + Express |
| Infraestrutura | Docker + Docker Compose |
