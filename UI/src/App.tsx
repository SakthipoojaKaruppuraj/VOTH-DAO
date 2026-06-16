import { useState, useEffect, useCallback } from 'react';
import { 
  createPublicClient, 
  createWalletClient, 
  custom, 
  formatEther, 
  parseEther,
  isAddress 
} from 'viem';
import { mainnet, sepolia } from 'viem/chains';
import { 
  HeartPulse, 
  Wallet, 
  Activity, 
  Users, 
  Award, 
  User, 
  Key, 
  Terminal, 
  ThumbsUp, 
  ThumbsDown, 
  Hourglass, 
  Trash2, 
  Copy, 
  Check, 
  PlusCircle, 
  Coins, 
  Heart,
  Send,
  Unlock,
  AlertTriangle,
  FolderOpen
} from 'lucide-react';
import './App.css';

// System Addresses
const CONTRACT_ADDRESSES = {
  treasury: "0xE60BB12F0Be445E2c096E09912b55d689C9C51B4",
  governance: "0x9bE513BD4027F6e2412EB4a39cD88Ebf357C2e2a",
  multisig: "0xDA94E6B6EaF0CDf4686385CD685a8e8D35f004FD"
};

// ABI Constants
const treasuryAbi = [
  { inputs: [], name: "totalDonations", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "donorCount", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "donor", type: "address" }], name: "isDonor", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "donate", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [], name: "getTreasuryBalance", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" }
] as const;

const governanceAbi = [
  { inputs: [], name: "ngoAdmin", outputs: [{ name: "", type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "", type: "uint256" }], name: "proposals", outputs: [{ name: "id", type: "uint256" }, { name: "title", type: "string" }, { name: "description", type: "string" }, { name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "yesVotes", type: "uint256" }, { name: "noVotes", type: "uint256" }, { name: "approved", type: "bool" }, { name: "executed", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "getProposalCount", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "_title", type: "string" }, { name: "_description", type: "string" }, { name: "_recipient", type: "address" }, { name: "_amount", type: "uint256" }], name: "createProposal", outputs: [], stateMutability: "external", type: "function" },
  { inputs: [{ name: "proposalId", type: "uint256" }, { name: "support", type: "bool" }], name: "vote", outputs: [], stateMutability: "external", type: "function" },
  { inputs: [{ name: "proposalId", type: "uint256" }], name: "approveProposal", outputs: [], stateMutability: "external", type: "function" },
  { inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], name: "hasVoted", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" }
] as const;

const multisigAbi = [
  { inputs: [], name: "required", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "owner", type: "address" }], name: "isOwner", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "getTransactionCount", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "", type: "uint256" }], name: "transactions", outputs: [{ name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "executed", type: "bool" }, { name: "approvals", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "txId", type: "uint256" }], name: "approveTransaction", outputs: [], stateMutability: "external", type: "function" },
  { inputs: [{ name: "txId", type: "uint256" }], name: "executeTransaction", outputs: [], stateMutability: "external", type: "function" },
  { inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], name: "approved", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" }
] as const;

// Interfaces
interface Proposal {
  id: number;
  title: string;
  description: string;
  recipient: string;
  amount: string;
  yesVotes: number;
  noVotes: number;
  approved: boolean;
  executed: boolean;
  hasVoted?: boolean;
}

interface MultisigTx {
  id: number;
  recipient: string;
  amount: string;
  executed: boolean;
  approvals: number;
  hasSigned?: boolean;
}

interface LogEntry {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

interface ToastEntry {
  id: number;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
}

function App() {
  // App view tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'propose' | 'multisig' | 'logs'>('dashboard');
  const [isSimulated, setIsSimulated] = useState<boolean>(true);
  
  // Wallet / Chain state
  const [userAddress, setUserAddress] = useState<string>('0x121c42443B663aFad01CAeDF842284c7eF4C79b4');
  const [isNgoAdmin, setIsNgoAdmin] = useState<boolean>(true);
  const [isDonor, setIsDonor] = useState<boolean>(true);
  const [isTrustee, setIsTrustee] = useState<boolean>(true);

  // Global DAO metrics
  const [treasuryBalance, setTreasuryBalance] = useState<string>('3.500');
  const [totalDonations, setTotalDonations] = useState<string>('3.500');
  const [donorCount, setDonorCount] = useState<number>(3);

  // Core Lists
  const [proposals, setProposals] = useState<Proposal[]>([
    {
      id: 0,
      title: "Renewable Power Learning Lab",
      description: "Procurement of custom student digital tabs and solar-powered charging arrays to provide off-grid education resources.",
      recipient: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
      amount: "0.8",
      yesVotes: 2,
      noVotes: 1,
      approved: false,
      executed: false,
      hasVoted: true
    }
  ]);

  const [multisigQueue, setMultisigQueue] = useState<MultisigTx[]>([]);

  // Form states
  const [donationAmount, setDonationAmount] = useState<string>('');
  const [propTitle, setPropTitle] = useState<string>('');
  const [propDesc, setPropDesc] = useState<string>('');
  const [propRecipient, setPropRecipient] = useState<string>('');
  const [propAmount, setPropAmount] = useState<string>('');

  // Interactive logs and notification toast elements
  const [logs, setLogs] = useState<LogEntry[]>([
    { timestamp: new Date().toTimeString().split(' ')[0], message: "React + Viem dashboard interface loaded successfully.", type: 'info' }
  ]);
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const [copied, setCopied] = useState<boolean>(false);

  // Trigger custom toast notification
  const addToast = useCallback((message: string, type: ToastEntry['type'] = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  // Write log to console window
  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    const timestamp = new Date().toTimeString().split(' ')[0];
    setLogs(prev => [...prev, { timestamp, message, type }]);
  }, []);

  // Format addresses for clean UX
  const truncateAddr = (addr: string) => {
    if (!addr) return 'Not Connected';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(userAddress);
    setCopied(true);
    addToast("Address copied to clipboard", "info");
    setTimeout(() => setCopied(false), 2000);
  };

  // Switch wallet mode or sync with live provider
  const toggleNetworkMode = async () => {
    if (!isSimulated) {
      // Revert to simulated sandbox preset
      setIsSimulated(true);
      setUserAddress('0x121c42443B663aFad01CAeDF842284c7eF4C79b4');
      setIsNgoAdmin(true);
      setIsDonor(true);
      setIsTrustee(true);
      
      setTreasuryBalance('2.500');
      setTotalDonations('3.500');
      setDonorCount(3);

      addToast("Returned to Simulated Sandbox Mode", "warning");
      addLog("Switched state to memory simulation", "warning");
    } else {
      // Connect using Viem
      const ethereum = (window as any).ethereum;
      if (ethereum) {
        try {
          addLog("Requesting MetaMask connectivity...", "info");
          
          const walletClient = createWalletClient({
            chain: sepolia,
            transport: custom(ethereum)
          });
          
          const publicClient = createPublicClient({
            chain: sepolia,
            transport: custom(ethereum)
          });

          const [address] = await walletClient.requestAddresses();
          setUserAddress(address);
          setIsSimulated(false);
          
          addToast("Connected to live EVM provider", "success");
          addLog(`Connected account: ${address}`, "success");
          
          // Try to pull live states from block
          syncLiveBlockchainData(publicClient, address);
        } catch (e: any) {
          addToast(`Connection failed: ${e.message}`, "error");
          addLog(`Viem client initialization failure: ${e.message}`, "error");
        }
      } else {
        addToast("MetaMask / Web3 provider not detected", "error");
        addLog("No ethereum interface found. Sandbox mode active.", "error");
      }
    }
  };

  // Sync live chain info using Viem public clients
  const syncLiveBlockchainData = async (publicClient: any, currentAddress: string) => {
    try {
      addLog("Synchronizing data from active blockchain contracts...", "info");
      
      // Read Treasury Balance
      const rawBalance = await publicClient.getBalance({ address: CONTRACT_ADDRESSES.treasury });
      const balanceEth = formatEther(rawBalance);
      setTreasuryBalance(parseFloat(balanceEth).toFixed(3));

      // Read total donations and donor counts
      const totDon = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.treasury,
        abi: treasuryAbi,
        functionName: 'totalDonations'
      }) as bigint;
      setTotalDonations(parseFloat(formatEther(totDon)).toFixed(3));

      const dCount = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.treasury,
        abi: treasuryAbi,
        functionName: 'donorCount'
      }) as bigint;
      setDonorCount(Number(dCount));

      // Query User Role States
      const isRegisteredDonor = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.treasury,
        abi: treasuryAbi,
        functionName: 'isDonor',
        args: [currentAddress]
      }) as boolean;
      setIsDonor(isRegisteredDonor);

      const ngoAdminAddress = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.governance,
        abi: governanceAbi,
        functionName: 'ngoAdmin'
      }) as string;
      setIsNgoAdmin(ngoAdminAddress.toLowerCase() === currentAddress.toLowerCase());

      const isSignerOwner = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.multisig,
        abi: multisigAbi,
        functionName: 'isOwner',
        args: [currentAddress]
      }) as boolean;
      setIsTrustee(isSignerOwner);

      // Load Proposals
      const proposalCount = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.governance,
        abi: governanceAbi,
        functionName: 'getProposalCount'
      }) as bigint;
      
      const loadedProps: Proposal[] = [];
      for (let i = 0; i < Number(proposalCount); i++) {
        const p = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.governance,
          abi: governanceAbi,
          functionName: 'proposals',
          args: [BigInt(i)]
        }) as [bigint, string, string, string, bigint, bigint, bigint, boolean, boolean];

        const userVoted = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.governance,
          abi: governanceAbi,
          functionName: 'hasVoted',
          args: [BigInt(i), currentAddress]
        }) as boolean;

        loadedProps.push({
          id: Number(p[0]),
          title: p[1],
          description: p[2],
          recipient: p[3],
          amount: formatEther(p[4]),
          yesVotes: Number(p[5]),
          noVotes: Number(p[6]),
          approved: p[7],
          executed: p[8],
          hasVoted: userVoted
        });
      }
      setProposals(loadedProps);

      // Load MultiSig transactions
      const txCount = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.multisig,
        abi: multisigAbi,
        functionName: 'getTransactionCount'
      }) as bigint;

      const loadedMultisig: MultisigTx[] = [];
      for (let i = 0; i < Number(txCount); i++) {
        const tx = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.multisig,
          abi: multisigAbi,
          functionName: 'transactions',
          args: [BigInt(i)]
        }) as [string, bigint, boolean, bigint];

        const userSigned = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.multisig,
          abi: multisigAbi,
          functionName: 'approved',
          args: [BigInt(i), currentAddress]
        }) as boolean;

        loadedMultisig.push({
          id: i,
          recipient: tx[0],
          amount: formatEther(tx[1]),
          executed: tx[2],
          approvals: Number(tx[3]),
          hasSigned: userSigned
        });
      }
      setMultisigQueue(loadedMultisig);

      addLog("Blockchain contracts synced successfully.", "success");
    } catch (e: any) {
      addLog(`Failed contract synchronization: ${e.message}`, "warning");
    }
  };

  // Perform Donation
  const handleDonate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donationAmount || parseFloat(donationAmount) <= 0) {
      addToast("Please input a valid donation amount", "warning");
      return;
    }

    if (isSimulated) {
      const addedValue = parseFloat(donationAmount);
      setTotalDonations(prev => (parseFloat(prev) + addedValue).toFixed(3));
      setTreasuryBalance(prev => (parseFloat(prev) + addedValue).toFixed(3));
      
      if (!isDonor) {
        setIsDonor(true);
        setDonorCount(prev => prev + 1);
      }

      addToast(`Simulated donation of ${donationAmount} ETH successful!`, "success");
      addLog(`Donated ${donationAmount} ETH to simulated treasury. Registered as Voter.`, "success");
      setDonationAmount('');
    } else {
      try {
        const ethereum = (window as any).ethereum;
        const walletClient = createWalletClient({
          chain: sepolia,
          transport: custom(ethereum)
        });
        
        addLog("Sending donation transaction to metamask...", "info");
        const hash = await walletClient.sendTransaction({
          account: userAddress as `0x${string}`,
          to: CONTRACT_ADDRESSES.treasury as `0x${string}`,
          value: parseEther(donationAmount),
          data: '0xed8889b5' // donate() function selector
        });

        addToast("Transaction sent! Awaiting verification...", "info");
        addLog(`Donation TX Hash: ${hash}`, "info");
        setDonationAmount('');
      } catch (e: any) {
        addToast(`Transaction failed: ${e.message}`, "error");
      }
    }
  };

  // Submit Proposal
  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAddress(propRecipient)) {
      addToast("Invalid Ethereum recipient target address", "error");
      return;
    }
    if (!propAmount || parseFloat(propAmount) <= 0) {
      addToast("Invalid spending value", "warning");
      return;
    }

    if (isSimulated) {
      const newProposal: Proposal = {
        id: proposals.length,
        title: propTitle,
        description: propDesc,
        recipient: propRecipient,
        amount: propAmount,
        yesVotes: 0,
        noVotes: 0,
        approved: false,
        executed: false,
        hasVoted: false
      };
      setProposals(prev => [...prev, newProposal]);
      addToast("Proposal created in simulated sandbox!", "success");
      addLog(`Created Proposal #${newProposal.id}: ${propTitle}`, "success");
      
      // Clear forms
      setPropTitle('');
      setPropDesc('');
      setPropRecipient('');
      setPropAmount('');
      setActiveTab('dashboard');
    } else {
      try {
        const ethereum = (window as any).ethereum;
        const walletClient = createWalletClient({
          chain: sepolia,
          transport: custom(ethereum)
        });
        
        addLog("Submitting proposal to the governance contract...", "info");
        const hash = await walletClient.writeContract({
          address: CONTRACT_ADDRESSES.governance as `0x${string}`,
          abi: governanceAbi,
          functionName: 'createProposal',
          args: [propTitle, propDesc, propRecipient as `0x${string}`, parseEther(propAmount)],
          account: userAddress as `0x${string}`
        });

        addToast("Proposal creation tx submitted!", "info");
        addLog(`Create proposal hash: ${hash}`, "info");

        setPropTitle('');
        setPropDesc('');
        setPropRecipient('');
        setPropAmount('');
        setActiveTab('dashboard');
      } catch (e: any) {
        addToast(e.message, "error");
      }
    }
  };

  // Vote on Proposal
  const handleVote = async (proposalId: number, support: boolean) => {
    if (isSimulated) {
      setProposals(prev => prev.map(p => {
        if (p.id === proposalId) {
          return {
            ...p,
            yesVotes: support ? p.yesVotes + 1 : p.yesVotes,
            noVotes: !support ? p.noVotes + 1 : p.noVotes,
            hasVoted: true
          };
        }
        return p;
      }));

      addToast("Vote submitted successfully!", "success");
      addLog(`Voted ${support ? 'YES' : 'NO'} on Proposal #${proposalId}`, "success");
    } else {
      try {
        const ethereum = (window as any).ethereum;
        const walletClient = createWalletClient({
          chain: sepolia,
          transport: custom(ethereum)
        });

        addLog(`Casting vote for Proposal #${proposalId}...`, "info");
        const hash = await walletClient.writeContract({
          address: CONTRACT_ADDRESSES.governance as `0x${string}`,
          abi: governanceAbi,
          functionName: 'vote',
          args: [BigInt(proposalId), support],
          account: userAddress as `0x${string}`
        });

        addToast("Vote transaction submitted!", "info");
        addLog(`Vote TX Hash: ${hash}`, "info");
      } catch (e: any) {
        addToast(e.message, "error");
      }
    }
  };

  // Finalize / Approve Proposal (NGO Admin pushes to Multisig)
  const handleApproveProposal = async (proposalId: number) => {
    if (isSimulated) {
      setProposals(prev => prev.map(p => {
        if (p.id === proposalId) {
          return { ...p, approved: true };
        }
        return p;
      }));

      const prop = proposals.find(p => p.id === proposalId);
      if (prop) {
        const newMultisigTx: MultisigTx = {
          id: multisigQueue.length,
          recipient: prop.recipient,
          amount: prop.amount,
          executed: false,
          approvals: 0,
          hasSigned: false
        };
        setMultisigQueue(prev => [...prev, newMultisigTx]);
        addToast("Proposal approved and forwarded to MultiSig", "success");
        addLog(`Proposal #${proposalId} finalized. Queued inside Multisig.`, "success");
      }
    } else {
      try {
        const ethereum = (window as any).ethereum;
        const walletClient = createWalletClient({
          chain: sepolia,
          transport: custom(ethereum)
        });

        addLog(`Pushing Proposal #${proposalId} to MultiSig...`, "info");
        const hash = await walletClient.writeContract({
          address: CONTRACT_ADDRESSES.governance as `0x${string}`,
          abi: governanceAbi,
          functionName: 'approveProposal',
          args: [BigInt(proposalId)],
          account: userAddress as `0x${string}`
        });

        addToast("Approval transaction submitted to blockchain!", "info");
        addLog(`Approval TX Hash: ${hash}`, "info");
      } catch (e: any) {
        addToast(e.message, "error");
      }
    }
  };

  // Sign Multisig Queue Item
  const handleSignMultisig = async (txId: number) => {
    if (isSimulated) {
      setMultisigQueue(prev => prev.map(t => {
        if (t.id === txId) {
          return {
            ...t,
            approvals: t.approvals + 1,
            hasSigned: true
          };
        }
        return t;
      }));

      addToast("Signed multisig request", "success");
      addLog(`Trustee approved MultiSig ID #${txId}`, "success");
    } else {
      try {
        const ethereum = (window as any).ethereum;
        const walletClient = createWalletClient({
          chain: sepolia,
          transport: custom(ethereum)
        });

        addLog(`Signing MultiSig transaction ID #${txId}...`, "info");
        const hash = await walletClient.writeContract({
          address: CONTRACT_ADDRESSES.multisig as `0x${string}`,
          abi: multisigAbi,
          functionName: 'approveTransaction',
          args: [BigInt(txId)],
          account: userAddress as `0x${string}`
        });

        addToast("Signature transaction sent!", "info");
        addLog(`Sign TX Hash: ${hash}`, "info");
      } catch (e: any) {
        addToast(e.message, "error");
      }
    }
  };

  // Release funds (execute transaction from Multisig)
  const handleExecuteMultisig = async (txId: number) => {
    if (isSimulated) {
      const tx = multisigQueue.find(t => t.id === txId);
      if (tx) {
        const requiredAmount = parseFloat(tx.amount);
        if (parseFloat(treasuryBalance) < requiredAmount) {
          addToast("Insufficient treasury funds available", "error");
          addLog("Release execution failed due to low treasury value", "error");
          return;
        }

        setTreasuryBalance(prev => (parseFloat(prev) - requiredAmount).toFixed(3));
        setMultisigQueue(prev => prev.map(t => t.id === txId ? { ...t, executed: true } : t));
        
        // Find matching proposal and execute
        setProposals(prev => prev.map(p => {
          if (p.recipient.toLowerCase() === tx.recipient.toLowerCase() && p.amount === tx.amount) {
            return { ...p, executed: true };
          }
          return p;
        }));

        addToast(`Disbursed ${tx.amount} ETH to recipient!`, "success");
        addLog(`Disbursed ${tx.amount} ETH to recipient address: ${tx.recipient}`, "success");
      }
    } else {
      try {
        const ethereum = (window as any).ethereum;
        const walletClient = createWalletClient({
          chain: sepolia,
          transport: custom(ethereum)
        });

        addLog(`Triggering fund release execution for TX #${txId}...`, "info");
        const hash = await walletClient.writeContract({
          address: CONTRACT_ADDRESSES.multisig as `0x${string}`,
          abi: multisigAbi,
          functionName: 'executeTransaction',
          args: [BigInt(txId)],
          account: userAddress as `0x${string}`
        });

        addToast("Release execution submitted!", "info");
        addLog(`Execute TX Hash: ${hash}`, "info");
      } catch (e: any) {
        addToast(e.message, "error");
      }
    }
  };

  return (
    <div className="app-container">
      {/* Dynamic Toast System */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            <Activity size={18} />
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* App Header */}
      <header>
        <div className="logo-container">
          <div className="logo-icon">
            <HeartPulse size={24} />
          </div>
          <div className="logo-text">
            <h1>VOTH DAO</h1>
            <p>Voice of the Heart NGO Governance</p>
          </div>
        </div>

        <div className="header-actions">
          <div 
            className={`mode-badge ${!isSimulated ? 'live' : ''}`}
            onClick={toggleNetworkMode}
            title="Click to toggle between local node connection and simulated sandbox mode"
          >
            <span className="dot" style={{
              width: '8px', 
              height: '8px', 
              borderRadius: '50%', 
              backgroundColor: isSimulated ? 'var(--amber)' : '#4ade80',
              display: 'inline-block'
            }}></span>
            <span>{isSimulated ? "Sandbox Simulation" : "Connected Live Node"}</span>
          </div>
          <button className="btn btn-secondary" onClick={toggleNetworkMode}>
            <Wallet size={16} />
            <span>{isSimulated ? "Connect Wallet" : truncateAddr(userAddress)}</span>
          </button>
        </div>
      </header>

      {/* Core Metrics */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            <span>Treasury Wallet Balance</span>
            <Coins size={16} style={{ color: 'var(--amber)' }} />
          </div>
          <div className="stat-value">{treasuryBalance} ETH</div>
          <div className="stat-desc">Community governed asset custody</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-label">
            <span>Total Support Contributed</span>
            <Heart size={16} style={{ color: 'var(--cognac)' }} />
          </div>
          <div className="stat-value">{totalDonations} ETH</div>
          <div className="stat-desc">Total donations made since genesis</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Registered Voters</span>
            <Users size={16} style={{ color: 'var(--amber)' }} />
          </div>
          <div className="stat-value">{donorCount}</div>
          <div className="stat-desc">Contributors with active proposal voting weight</div>
        </div>
      </div>

      {/* Layout wrapper */}
      <div className="main-layout">
        {/* Sidebar Controls */}
        <div className="sidebar">
          <div className="panel">
            <div className="panel-title">
              <User size={18} />
              <span>Identity Profile</span>
            </div>

            <div className="role-pills">
              <div className="role-pill active">
                Public Access
              </div>
              <div className={`role-pill ${isDonor ? 'active' : ''}`}>
                <Award size={13} /> Donor
              </div>
              <div className={`role-pill ${isNgoAdmin ? 'active admin' : ''}`}>
                <User size={13} /> Admin
              </div>
              <div className={`role-pill ${isTrustee ? 'active' : ''}`}>
                <Key size={13} /> Trustee
              </div>
            </div>

            <div className="address-display">
              <span>{truncateAddr(userAddress)}</span>
              <button onClick={copyToClipboard} title="Copy Wallet Address">
                {copied ? <Check size={14} style={{ color: '#4ade80' }} /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          <div className="nav-menu">
            <div 
              className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <Activity size={18} />
              <span>DAO Dashboard</span>
            </div>
            
            <div 
              className={`nav-item ${activeTab === 'propose' ? 'active' : ''}`}
              onClick={() => setActiveTab('propose')}
            >
              <PlusCircle size={18} />
              <span>Create Proposal</span>
            </div>

            <div 
              className={`nav-item ${activeTab === 'multisig' ? 'active' : ''}`}
              onClick={() => setActiveTab('multisig')}
            >
              <Key size={18} />
              <span>MultiSig Vault</span>
            </div>

            <div 
              className={`nav-item ${activeTab === 'logs' ? 'active' : ''}`}
              onClick={() => setActiveTab('logs')}
            >
              <Terminal size={18} />
              <span>Activity Console</span>
            </div>
          </div>
        </div>

        {/* View Workspace Panels */}
        <div className="workspace">
          
          {/* VIEW: Dashboard */}
          {activeTab === 'dashboard' && (
            <>
              {/* Donation Widget */}
              <div className="content-card">
                <div className="card-header">
                  <div>
                    <h2 class="card-title">Support VOTH Charitable Projects</h2>
                    <p className="card-subtitle">Contribution of any ETH balance gives you instant governance voting privileges.</p>
                  </div>
                  <Coins size={36} style={{ color: 'var(--cognac)' }} />
                </div>

                <form onSubmit={handleDonate} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
                  <div className="form-group" style={{ margin: 0, flex: 1 }}>
                    <label htmlFor="donationVal">Donation Amount (ETH)</label>
                    <input 
                      type="number" 
                      id="donationVal"
                      step="0.001"
                      min="0.001"
                      className="form-control" 
                      placeholder="e.g. 0.25"
                      value={donationAmount}
                      onChange={(e) => setDonationAmount(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-amber" style={{ height: '42px' }}>
                    <Send size={16} />
                    <span>Contribute Funds</span>
                  </button>
                </form>
              </div>

              {/* Proposals Board */}
              <div className="content-card">
                <div className="card-header">
                  <div>
                    <h2 class="card-title">Active Governance Board</h2>
                    <p className="card-subtitle">Charitable distribution requests. Registered donors cast voting points below.</p>
                  </div>
                </div>

                <div className="proposal-list">
                  {proposals.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>
                      <FolderOpen size={32} style={{ marginBottom: '0.5rem' }} />
                      <p>No governance proposals active.</p>
                    </div>
                  ) : (
                    proposals.map(p => {
                      const totalVotes = p.yesVotes + p.noVotes;
                      const yesPct = totalVotes > 0 ? (p.yesVotes / totalVotes) * 100 : 0;
                      const noPct = totalVotes > 0 ? (p.noVotes / totalVotes) * 100 : 0;

                      return (
                        <div key={p.id} className="proposal-item">
                          <span className={`proposal-badge ${
                            p.executed ? 'badge-executed' : p.approved ? 'badge-approved' : 'badge-open'
                          }`}>
                            {p.executed ? 'Executed' : p.approved ? 'Approved' : 'Voting Open'}
                          </span>
                          
                          <div className="proposal-id">PROPOSAL #{p.id}</div>
                          <h3 className="proposal-title">{p.title}</h3>
                          <p className="proposal-desc">{p.description}</p>

                          <div className="proposal-meta">
                            <div className="meta-field">
                              <span>Recipient Destination</span>
                              <p>{p.recipient}</p>
                            </div>
                            <div className="meta-field">
                              <span>Funding Allocation</span>
                              <p style={{ color: 'var(--amber)', fontWeight: 'bold' }}>{p.amount} ETH</p>
                            </div>
                          </div>

                          <div className="vote-section">
                            <div className="vote-stats">
                              <div className="vote-stat-bar">
                                <div className="bar-label">
                                  <span>Yes ({p.yesVotes})</span>
                                  <span>{yesPct.toFixed(0)}%</span>
                                </div>
                                <div className="progress-track">
                                  <div className="progress-fill yes" style={{ width: `${yesPct}%` }} />
                                </div>
                              </div>

                              <div className="vote-stat-bar">
                                <div className="bar-label">
                                  <span>No ({p.noVotes})</span>
                                  <span>{noPct.toFixed(0)}%</span>
                                </div>
                                <div className="progress-track">
                                  <div className="progress-fill no" style={{ width: `${noPct}%` }} />
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                              {!p.approved && !p.executed && (
                                <>
                                  {isDonor ? (
                                    p.hasVoted ? (
                                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                        <Check size={14} style={{ display: 'inline', marginRight: '3px', color: '#4ade80' }} />
                                        Vote registered
                                      </span>
                                    ) : (
                                      <div className="vote-actions">
                                        <button className="btn btn-secondary" onClick={() => handleVote(p.id, true)}>
                                          <ThumbsUp size={14} style={{ color: '#4ade80' }} />
                                        </button>
                                        <button className="btn btn-secondary" onClick={() => handleVote(p.id, false)}>
                                          <ThumbsDown size={14} style={{ color: '#f87171' }} />
                                        </button>
                                      </div>
                                    )
                                  ) : (
                                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                      Voter privilege required
                                    </span>
                                  )}
                                  
                                  {isNgoAdmin && totalVotes > 0 && p.yesVotes > p.noVotes && (
                                    <button className="btn btn-amber" style={{ padding: '0.5rem 1rem' }} onClick={() => handleApproveProposal(p.id)}>
                                      <Unlock size={14} />
                                      <span>Finalize Setup</span>
                                    </button>
                                  )}
                                </>
                              )}

                              {p.approved && !p.executed && (
                                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                  <Hourglass size={13} style={{ display: 'inline', marginRight: '3px' }} />
                                  Awaiting MultiSig Signing
                                </span>
                              )}

                              {p.executed && (
                                <span style={{ fontSize: '0.82rem', color: '#4ade80', fontWeight: 'bold' }}>
                                  <Check size={14} style={{ display: 'inline', marginRight: '3px' }} />
                                  Disbursed
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}

          {/* VIEW: Propose */}
          {activeTab === 'propose' && (
            <div className="content-card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Initiate Governance Proposal</h2>
                  <p className="card-subtitle">NGO Administrators can draft allocations below to request community votes.</p>
                </div>
              </div>

              {!isNgoAdmin && (
                <div style={{
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.2)',
                  color: 'var(--amber-light)',
                  padding: '1rem',
                  borderRadius: '8px',
                  marginBottom: '1.5rem',
                  fontSize: '0.88rem',
                  display: 'flex',
                  gap: '0.5rem',
                  alignItems: 'center'
                }}>
                  <AlertTriangle size={18} />
                  <span><strong>Privileged View:</strong> Only the NGO Administrator is allowed to submit proposals to the contract.</span>
                </div>
              )}

              <form onSubmit={handleCreateProposal}>
                <div className="form-group">
                  <label htmlFor="pTitle">Proposal Title</label>
                  <input 
                    type="text" 
                    id="pTitle" 
                    className="form-control"
                    placeholder="e.g. Village Water Well Repair"
                    value={propTitle}
                    onChange={(e) => setPropTitle(e.target.value)}
                    required
                    disabled={!isNgoAdmin}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="pDesc">Proposal Description</label>
                  <textarea 
                    id="pDesc" 
                    className="form-control"
                    rows={4}
                    placeholder="Provide details, goals, and budget descriptions..."
                    value={propDesc}
                    onChange={(e) => setPropDesc(e.target.value)}
                    required
                    disabled={!isNgoAdmin}
                  />
                </div>

                <div className="form-row">
                  <div class="form-group">
                    <label htmlFor="pRecipient">Target Recipient Address</label>
                    <input 
                      type="text" 
                      id="pRecipient" 
                      className="form-control"
                      placeholder="0x..."
                      value={propRecipient}
                      onChange={(e) => setPropRecipient(e.target.value)}
                      required
                      disabled={!isNgoAdmin}
                    />
                  </div>
                  <div class="form-group">
                    <label htmlFor="pAmount">Transfer Request (ETH)</label>
                    <input 
                      type="number" 
                      step="0.001"
                      min="0.001"
                      id="pAmount" 
                      className="form-control"
                      placeholder="e.g. 0.75"
                      value={propAmount}
                      onChange={(e) => setPropAmount(e.target.value)}
                      required
                      disabled={!isNgoAdmin}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                  <button type="submit" className="btn" disabled={!isNgoAdmin}>
                    <PlusCircle size={16} />
                    <span>Create Proposal</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* VIEW: Multisig Queue */}
          {activeTab === 'multisig' && (
            <div className="content-card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">MultiSig Trustee Queue</h2>
                  <p className="card-subtitle">Approved Governance allocations waiting for Trustee multi-signature signatures and execution.</p>
                </div>
              </div>

              <div className="proposal-list">
                {multisigQueue.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem 0' }}>
                    <FolderOpen size={32} style={{ marginBottom: '0.5rem' }} />
                    <p>No multi-sig requests pending signature.</p>
                  </div>
                ) : (
                  multisigQueue.map(tx => (
                    <div key={tx.id} className="proposal-item">
                      <span className={`proposal-badge ${tx.executed ? 'badge-executed' : 'badge-open'}`}>
                        {tx.executed ? 'Executed' : 'Signing Required'}
                      </span>
                      
                      <div className="proposal-id">MULTISIG TRANSACTION #{tx.id}</div>
                      <h3 className="proposal-title">Funds Disbursement Release</h3>

                      <div className="proposal-meta">
                        <div className="meta-field">
                          <span>Recipient Address</span>
                          <p>{tx.recipient}</p>
                        </div>
                        <div className="meta-field">
                          <span>Disbursed Amount</span>
                          <p style={{ color: 'var(--amber)', fontWeight: 'bold' }}>{tx.amount} ETH</p>
                        </div>
                        <div className="meta-field">
                          <span>Signatures Collected</span>
                          <p>{tx.approvals} / {isSimulated ? '2' : 'Required Threshold'}</p>
                        </div>
                      </div>

                      <div className="vote-section" style={{ justifyContent: 'flex-end' }}>
                        {!tx.executed ? (
                          isTrustee ? (
                            tx.hasSigned ? (
                              tx.approvals >= 2 ? (
                                <button className="btn btn-amber" onClick={() => handleExecuteMultisig(tx.id)}>
                                  <Unlock size={14} />
                                  <span>Execute Transaction</span>
                                </button>
                              ) : (
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                  Awaiting secondary sign off
                                </span>
                              )
                            ) : (
                              <button className="btn" onClick={() => handleSignMultisig(tx.id)}>
                                <Check size={14} />
                                <span>Sign Transaction</span>
                              </button>
                            )
                          ) : (
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                              Trustee permission required
                            </span>
                          )
                        ) : (
                          <span style={{ color: '#4ade80', fontSize: '0.82rem', fontWeight: 'bold' }}>
                            Released & Completed
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* VIEW: Logs */}
          {activeTab === 'logs' && (
            <div className="content-card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">DAO System Activity Console</h2>
                  <p className="card-subtitle">Real-time trace logs detailing contract requests, blocks, and user events.</p>
                </div>
                <button className="btn btn-secondary" onClick={() => setLogs([])}>
                  <Trash2 size={16} />
                  <span>Clear logs</span>
                </button>
              </div>

              <div className="console-feed">
                {logs.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                    --- Console empty ---
                  </div>
                ) : (
                  logs.map((log, idx) => (
                    <div key={idx} className={`console-line ${log.type}`}>
                      <span className="timestamp">[{log.timestamp}]</span>
                      <span>{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default App;
