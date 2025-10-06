// wallet.js
const EC = require('elliptic').ec;
const ec = new EC('secp256k1'); // same curve as bitcoin/ethereum-ish
const crypto = require('crypto');

function createKeyPair() {
  const key = ec.genKeyPair();
  const publicKey = key.getPublic('hex');
  const privateKey = key.getPrivate('hex');
  return { publicKey, privateKey };
}

function signTransaction({from, to, amount}, privateKeyHex) {
  const key = ec.keyFromPrivate(privateKeyHex, 'hex');
  const txHash = crypto.createHash('sha256').update(from + to + amount).digest('hex');
  const signature = key.sign(txHash, 'hex').toDER('hex');
  return signature;
}

function verifyTransaction(tx) {
  // tx: {from, to, amount, signature, publicKey}
  if (tx.from === 'network') return true; // reward tx
  const key = ec.keyFromPublic(tx.publicKey, 'hex');
  const txHash = crypto.createHash('sha256').update(tx.from + tx.to + tx.amount).digest('hex');
  try {
    return key.verify(txHash, tx.signature);
  } catch (e) {
    return false;
  }
}

module.exports = { createKeyPair, signTransaction, verifyTransaction };
