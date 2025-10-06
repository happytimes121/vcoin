// server.js
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const Blockchain = require('./blockchain');
const { createKeyPair, signTransaction, verifyTransaction } = require('./wallet');
const { v4: uuidv4 } = require('uuid');

const PORT = process.env.PORT || 3000;
const app = express();
app.use(bodyParser.json());
app.use(cors());
app.use(express.static('public'));

const blockchain = new Blockchain(3); // demo difficulty

// endpoints

app.get('/chain', (req, res) => {
  res.json({ length: blockchain.chain.length, chain: blockchain.chain, pending: blockchain.pendingTransactions });
});

app.post('/transactions/new', (req, res) => {
  const tx = req.body;
  // basic validation
  if (!tx.from || !tx.to || typeof tx.amount !== 'number' || !tx.signature || !tx.publicKey) {
    return res.status(400).json({ error: 'invalid transaction format' });
  }
  // verify signature
  if (!verifyTransaction(tx)) {
    return res.status(400).json({ error: 'invalid signature' });
  }
  const index = blockchain.createTransaction(tx);
  res.json({ message: `Transaction will be added to block ${index}` });
});

app.get('/transactions/pending', (req, res) => {
  res.json(blockchain.pendingTransactions);
});

app.get('/mine', (req, res) => {
  const minerAddress = req.query.address;
  if (!minerAddress) return res.status(400).json({ error: 'miner address required as ?address=PUBKEY' });

  const block = blockchain.minePendingTransactions(minerAddress);
  res.json({ message: 'New block mined', block });
});

app.get('/balance/:address', (req, res) => {
  const address = req.params.address;
  const bal = blockchain.getBalance(address);
  res.json({ address, balance: bal });
});

app.post('/wallet/new', (req, res) => {
  const kp = createKeyPair();
  res.json(kp);
});

app.post('/nodes/register', (req, res) => {
  const { nodes } = req.body;
  if (!nodes || !Array.isArray(nodes)) return res.status(400).json({ error: 'nodes must be array' });
  nodes.forEach(n => blockchain.registerNode(n));
  res.json({ message: 'Nodes registered', nodes: Array.from(blockchain.nodes) });
});

app.get('/nodes/resolve', async (req, res) => {
  const replaced = await blockchain.resolveConflicts();
  if (replaced) res.json({ message: 'Chain was replaced', chain: blockchain.chain });
  else res.json({ message: 'Chain is authoritative', chain: blockchain.chain });
});

app.listen(PORT, () => {
  console.log(`vcoin demo listening on port ${PORT}`);
});
