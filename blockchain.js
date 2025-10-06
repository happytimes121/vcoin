// blockchain.js
const crypto = require('crypto');

class Block {
  constructor(index, timestamp, transactions, nonce, previousHash) {
    this.index = index;
    this.timestamp = timestamp;
    this.transactions = transactions;
    this.nonce = nonce;
    this.previousHash = previousHash;
    this.hash = this.computeHash();
  }

  computeHash() {
    const blockString = this.index + this.timestamp + JSON.stringify(this.transactions) + this.nonce + this.previousHash;
    return crypto.createHash('sha256').update(blockString).digest('hex');
  }
}

class Blockchain {
  constructor(difficulty = 3) { // difficulty small for demo
    this.chain = [];
    this.pendingTransactions = [];
    this.nodes = new Set();
    this.difficulty = difficulty;
    this.createGenesisBlock();
  }

  createGenesisBlock() {
    const genesis = new Block(0, Date.now(), [], 0, "0");
    this.chain.push(genesis);
  }

  getLastBlock() {
    return this.chain[this.chain.length - 1];
  }

  createTransaction(tx) {
    // tx: {from, to, amount, signature, publicKey}
    this.pendingTransactions.push(tx);
    return this.getLastBlock().index + 1;
  }

  minePendingTransactions(minerAddress) {
    const lastBlock = this.getLastBlock();
    const index = lastBlock.index + 1;
    const timestamp = Date.now();
    const transactionsToInclude = this.pendingTransactions.slice(); // copy
    // reward transaction
    const rewardTx = { from: "network", to: minerAddress, amount: 1 };
    transactionsToInclude.push(rewardTx);

    const {nonce, hash} = this.proofOfWork(index, timestamp, transactionsToInclude, lastBlock.hash);
    const block = new Block(index, timestamp, transactionsToInclude, nonce, lastBlock.hash);
    // ensure hash matches computed
    if (block.hash !== hash) block.hash = hash;

    this.chain.push(block);
    this.pendingTransactions = [];
    return block;
  }

  proofOfWork(index, timestamp, transactions, previousHash) {
    let nonce = 0;
    while (true) {
      const blockString = index + timestamp + JSON.stringify(transactions) + nonce + previousHash;
      const hash = crypto.createHash('sha256').update(blockString).digest('hex');
      if (hash.substring(0, this.difficulty) === '0'.repeat(this.difficulty)) {
        return { nonce, hash };
      }
      nonce++;
      // note: in JS this loop will keep running; difficulty must remain small on demo hosts
    }
  }

  isValidChain(chain) {
    for (let i = 1; i < chain.length; i++) {
      const current = chain[i];
      const prev = chain[i-1];
      if (current.previousHash !== prev.hash) return false;
      const recomputed = crypto.createHash('sha256')
        .update(current.index + current.timestamp + JSON.stringify(current.transactions) + current.nonce + current.previousHash)
        .digest('hex');
      if (recomputed !== current.hash) return false;
      if (current.hash.substring(0, this.difficulty) !== '0'.repeat(this.difficulty)) return false;
    }
    // basic genesis check
    if (chain.length === 0) return false;
    return true;
  }

  registerNode(address) {
    this.nodes.add(address);
  }

  async resolveConflicts() {
    // naive: fetch /chain from known nodes, pick longest valid chain
    const axios = require('axios');
    let newChain = null;
    let maxLength = this.chain.length;

    for (let node of this.nodes) {
      try {
        const res = await axios.get(`${node}/chain`);
        const length = res.data.length;
        const chain = res.data.chain;
        if (length > maxLength && this.isValidChain(chain)) {
          maxLength = length;
          newChain = chain;
        }
      } catch (e) {
        // ignore node errors
      }
    }

    if (newChain) {
      this.chain = newChain;
      return true;
    }
    return false;
  }

  getBalance(address) {
    let balance = 0;
    for (const block of this.chain) {
      for (const tx of block.transactions) {
        if (tx.from === address) balance -= tx.amount;
        if (tx.to === address) balance += tx.amount;
      }
    }
    // pending txs included optionally
    for (const tx of this.pendingTransactions) {
      if (tx.from === address) balance -= tx.amount;
      if (tx.to === address) balance += tx.amount;
    }
    return balance;
  }
}

module.exports = Blockchain;
