/**
 * web3.js — Scholarship DApp
 * ─────────────────────────────────────────────────────────────────
 * Covers every function and event in the Scholarship contract:
 *
 *  View:  admin(), applicants(address), totalDonations(), getBalance()
 *  Write: donate() payable, applyForScholarship(), releaseFunds(address, uint256)
 *  Events: Donated, Applied, FundsReleased
 *
 * Replace CONTRACT_ADDRESS after deploying your contract.
 */

// ── ABI ────────────────────────────────────────────────────────
const contractABI = [
  {
      "inputs": [],
      "stateMutability": "nonpayable",
      "type": "constructor"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "applicant",
          "type": "address"
        }
      ],
      "name": "Applied",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "donor",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "amount",
          "type": "uint256"
        }
      ],
      "name": "Donated",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "recipient",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "amount",
          "type": "uint256"
        }
      ],
      "name": "FundsReleased",
      "type": "event"
    },
    {
      "inputs": [],
      "name": "admin",
      "outputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "stateMutability": "view",
      "type": "function",
      "constant": true
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "name": "applicants",
      "outputs": [
        {
          "internalType": "bool",
          "name": "",
          "type": "bool"
        }
      ],
      "stateMutability": "view",
      "type": "function",
      "constant": true
    },
    {
      "inputs": [],
      "name": "totalDonations",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function",
      "constant": true
    },
    {
      "inputs": [],
      "name": "donate",
      "outputs": [],
      "stateMutability": "payable",
      "type": "function",
      "payable": true
    },
    {
      "inputs": [],
      "name": "applyForScholarship",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address payable",
          "name": "recipient",
          "type": "address"
        },
        {
          "internalType": "uint256",
          "name": "amount",
          "type": "uint256"
        }
      ],
      "name": "releaseFunds",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "getBalance",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function",
      "constant": true
    }
];

// ── Config — replace after deployment ─────────────────────────
const CONTRACT_ADDRESS = "0x87826fBAc98D14a81D869C96E4dB8e5457266Bec";

// ── State ──────────────────────────────────────────────────────
let web3, contract;
let currentAccount = null;
let isAdmin        = false;
let hasApplied     = false;
let eventSubs      = [];

// ── Init ───────────────────────────────────────────────────────
window.addEventListener("load", () => {
  if (typeof window.ethereum === "undefined") {
    ui.setNotice("MetaMask not detected. Please install a Web3 wallet.", "error");
    document.getElementById("connect-btn").disabled = true;
  }
});

// ── Connect wallet ─────────────────────────────────────────────
async function connectWallet() {
  const btn = document.getElementById("connect-btn");
  btn.textContent = "Connecting…";
  btn.disabled = true;

  try {
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    currentAccount = accounts[0];

    web3     = new Web3(window.ethereum);
    contract = new web3.eth.Contract(contractABI, CONTRACT_ADDRESS);

    // Update header
    document.getElementById("wallet-address").textContent = shortAddr(currentAccount); document.getElementById("wallet-pill").classList.add("show");
    const pill = document.getElementById("wallet-pill"); if(pill) pill.classList.add("show");
    btn.textContent = "Connected";
    btn.classList.add("is-connected");
    btn.disabled = false;

    await refreshStats();
    await checkAdminStatus();
    await checkApplicantStatus();
    await loadEventHistory();
    subscribeToEvents();

    window.ethereum.on("accountsChanged", onAccountChanged);

    ui.setNotice("Wallet connected successfully.", "success");
  } catch (err) {
    btn.textContent = "Connect Wallet";
    btn.disabled = false;
    ui.setNotice(
      err.code === 4001 ? "Connection rejected." : "Connection failed: " + (err.message || "Unknown error"),
      "error"
    );
  }
}

// ── Refresh on-chain stats ─────────────────────────────────────
async function refreshStats() {
  try {
    const [balWei, totalWei] = await Promise.all([
      contract.methods.getBalance().call(),
      contract.methods.totalDonations().call()
    ]);

    const balEth   = parseFloat(web3.utils.fromWei(balWei,   "ether")).toFixed(4);
    const totalEth = parseFloat(web3.utils.fromWei(totalWei, "ether")).toFixed(4);

    animateValue("stat-balance",       balEth,   "ETH");
    animateValue("stat-total-donated", totalEth, "ETH");

    // Footer contract address
    document.getElementById("footer-contract").textContent = shortAddr(CONTRACT_ADDRESS, 10);
  } catch (err) {
    console.warn("refreshStats:", err);
  }
}

// ── Check admin ────────────────────────────────────────────────
async function checkAdminStatus() {
  try {
    const adminAddr = await contract.methods.admin().call();
    isAdmin = adminAddr.toLowerCase() === currentAccount.toLowerCase();

    const adminPanel = document.getElementById("admin-panel");
    const adminBadge = document.getElementById("admin-badge");
    if (adminPanel) adminPanel.style.display = isAdmin ? "block" : "none";
    if (adminBadge) adminBadge.style.display  = isAdmin ? "inline-flex" : "none";

    // Show admin address in stats
    document.getElementById("stat-admin").textContent = shortAddr(adminAddr, 10);
  } catch (err) {
    console.warn("checkAdminStatus:", err);
  }
}

// ── Check if current account already applied ──────────────────
async function checkApplicantStatus() {
  try {
    hasApplied = await contract.methods.applicants(currentAccount).call();
    const applyBtn = document.getElementById("apply-btn");
    if (applyBtn) {
      applyBtn.disabled   = hasApplied;
      applyBtn.textContent = hasApplied ? "Already Applied ✓" : "Submit Application";
      if (hasApplied) applyBtn.classList.add("is-applied");
    }
    document.getElementById("stat-applied").textContent = hasApplied ? "Yes" : "No";
  } catch (err) {
    console.warn("checkApplicantStatus:", err);
  }
}

// ─────────────────────────────────────────────────────────────────
// DONATE
// ─────────────────────────────────────────────────────────────────
async function donate() {
  const input  = document.getElementById("donation-amount");
  const btn    = document.getElementById("donate-btn");
  const amount = input ? input.value.trim() : "";

  if (!currentAccount) { ui.setNotice("Connect your wallet first.", "error"); return; }
  if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
    ui.setNotice("Enter a valid ETH amount greater than 0.", "error"); return;
  }

  const weiValue = web3.utils.toWei(amount, "ether");
  btn.disabled = true;
  btn.innerHTML = '<span class="spin">⟳</span> Confirming…';
  ui.setNotice("Awaiting transaction confirmation…", "pending");

  try {
    const tx = await contract.methods.donate().send({ from: currentAccount, value: weiValue });
    input.value = "";
    ui.setNotice(
      `✓ Donation of ${amount} ETH recorded. Tx: <span class="tx-hash">${tx.transactionHash}</span>`,
      "success"
    );
    await refreshStats();
  } catch (err) {
    ui.setNotice(
      err.code === 4001 ? "Transaction cancelled." : "Donation failed: " + (err.message || "Unknown error"),
      "error"
    );
  } finally {
    btn.disabled = false;
    btn.textContent = "Donate Now";
  }
}

// ─────────────────────────────────────────────────────────────────
// APPLY FOR SCHOLARSHIP
// ─────────────────────────────────────────────────────────────────
async function applyForScholarship() {
  const btn = document.getElementById("apply-btn");
  if (!currentAccount) { ui.setNotice("Connect your wallet first.", "error"); return; }
  if (hasApplied)       { ui.setNotice("This address has already applied.", "error"); return; }

  btn.disabled = true;
  btn.innerHTML = '<span class="spin">⟳</span> Submitting…';
  ui.setNotice("Submitting application to the blockchain…", "pending");

  try {
    const tx = await contract.methods.applyForScholarship().send({ from: currentAccount });
    hasApplied = true;
    btn.textContent = "Already Applied ✓";
    btn.classList.add("is-applied");
    document.getElementById("stat-applied").textContent = "Yes";
    ui.setNotice(
      `✓ Application submitted! Tx: <span class="tx-hash">${tx.transactionHash}</span>`,
      "success"
    );
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Submit Application";
    if (err.code === 4001) {
      ui.setNotice("Transaction cancelled.", "error");
    } else if (err.message && err.message.includes("Already applied")) {
      ui.setNotice("Already applied on-chain.", "error");
      hasApplied = true;
      btn.textContent = "Already Applied ✓";
      btn.classList.add("is-applied");
    } else {
      ui.setNotice("Application failed: " + (err.message || "Unknown error"), "error");
    }
  }
}

// ─────────────────────────────────────────────────────────────────
// RELEASE FUNDS (admin only)
// ─────────────────────────────────────────────────────────────────
async function releaseFunds() {
  const recipientInput = document.getElementById("release-recipient");
  const amountInput    = document.getElementById("release-amount");
  const btn            = document.getElementById("release-btn");

  const recipient = recipientInput ? recipientInput.value.trim() : "";
  const amountEth = amountInput    ? amountInput.value.trim()    : "";

  if (!currentAccount) { ui.setNotice("Connect your wallet first.", "error"); return; }
  if (!isAdmin)         { ui.setNotice("Only the admin can release funds.", "error"); return; }
  if (!web3.utils.isAddress(recipient)) {
    ui.setAdminResult("Enter a valid recipient address (0x…).", "error"); return;
  }
  if (!amountEth || isNaN(amountEth) || parseFloat(amountEth) <= 0) {
    ui.setAdminResult("Enter a valid ETH amount.", "error"); return;
  }

  const weiAmount = web3.utils.toWei(amountEth, "ether");
  btn.disabled = true;
  btn.innerHTML = '<span class="spin">⟳</span> Releasing…';
  ui.setAdminResult("Awaiting transaction confirmation…", "pending");

  try {
    const tx = await contract.methods.releaseFunds(recipient, weiAmount)
      .send({ from: currentAccount });

    recipientInput.value = "";
    amountInput.value    = "";
    ui.setAdminResult(
      `✓ Released ${amountEth} ETH to ${shortAddr(recipient)}.<br><span class="tx-hash">${tx.transactionHash}</span>`,
      "success"
    );
    await refreshStats();
  } catch (err) {
    if (err.code === 4001) {
      ui.setAdminResult("Transaction cancelled.", "error");
    } else if (err.message && err.message.includes("Only admin")) {
      ui.setAdminResult("Rejected: only the admin can release funds.", "error");
    } else if (err.message && err.message.includes("Insufficient balance")) {
      ui.setAdminResult("Insufficient contract balance.", "error");
    } else {
      ui.setAdminResult("Release failed: " + (err.message || "Unknown error"), "error");
    }
  } finally {
    btn.disabled = false;
    btn.textContent = "Release Funds";
  }
}


// ─────────────────────────────────────────────────────────────────
// EVENT SUBSCRIPTIONS + HISTORY
// ─────────────────────────────────────────────────────────────────
function subscribeToEvents() {
  eventSubs.forEach(s => { try { s.unsubscribe(); } catch(_) {} });
  eventSubs = [];

  const handlers = {
    Donated:       (e) => {
      const eth = parseFloat(web3.utils.fromWei(e.returnValues.amount, "ether")).toFixed(4);
      addFeedEntry({ icon: "💎", label: shortAddr(e.returnValues.donor), detail: `donated ${eth} ETH`, txHash: e.transactionHash, blockNum: e.blockNumber, color: "#c9a84c", isLive: true });
      refreshStats();
    },
    Applied:       (e) => {
      addFeedEntry({ icon: "📋", label: shortAddr(e.returnValues.applicant), detail: "applied for scholarship", txHash: e.transactionHash, blockNum: e.blockNumber, color: "#4c9ac9", isLive: true });
    },
    FundsReleased: (e) => {
      const eth = parseFloat(web3.utils.fromWei(e.returnValues.amount, "ether")).toFixed(4);
      addFeedEntry({ icon: "🏦", label: shortAddr(e.returnValues.recipient), detail: `received ${eth} ETH`, txHash: e.transactionHash, blockNum: e.blockNumber, color: "#4cc9a8", isLive: true });
      refreshStats();
    }
  };

  ["Donated", "Applied", "FundsReleased"].forEach(name => {
    try {
      const sub = contract.events[name]({ fromBlock: "latest" })
        .on("data", handlers[name])
        .on("error", err => console.warn(`${name} sub error:`, err));
      eventSubs.push(sub);
    } catch(err) { console.warn(`Could not subscribe to ${name}:`, err); }
  });
}

async function loadEventHistory() {
  try {
    const latest    = await web3.eth.getBlockNumber();
    const fromBlock = Math.max(0, latest - 5000);

    const [donated, applied, released] = await Promise.all([
      contract.getPastEvents("Donated",       { fromBlock, toBlock: "latest" }),
      contract.getPastEvents("Applied",       { fromBlock, toBlock: "latest" }),
      contract.getPastEvents("FundsReleased", { fromBlock, toBlock: "latest" })
    ]);

    const all = [
      ...donated.map(e => ({
        blockNumber: e.blockNumber, txHash: e.transactionHash,
        icon: "💎", color: "#c9a84c",
        label:  shortAddr(e.returnValues.donor),
        detail: `donated ${parseFloat(web3.utils.fromWei(e.returnValues.amount, "ether")).toFixed(4)} ETH`,
        isLive: false
      })),
      ...applied.map(e => ({
        blockNumber: e.blockNumber, txHash: e.transactionHash,
        icon: "📋", color: "#4c9ac9",
        label:  shortAddr(e.returnValues.applicant),
        detail: "applied for scholarship",
        isLive: false
      })),
      ...released.map(e => ({
        blockNumber: e.blockNumber, txHash: e.transactionHash,
        icon: "🏦", color: "#4cc9a8",
        label:  shortAddr(e.returnValues.recipient),
        detail: `received ${parseFloat(web3.utils.fromWei(e.returnValues.amount, "ether")).toFixed(4)} ETH`,
        isLive: false
      }))
    ].sort((a, b) => b.blockNumber - a.blockNumber).slice(0, 30);

    all.forEach(e => addFeedEntry(e));
    if (all.length === 0) feedPlaceholder("No events found in the last 5 000 blocks.");
  } catch (err) {
    console.warn("loadEventHistory:", err.message);
    feedPlaceholder("Historical events unavailable for this node.");
  }
}

// ─────────────────────────────────────────────────────────────────
// FEED UI
// ─────────────────────────────────────────────────────────────────
function addFeedEntry({ icon, label, detail, txHash, blockNum, color, isLive }) {
  const feed = document.getElementById("event-feed");
  if (!feed) return;
  const ph = feed.querySelector(".feed-empty");
  if (ph) ph.remove();

  // Derive type tag from icon
  const typeMap = { "💎": ["donated","Donated"], "📋": ["applied","Applied"], "🏦": ["released","Released"] };
  const [typeClass, typeLabel] = typeMap[icon] || ["donated","Event"];

  const row = document.createElement("div");
  row.className = "feed-row";
  row.innerHTML = `
    <span class="feed-type ${typeClass}">${typeLabel}</span>
    <span class="feed-text"><strong>${label}</strong> ${detail}</span>
    ${isLive ? '<span class="live-tag">live</span>' : ""}
    <a class="feed-link" href="https://etherscan.io/tx/${txHash}" target="_blank" rel="noopener">${shortAddr(txHash, 8)}</a>
  `;
  feed.insertBefore(row, feed.firstChild);
  requestAnimationFrame(() => row.classList.add("in"));
  while (feed.children.length > 30) feed.removeChild(feed.lastChild);
}

function feedPlaceholder(msg) {
  const feed = document.getElementById("event-feed");
  if (!feed || feed.children.length > 0) return;
  const el = document.createElement("div");
  el.className = "feed-empty";
  el.textContent = msg;
  feed.appendChild(el);
}

// ─────────────────────────────────────────────────────────────────
// ACCOUNT CHANGE
// ─────────────────────────────────────────────────────────────────
async function onAccountChanged(accounts) {
  eventSubs.forEach(s => { try { s.unsubscribe(); } catch(_) {} });
  eventSubs = [];

  if (!accounts.length) {
    currentAccount = null; isAdmin = false; hasApplied = false;
    document.getElementById("wallet-pill").classList.remove("show");
    const pill2 = document.getElementById("wallet-pill"); if(pill2) pill2.classList.remove("show");
    const btn = document.getElementById("connect-btn");
    btn.textContent = "Connect Wallet"; btn.classList.remove("is-connected");
    document.getElementById("admin-panel").style.display = "none";
    document.getElementById("admin-badge").style.display = "none";
    document.getElementById("event-feed").innerHTML = '<div class="feed-empty">Connect wallet to view events…</div>';
    ui.setNotice("Wallet disconnected.", "info");
    return;
  }

  currentAccount = accounts[0];
  hasApplied = false;
  document.getElementById("wallet-address").textContent = shortAddr(currentAccount); document.getElementById("wallet-pill").classList.add("show");
  const btn = document.getElementById("connect-btn");
  btn.textContent = "Connected"; btn.classList.add("is-connected");

  await refreshStats();
  await checkAdminStatus();
  await checkApplicantStatus();
  await loadEventHistory();
  subscribeToEvents();
  ui.setNotice("Account switched.", "info");
}

// ─────────────────────────────────────────────────────────────────
// UI HELPERS
// ─────────────────────────────────────────────────────────────────
const ui = {
  setNotice(html, type) {
    const el = document.getElementById("global-notice");
    if (!el) return;
    el.innerHTML = html;
    el.className = `global-notice ${type}`;
    el.style.display = "block";
  },
  setAdminResult(html, type) {
    const el = document.getElementById("release-result");
    if (!el) return;
    el.innerHTML = html;
    el.style.display = "block"; el.className = `panel-result ${type}`;
  }
};

function animateValue(id, target, suffix = "") {
  const el = document.getElementById(id);
  if (!el) return;
  const from = parseFloat(el.dataset.raw || 0);
  const to   = parseFloat(target);
  el.dataset.raw = to;
  const dur = 700, t0 = performance.now();
  function tick(now) {
    const p = Math.min((now - t0) / dur, 1);
    const ease = p < 0.5 ? 2*p*p : -1+(4-2*p)*p;
    el.textContent = (from + (to - from) * ease).toFixed(4) + " " + suffix;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function shortAddr(addr, chars = 6) {
  if (!addr || addr.length < 12) return addr;
  return addr.slice(0, chars) + "…" + addr.slice(-4);
}