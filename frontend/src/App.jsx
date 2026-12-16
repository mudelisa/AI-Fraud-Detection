import { useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from "recharts";

import {
  ShieldAlert,
  Search,
  Settings,
  Activity,
  ListOrdered,
  LayoutDashboard,
  Bell,
  Cpu,
  Clock3,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
  Zap,
  X,
  LogOut,
  Lock,
  Info,
  ScrollText
} from "lucide-react";

import { motion, AnimatePresence } from "framer-motion";

function App() {
  // --- KİMLİK DOĞRULAMA (AUTH) STATE'LERİ ---
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [username, setUsername] = useState(localStorage.getItem("username") || "");
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authError, setAuthError] = useState("");

  // --- MEVCUT STATE'LER ---
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [activePieIndex, setActivePieIndex] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRiskFilter, setSelectedRiskFilter] = useState("ALL");
  const [selectedModel, setSelectedModel] = useState("rf_smote");
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());
  const [alerts, setAlerts] = useState([
    "AI monitoring initialized",
    "Threat detection active",
    "System secured"
  ]);

  const [selectedTx, setSelectedTx] = useState(null); 
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  const fraudAudioRef = useRef(null);
  const safeAudioRef = useRef(null);
  

  // --- GİRİŞ YAPMA FONKSİYONU ---
  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await fetch("http://127.0.0.1:5000/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUsername, password: loginPassword })
      });
      const data = await res.json();
      
      if (res.ok) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("username", data.username);
        setToken(data.token);
        setUsername(data.username);
      } else {
        setAuthError(data.error || "Login failed");
      }
    } catch (err) {
      setAuthError("Cannot connect to Auth Server");
    }
  };

  // --- OTURUMU KAPATMA FONKSİYONU ---
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    setToken("");
    setUsername("");
    setTransactions([]);
    setStats({});
  };
  const handleManualReview = async (transactionId, decision) => {
    const actionText = decision === "APPROVE" ? "approve" : "block";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText} this transaction?`
    );

    if (!confirmed) return;

    const note =
      decision === "APPROVE"
        ? "Manual approval given via Threat Monitoring."
        : "Manual blocking decision given via Threat Monitoring.";

    try {
      const res = await fetch(
        `http://127.0.0.1:5000/transactions/${transactionId}/review`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            decision,
            note
          })
        }
      );

      const text = await res.text();
      console.log("Manual review raw response:", res.status, text);

      let data;

      try {
        data = JSON.parse(text);
      } catch {
        alert(`Review endpoint returned non-JSON. HTTP Status: ${res.status}`);
        return;
      }

      if (!res.ok) {
        console.error("Manual review failed:", data);
        alert(data.message || "Manual review failed");
        return;
      }

      const updatedTx = data.transaction;

      setTransactions((prev) =>
        prev.map((tx) =>
          tx.transaction_id === updatedTx.transaction_id ? updatedTx : tx
        )
      );

      setSelectedTx((prev) =>
        prev?.transaction_id === updatedTx.transaction_id ? updatedTx : prev
      );

      await fetch("http://127.0.0.1:5000/transactions", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setTransactions(data);
        });

      await fetch("http://127.0.0.1:5000/stats", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((res) => res.json())
        .then((data) => setStats(data));

      await fetch("http://127.0.0.1:5000/audit-logs?limit=100", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setAuditLogs(data);
        });

      setAlerts((prev) => [
        `${updatedTx.timestamp || "Now"} • Manual Review: ${updatedTx.status} • ${note}`,
        ...prev.slice(0, 4)
      ]);

      alert(`Transaction ${updatedTx.status}`);
    } catch (err) {
      console.error("Manual review connection error:", err);
      alert("Cannot connect to review endpoint. Backend is not responding or review endpoint is missing.");
    }
  };

  // --- VERİ ÇEKME VE SOKET BAĞLANTISI ---
  useEffect(() => {
    if (!token) return;

    const clock = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);

  
    fraudAudioRef.current = new Audio("/sounds/fraud-alert.mp3");
    safeAudioRef.current = new Audio("/sounds/safe-notification.mp3");

    fraudAudioRef.current.volume = 1;
    safeAudioRef.current.volume = 0.5;

    const fetchInitialData = () => {
      fetch("http://127.0.0.1:5000/transactions", { 
        headers: { "Authorization": `Bearer ${token}` } 
      })
        .then((res) => {
          if (res.status === 401) handleLogout();
          return res.json();
        })
        .then((data) => { 
          if (Array.isArray(data)) setTransactions(data); 
        })
        .catch((err) => console.error("Transactions fetch error:", err));

      fetch("http://127.0.0.1:5000/stats", { 
        headers: { "Authorization": `Bearer ${token}` } 
      })
        .then((res) => {
          if (res.status === 401) handleLogout();
          return res.json();
        })
        .then((data) => setStats(data))
        .catch((err) => console.error("Stats fetch error:", err));

        fetch("http://127.0.0.1:5000/audit-logs?limit=100", {
          headers: { "Authorization": `Bearer ${token}` }
        })
          .then((res) => {
            if (res.status === 401) handleLogout();
            return res.json();
          })
          .then((data) => {
            if (Array.isArray(data)) setAuditLogs(data);
          })
          .catch((err) => console.error("Audit logs fetch error:", err));
    };
    
    fetchInitialData();

    const auditInterval = setInterval(() => {
      fetch("http://127.0.0.1:5000/audit-logs?limit=100", {
        headers: { "Authorization": `Bearer ${token}` }
      })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setAuditLogs(data);
        })
        .catch((err) => console.error("Audit logs auto-refresh error:", err));
    }, 5000);

    const socket = io("http://127.0.0.1:5000", {
      transports: ["polling", "websocket"],
      reconnection: true,
      reconnectionAttempts: 5,
      timeout: 10000
    });

    socket.on("connect", () => {
      console.log("⚡ Tehdit Merkezi Canlı Soket Hattına Bağlandı!");
      setIsSocketConnected(true);
    });

    socket.on("disconnect", () => {
      console.log("🔌 Socket bağlantısı koptu!");
      setIsSocketConnected(false);
    });

    socket.on("new_transaction_broadcast", (newTx) => {
      setTransactions((prev) => [newTx, ...prev]);

      // SES BİLDİRİMLERİ
      if (newTx.is_fraud || newTx.threat_level === "HIGH") {
        fraudAudioRef.current?.play();

        setAlerts((prev) => [
          `${newTx.timestamp || "Now"} • Yeni tehdit algılandı • Risk: %${Number(newTx.risk_score || 0).toFixed(1)} • ${newTx.threat_level}`,
          ...prev.slice(0, 4)
        ]);
      } else {
        safeAudioRef.current?.play();
      }

      fetch("http://127.0.0.1:5000/stats", {
        headers: { "Authorization": `Bearer ${token}` }
      })
        .then((res) => res.json())
        .then((data) => setStats(data))
        .catch((err) => console.error("Stats update error:", err));
    });
    
    socket.on("transaction_updated_broadcast", (updatedTx) => {
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.transaction_id === updatedTx.transaction_id ? updatedTx : tx
        )
      );

      setSelectedTx((prev) =>
        prev?.transaction_id === updatedTx.transaction_id ? updatedTx : prev
      );

      setAlerts((prev) => [
        `[${updatedTx.timestamp || "UPDATED"}] Manual Review: ${updatedTx.status}`,
        ...prev.slice(0, 4)
      ]);
    });

    return () => {
      clearInterval(clock);
      clearInterval(auditInterval);
      socket.disconnect();
    };
  }, [token]);

  // --- FİLTRELEME VE GRAFİK DATALARI ---
  const generalFilteredTx = transactions
    .filter((tx) => tx.transaction_id?.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

  const filteredTransactions = generalFilteredTx.filter((tx) =>
    selectedRiskFilter === "ALL" ? true : tx.threat_level === selectedRiskFilter
  );

    // THREAT MONITORING: SADECE KİRLİ/RİSKLİ VERİLER
  const threatQuarantineTx = transactions
    .filter((tx) => tx.transaction_id?.toLowerCase().includes(searchTerm.toLowerCase()))
    .filter((tx) => tx.threat_level === "HIGH" || tx.threat_level === "MEDIUM")
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

  const pieData = [
    { name: "Fraud", value: stats.fraud_transactions || 0 },
    { name: "Safe", value: stats.safe_transactions || 0 }
  ];

  const riskData = [
    { level: "LOW", count: stats.low_risk_transactions || 0 },
    { level: "MEDIUM", count: stats.medium_risk_transactions || 0 },
    { level: "HIGH", count: stats.high_risk_transactions || 0 }
    
  ];
  const decisionData = [
    {
      status: "APPROVED",
      count: stats.approved_transactions || 0
    },
    {
      status: "REVIEW",
      count: stats.review_transactions || 0
    },
    {
      status: "BLOCKED",
      count: stats.blocked_transactions || 0
    }
  ];

  const handleMouseEnterPie = (event, index) => setActivePieIndex(index);
  const handleMouseLeavePie = () => setActivePieIndex(null);

  const CustomPieTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900/90 backdrop-blur-md border border-white/10 p-3 rounded-xl shadow-2xl text-xs font-semibold">
          <p className="text-slate-300 uppercase tracking-wider">{payload[0].name}</p>
          <p className="text-white mt-1 text-sm font-bold">Count: {payload[0].value}</p>
        </div>
      );
    }
    return null;
  };
  const getDecisionBadge = (status) => {
    const decision = status || "APPROVED";

    if (decision === "BLOCKED") {
      return {
        text: "BLOCKED",
        className:
          "bg-red-500/20 text-red-400 border border-red-500/40 shadow-[0_0_15px_rgba(244,63,94,0.2)]",
        icon: <AlertTriangle size={14} />
      };
    }

    if (decision === "REVIEW") {
      return {
        text: "REVIEW",
        className:
          "bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 shadow-[0_0_15px_rgba(234,179,8,0.15)]",
        icon: <AlertCircle size={14} />
      };
    }

    return {
      text: "APPROVED",
      className:
        "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.12)]",
      icon: <ShieldCheck size={14} />
    };
  };

  const getAuditBadgeClass = (action) => {
    if (action?.includes("BLOCKED")) {
      return "bg-red-500/20 text-red-400 border border-red-500/30";
    }

    if (action?.includes("REVIEW")) {
      return "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30";
    }

    if (action?.includes("APPROVED")) {
      return "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30";
    }

    if (action?.includes("LOGIN_FAILED")) {
      return "bg-rose-500/20 text-rose-400 border border-rose-500/30";
    }

    if (action?.includes("LOGIN_SUCCESS")) {
      return "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30";
    }

    return "bg-slate-500/20 text-slate-300 border border-slate-500/30";
  };
  const isReviewPending = (tx) =>
    tx?.status === "REVIEW" ||
    tx?.status_decision === "REVIEW" ||
    tx?.review_status === "PENDING";

  // --- ORTAK TABLO RENDER FONKSİYONU ---
  const renderTransactionsTable = (txList, limit = 50, options = {}) => {
    const showActions = options.showActions || false;
    const compact = options.compact || false;

    const wrapperClass = compact
      ? "w-full overflow-visible"
      : "overflow-x-auto w-full";

    const tableClass = compact
      ? "w-full text-left table-fixed"
      : "w-full text-left min-w-[700px]";

    const headerTextClass = compact ? "text-[10px]" : "";
    const bodyTextClass = compact ? "text-xs" : "text-sm";

    return (
      <div className={wrapperClass}>
        <table className={tableClass}>
          <thead>
            <tr className={`border-b border-slate-700 text-gray-400 font-semibold ${headerTextClass}`}>
              <th className={`${compact ? "pb-3 w-[118px]" : "pb-4"} font-bold`}>Timestamp</th>
              <th className={`${compact ? "pb-3 w-[118px]" : "pb-3"} font-semibold`}>Transaction ID</th>
              <th className={`${compact ? "pb-3 w-[70px]" : "pb-3"} font-semibold`}>Amount</th>
              <th className={`${compact ? "pb-3 w-[70px]" : "pb-3"} font-semibold`}>Risk Score</th>
              <th className={`${compact ? "pb-3 w-[96px]" : "pb-3"} font-semibold`}>Threat Level</th>
              <th className={`${compact ? "pb-3 w-[100px]" : "pb-3"} font-semibold`}>Decision</th>
              {showActions && (
                <th className={`${compact ? "pb-3 w-[132px]" : "pb-3"} font-semibold text-center`}>Actions</th>
              )}
              <th className={`${compact ? "pb-3 w-[52px]" : "pb-3"} font-semibold text-center`}>Inspect</th>
            </tr>
          </thead>
          <tbody className={bodyTextClass}>
            <AnimatePresence initial={false}>
              {txList.length === 0 ? (
                <tr>
                  <td colSpan={showActions ? 8 : 7} className="text-center py-10 text-slate-400 font-medium">
                    No transactions matching the criteria
                  </td>
                </tr>
              ) : (
                txList.slice(0, limit).map((tx) => (
                  <motion.tr
                    key={tx.id || tx.transaction_id}
                    layout
                    initial={{ opacity: 0, y: -15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className={`border-b border-slate-800/60 transition duration-150 ${
                      (tx.status || tx.status_decision) === "BLOCKED"
                        ? "bg-red-500/5 hover:bg-red-500/10 shadow-[inset_0_0_20px_rgba(244,63,94,0.05)] border-l-2 border-l-red-500"
                        : (tx.status || tx.status_decision) === "REVIEW"
                        ? "bg-yellow-500/5 hover:bg-yellow-500/10 border-l-2 border-l-yellow-500"
                        : "hover:bg-slate-800/40 border-l-2 border-l-transparent"
                    }`}
                  >
                    <td className={`${compact ? "py-3 pr-2 text-[11px]" : "py-4"} font-mono font-semibold text-slate-300 tracking-tight whitespace-nowrap`}>
                      {tx.timestamp || "00-00-0000 00:00:00"}
                    </td>
                    <td className={`${compact ? "pr-2 text-[10px]" : "text-xs"} font-mono text-slate-300 tracking-tight`}>
                      <span title={tx.transaction_id} className="block truncate">
                        {compact && tx.transaction_id ? `${tx.transaction_id.slice(0, 13)}...` : tx.transaction_id}
                      </span>
                    </td>
                    <td className={`${compact ? "pr-2 text-[11px]" : ""} font-semibold whitespace-nowrap`}>${tx.amount}</td>
                    <td className={`${compact ? "pr-2 text-[11px]" : ""} font-mono text-slate-300 whitespace-nowrap`}>%{Number(tx.risk_score || 0).toFixed(1)}</td>
                    <td>
                      <span className={`inline-flex items-center gap-1.5 ${compact ? "px-2 py-1 text-[10px]" : "px-3 py-1"} rounded-full font-black tracking-wide ${
                        tx.threat_level === "HIGH"
                          ? "bg-red-500/20 text-red-400 border border-red-500/30"
                          : tx.threat_level === "MEDIUM"
                          ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                          : "bg-green-500/20 text-green-400 border border-green-500/30"
                      }`}>
                        {tx.threat_level === "HIGH" && <AlertTriangle size={compact ? 12 : 14} className="shrink-0" />}
                        {tx.threat_level === "MEDIUM" && <AlertCircle size={compact ? 12 : 14} className="shrink-0" />}
                        {tx.threat_level === "LOW" && <ShieldCheck size={compact ? 12 : 14} className="shrink-0" />}
                        <span>{tx.threat_level}</span>
                      </span>
                    </td>
                    <td>
                      {(() => {
                        const badge = getDecisionBadge(tx.status || tx.status_decision);

                        return (
                          <span
                            className={`inline-flex items-center gap-1.5 ${compact ? "px-2 py-1 text-[10px]" : "px-3 py-1.5 text-xs"} rounded-md font-black tracking-wider transition-all duration-300 ${badge.className}`}
                          >
                            {badge.icon}
                            {badge.text}
                          </span>
                        );
                      })()}
                    </td>
                    {showActions && (
                      <td className="text-center">
                        {isReviewPending(tx) ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleManualReview(tx.transaction_id, "APPROVE")}
                              className="bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-white border border-emerald-500/30 px-2 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition whitespace-nowrap"
                            >
                              Approve
                            </button>

                            <button
                              onClick={() => handleManualReview(tx.transaction_id, "BLOCK")}
                              className="bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/30 px-2 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition whitespace-nowrap"
                            >
                              Block
                            </button>
                          </div>
                        ) : (
                          <span className="text-[9px] text-slate-600 font-bold uppercase whitespace-nowrap">
                            No Action
                          </span>
                        )}
                      </td>
                    )}

                    <td className="text-center">
                      <button 
                        onClick={() => setSelectedTx(tx)}
                        className="bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500 hover:text-white transition p-1.5 rounded-lg border border-cyan-500/20 inline-flex"
                      >
                        <Info size={compact ? 12 : 14} />
                      </button>
                    </td>
                  </motion.tr>
                ))
              )}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    );
  };

  // ========================================================
  // 1. EĞER TOKEN YOKSA (GİRİŞ YAPILMADIYSA) LOGIN EKRANINI GÖSTER
  // ========================================================
  if (!token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-black text-white flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/5 backdrop-blur-2xl border border-cyan-500/30 p-8 rounded-3xl w-full max-w-md shadow-[0_0_50px_rgba(6,182,212,0.15)]"
        >
          <div className="flex flex-col items-center mb-8">
            <div className="bg-cyan-500/10 p-4 rounded-2xl border border-cyan-500/30 mb-3">
              <ShieldAlert className="text-cyan-400" size={40} />
            </div>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 tracking-wide">
              AI SHIELD ACCESS
            </h1>
            <p className="text-xs text-slate-400 mt-1 uppercase tracking-widest font-bold">Authorized Personnel Only</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-2 uppercase tracking-wider">Operator Username</label>
              <input
                type="text"
                required
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="w-full bg-slate-900/60 border border-white/10 px-4 py-3 rounded-xl outline-none text-sm focus:border-cyan-400 transition"
                placeholder="e.g., admin"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-2 uppercase tracking-wider">Secure Password</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full bg-slate-900/60 border border-white/10 px-4 py-3 rounded-xl outline-none text-sm focus:border-cyan-400 transition pr-10"
                  placeholder="••••••••"
                />
                <Lock size={16} className="absolute right-3 top-3.5 text-slate-500" />
              </div>
            </div>

            {authError && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-400 text-xs font-semibold bg-red-500/10 p-3 rounded-xl border border-red-500/20 text-center">
                {authError}
              </motion.div>
            )}

            <button type="submit" className="w-full bg-gradient-to-r from-cyan-500 to-purple-600 font-bold text-sm py-3 rounded-xl shadow-lg shadow-cyan-500/20 hover:opacity-90 active:scale-98 transition">
              Authenticate Session
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  // ========================================================
  // 2. EĞER TOKEN VARSA (GİRİŞ YAPILDIYSA) DASHBOARD'U GÖSTER
  // ========================================================
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-black text-white flex">
      {/* SIDEBAR */}
      <div className="w-64 bg-slate-950/60 backdrop-blur-2xl border-r border-cyan-500/10 p-6 hidden md:flex flex-col justify-between shrink-0 select-none">
        <div>
          {/* LOGO ALANI */}
          <div className="flex items-center gap-3 mb-10 group cursor-pointer">
            <div className="p-2 bg-cyan-500/10 rounded-xl border border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.15)] transition-all duration-300 group-hover:shadow-[0_0_20px_rgba(6,182,212,0.3)]">
              <ShieldAlert className="text-cyan-400" size={28} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-100 tracking-wider group-hover:text-cyan-400 transition-colors">
                AI <span className="text-cyan-400">Shield</span>
              </h1>
              <p className="text-[10px] uppercase font-bold text-slate-500 tracking-widest mt-0.5">
                Threat Matrix v2.0
              </p>
            </div>
          </div>

          {/* NAVİGASYON */}
          <nav className="space-y-1.5">
            {[
              { name: "Dashboard", icon: <LayoutDashboard size={18} /> },
              { name: "Transactions", icon: <ListOrdered size={18} /> },
              { name: "Threat Monitoring", icon: <Activity size={18} /> },
              { name: "Audit Logs", icon: <ScrollText size={18} /> },
              { name: "Settings", icon: <Settings size={18} /> }
            ].map((tab) => {
              const isActive = activeTab === tab.name;
              return (
                <button
                  key={tab.name}
                  onClick={() => setActiveTab(tab.name)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition-all duration-200 text-sm border ${
                    isActive
                      ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/30 border-l-4 border-l-cyan-400 shadow-[inset_0_0_12px_rgba(6,182,212,0.05)]"
                      : "text-slate-400 hover:text-slate-200 hover:bg-white/5 border-transparent"
                  }`}
                >
                  <span className={`transition-transform duration-200 ${isActive ? "scale-110 text-cyan-400" : "text-slate-400 group-hover:text-slate-200"}`}>
                    {tab.icon}
                  </span>
                  <span className="tracking-wide">{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* ALT KISIM */}
        <div className="pt-4 border-t border-slate-800/60">
          <button 
            onClick={handleLogout} 
            className="w-full bg-slate-900/40 hover:bg-rose-950/30 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-500/20 p-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider transition-all duration-300 group"
          >
            <LogOut size={14} className="transition-transform group-hover:translate-x-0.5" />
            <span>Terminate Session</span>
          </button>
        </div>
      </div>

      {/* MAIN CONTAINER */}
      <div className="flex-1 flex flex-col p-8 overflow-x-hidden min-w-0">
        {/* ÜST BAR */}
        <div className="flex items-center gap-4 ml-auto mb-4">
          <div className="text-xs text-slate-400 font-bold bg-white/5 border border-white/10 px-4 py-3 rounded-2xl hidden sm:block">
            Operator: <span className="text-cyan-400 font-mono tracking-wider">{username}</span>
          </div>
          <div className="bg-white/5 border border-white/10 px-5 py-3 rounded-2xl flex items-center gap-2 w-fit">
            <Clock3 size={18} className="text-cyan-400" />
            <span className="text-sm font-semibold tracking-wider">{currentTime}</span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-4 py-3 rounded-2xl">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isSocketConnected ? "bg-green-400 animate-pulse" : "bg-red-500"
              }`}
            ></span>
            <span className="text-xs font-bold tracking-wider uppercase">
              {isSocketConnected ? "SOCKET: LIVE" : "SOCKET: DISCONNECTED"}
            </span>
          </div>
        </div>

        {/* MAIN HEADER */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
          <div>
            <h1 className="text-4xl md:text-5xl font-black bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent pb-1">
              AI Fraud Detection
            </h1>
            <div className="flex items-center gap-3 mt-2">
              <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
              <p className="text-green-400 font-semibold text-sm">SECURE JWT SESSION ACTIVE</p>
            </div>
          </div>

          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className="bg-white/5 border border-white/10 px-4 py-3 rounded-2xl flex items-center gap-3 flex-1 sm:flex-initial focus-within:border-cyan-500/50 transition">
              <Search size={18} className="text-slate-400" />
              <input
                type="text"
                placeholder="Search transactions by UUID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent outline-none text-sm w-full sm:w-60"
              />
            </div>
            <div className="bg-white/5 p-4 rounded-2xl border border-white/10 hover:border-cyan-400 transition cursor-pointer shrink-0 relative">
              <Bell size={20} />
              <span className="absolute top-3 right-3 w-2 h-2 bg-purple-500 rounded-full"></span>
            </div>
          </div>
        </div>

        {/* SEKME KONTROLLÜ İÇERİK ALANI */}
        <div className="space-y-8 flex-1">
          
          {/* --- DASHBOARD VIEW --- */}
          {activeTab === "Dashboard" && (
            <>
              {/* STATS KARTLARI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <motion.div
                  initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} whileHover={{ scale: 1.03 }}
                  transition={{ default: { duration: 0.5, delay: 0.1, ease: "easeOut" }, scale: { type: "spring", stiffness: 400, damping: 15 } }}
                  className="bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-3xl shadow-2xl cursor-pointer"
                >
                  <h2 className="text-gray-400 text-sm font-medium">Total Transactions</h2>
                  <p className="text-3xl font-black mt-2 text-white">{stats.total_transactions || 0}</p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} whileHover={{ scale: 1.03 }}
                  transition={{ default: { duration: 0.5, delay: 0.25, ease: "easeOut" }, scale: { type: "spring", stiffness: 400, damping: 15 } }}
                  className="bg-red-950/20 border border-red-500/40 p-6 rounded-3xl shadow-lg cursor-pointer"
                >
                  <h2 className="text-red-400 text-sm font-medium">Fraud Transactions</h2>
                  <p className="text-3xl font-black mt-2 text-red-400">{stats.fraud_transactions || 0}</p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} whileHover={{ scale: 1.03 }}
                  transition={{ default: { duration: 0.5, delay: 0.4, ease: "easeOut" }, scale: { type: "spring", stiffness: 400, damping: 15 } }}
                  className="bg-green-950/20 border border-green-500/40 p-6 rounded-3xl shadow-lg cursor-pointer"
                >
                  <h2 className="text-green-400 text-sm font-medium">Safe Transactions</h2>
                  <p className="text-3xl font-black mt-2 text-green-400">{stats.safe_transactions || 0}</p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} whileHover={{ scale: 1.03 }}
                  transition={{ default: { duration: 0.5, delay: 0.55, ease: "easeOut" }, scale: { type: "spring", stiffness: 400, damping: 15 } }}
                  className="bg-yellow-950/20 border border-yellow-500/40 p-6 rounded-3xl shadow-lg cursor-pointer"
                >
                  <h2 className="text-yellow-400 text-sm font-medium">Fraud Rate</h2>
                  <p className="text-3xl font-black mt-2 text-yellow-400">%{stats.fraud_rate || 0}</p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ scale: 1.03 }}
                  className="bg-emerald-950/20 border border-emerald-500/40 p-6 rounded-3xl shadow-lg cursor-pointer"
                >
                  <h2 className="text-emerald-400 text-sm font-medium">Approved</h2>
                  <p className="text-3xl font-black mt-2 text-emerald-400">
                    {stats.approved_transactions || 0}
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ scale: 1.03 }}
                  className="bg-yellow-950/20 border border-yellow-500/40 p-6 rounded-3xl shadow-lg cursor-pointer"
                >
                  <h2 className="text-yellow-400 text-sm font-medium">Review Queue</h2>
                  <p className="text-3xl font-black mt-2 text-yellow-400">
                    {stats.review_transactions || 0}
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ scale: 1.03 }}
                  className="bg-red-950/20 border border-red-500/40 p-6 rounded-3xl shadow-lg cursor-pointer"
                >
                  <h2 className="text-red-400 text-sm font-medium">Blocked</h2>
                  <p className="text-3xl font-black mt-2 text-red-400">
                    {stats.blocked_transactions || 0}
                  </p>
                </motion.div>
              </div>

              {/* RECENT LIVE ACTIVITY */}
              <div className="bg-slate-900/20 border border-slate-900 rounded-2xl p-6 shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-black tracking-tight uppercase text-slate-200 flex items-center gap-2">
                    <Zap size={18} className="text-amber-400 animate-pulse" /> Real-Time Pipeline Stream
                  </h2>
                  <button onClick={() => setActiveTab("Transactions")} className="text-cyan-400 hover:text-cyan-300 text-xs font-bold uppercase tracking-wider">
                    View Full Buffer
                  </button>
                </div>
                {renderTransactionsTable(generalFilteredTx, 6)}
              </div>

              {/* GRAPH LAYOUT */}
              {/* ALARM & ANALYTICS */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">

                {/* DECISION DISTRIBUTION */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5 }}
                  className="bg-slate-900/30 border border-slate-900 p-6 rounded-2xl shadow-2xl"
                >
                  <h2 className="text-md font-bold uppercase tracking-wider text-slate-300 mb-6">
                    Decision Distribution
                  </h2>

                  <div className="h-80 min-h-[320px] w-full">
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={decisionData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                        <XAxis
                          dataKey="status"
                          stroke="#64748b"
                          fontSize={10}
                          fontWeight={600}
                        />

                        <YAxis stroke="#64748b" fontSize={11} />

                        <Tooltip cursor={{ fill: "rgba(255,255,255,0.02)" }} />

                        <Bar
                          dataKey="count"
                          fill="#06b6d4"
                          radius={[6, 6, 0, 0]}
                          barSize={32}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                {/* PIE CHART */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.1 }}
                  className="bg-slate-900/30 border border-slate-900 p-6 rounded-2xl shadow-2xl"
                >
                  <h2 className="text-md font-bold uppercase tracking-wider text-slate-300 mb-6">
                    Fraud Distribution
                  </h2>

                  <div className="h-80 min-h-[320px] relative w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height={320}>
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          outerRadius={90}
                          label={{
                            fill: "#94a3b8",
                            fontSize: 10,
                            fontWeight: 700
                          }}
                          onMouseEnter={handleMouseEnterPie}
                          onMouseLeave={handleMouseLeavePie}
                          isAnimationActive={true}
                        >
                          {pieData.map((entry, index) => {
                            const isActive = index === activePieIndex;

                            const baseFill =
                              index % 2 === 0
                                ? "#ef4444"
                                : "#10b981";

                            const hoverStroke =
                              index % 2 === 0
                                ? "#f87171"
                                : "#34d399";

                            return (
                              <Cell
                                key={`cell-${index}`}
                                fill={baseFill}
                                stroke={
                                  isActive
                                    ? hoverStroke
                                    : "rgba(255,255,255,0.05)"
                                }
                                strokeWidth={isActive ? 4 : 1}
                              />
                            );
                          })}
                        </Pie>

                        <Tooltip content={<CustomPieTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                {/* THREAT LEVEL VOLUMES */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                  className="bg-slate-900/30 border border-slate-900 p-6 rounded-2xl shadow-2xl"
                >
                  <h2 className="text-md font-bold uppercase tracking-wider text-slate-300 mb-6">
                    Threat Level Volumes
                  </h2>

                  <div className="h-80 min-h-[320px] w-full">
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={riskData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                        <XAxis
                          dataKey="level"
                          stroke="#64748b"
                          fontSize={11}
                          fontWeight={600}
                        />

                        <YAxis stroke="#64748b" fontSize={11} />

                        <Tooltip cursor={{ fill: "rgba(255,255,255,0.02)" }} />

                        <Bar
                          dataKey="count"
                          fill="#8b5cf6"
                          radius={[6, 6, 0, 0]}
                          barSize={32}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                {/* SECURITY BROADCASTS */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.3 }}
                  className="bg-slate-900/30 border border-slate-900 rounded-2xl p-6 shadow-2xl"
                >
                  <div className="flex items-center gap-3 mb-6">
                    <AlertTriangle
                      className="text-rose-400 animate-pulse"
                      size={18}
                    />
                    <h2 className="text-md font-bold uppercase tracking-wider text-slate-300">
                      Security Broadcasts
                    </h2>
                  </div>

                  <div className="space-y-3 font-mono text-[11px]">
                    {alerts && alerts.map((alert, index) => (
                      <div
                        key={index}
                        className="bg-rose-950/10 border border-rose-500/10 p-3 rounded-xl flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-300 line-clamp-2">
                          {alert}
                        </span>

                        <span className="text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20 animate-pulse shrink-0">
                          THREAT
                        </span>
                      </div>
                    ))}

                    {(!alerts || alerts.length === 0) && (
                      <p className="text-slate-500 italic">
                        No active threat broadcasts in buffer.
                      </p>
                    )}
                  </div>
                </motion.div>

              </div>
            </>
          )}


          {/* --- TRANSACTIONS VIEW --- */}
          {activeTab === "Transactions" && (
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-2xl">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <h2 className="text-2xl font-bold tracking-tight">Recent Transactions</h2>
                <div className="flex bg-slate-900 p-1 rounded-xl border border-white/5 text-xs font-bold">
                  {["ALL", "LOW", "MEDIUM", "HIGH"].map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setSelectedRiskFilter(filter)}
                      className={`px-3 py-2 rounded-lg transition duration-200 ${
                        selectedRiskFilter === filter
                          ? "bg-gradient-to-r from-cyan-500 to-purple-600 text-white shadow-md"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
              {renderTransactionsTable(filteredTransactions, 55)}
            </div>
          )}

          {/* --- THREAT MONITORING VIEW --- */}
          {activeTab === "Threat Monitoring" && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_230px] gap-4 flex-1"
            >
              <div className="min-w-0 bg-gradient-to-b from-rose-950/10 to-slate-950/40 border border-rose-500/10 rounded-2xl p-4 shadow-2xl">
                <h2 className="text-lg font-black text-rose-400 flex items-center gap-2 mb-2 uppercase tracking-wide">
                  <Activity className="animate-pulse text-rose-500" />
                  Anomalous Quarantine Area
                </h2>

                <p className="text-xs text-slate-500 mb-6">
                  Filtering out normal activity.
                  Displaying exclusively MEDIUM and HIGH risk anomalies requiring human override.
                </p>

                {renderTransactionsTable(threatQuarantineTx, 25, { showActions: true, compact: true })}
              </div>

              <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-4 h-fit space-y-3">
                <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">
                  Protocol Directives
                </h3>


                <div className="text-[10px] space-y-3 font-mono">
                  <div className="p-3 bg-slate-950 rounded-xl border-l-4 border-rose-500">
                    <p className="font-bold text-rose-400">
                      THRESHOLD &gt; 0.85
                    </p>

                    <p className="mt-1 text-slate-500 text-[10px]">
                      Hard blockade deployed.
                      Automated merchant system authorization token completely denied.
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950 rounded-xl border-l-4 border-amber-500">
                    <p className="font-bold text-amber-400">
                      HOLD STATUS (0.50 - 0.85)
                    </p>

                    <p className="mt-1 text-slate-500 text-[10px]">
                      Flagged. Transaction frozen in pipeline awaiting 3D OTP validation loop or administrative override.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* --- AUDIT LOGS VIEW --- */}
          {activeTab === "Audit Logs" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="bg-slate-900/20 border border-slate-800/80 rounded-3xl p-6 shadow-2xl"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">
                    <ScrollText className="text-cyan-400" size={24} />
                    Audit Logs
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Security event history for logins, fraud decisions and system actions.
                  </p>
                </div>

                <div className="bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider">
                  {auditLogs.length} Events
                </div>
              </div>

              <div className="overflow-x-auto w-full">
                <table className="w-full text-left min-w-[900px]">
                  <thead>
                    <tr className="border-b border-slate-700 text-gray-400 font-semibold">
                      <th className="pb-4 font-bold">Timestamp</th>
                      <th className="pb-4 font-bold">User</th>
                      <th className="pb-4 font-bold">Action</th>
                      <th className="pb-4 font-bold">IP Address</th>
                      <th className="pb-4 font-bold">Details</th>
                    </tr>
                  </thead>

                  <tbody className="text-sm">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="text-center py-10 text-slate-400 font-medium">
                          No audit logs found
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => (
                        <motion.tr
                          key={log.id}
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="border-b border-slate-800/60 hover:bg-slate-800/30 transition"
                        >
                          <td className="py-4 font-mono text-xs text-slate-300">
                            {log.timestamp || "N/A"}
                          </td>

                          <td className="py-4">
                            <span className="font-bold text-slate-200">
                              {log.username || "anonymous"}
                            </span>
                          </td>

                          <td className="py-4">
                            <span className={`inline-flex px-3 py-1 rounded-full text-xs font-black tracking-wider ${getAuditBadgeClass(log.action)}`}>
                              {log.action}
                            </span>
                          </td>

                          <td className="py-4 font-mono text-xs text-slate-400">
                            {log.ip_address || "N/A"}
                          </td>

                          <td className="py-4 font-mono text-xs text-slate-400 max-w-[420px] truncate">
                            {log.details || "-"}
                          </td>
                        </motion.tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
          {/* --- SETTINGS VIEW --- */}
          {activeTab === "Settings" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="bg-slate-900/10 border border-slate-900/60 rounded-2xl p-8 w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              {/* SOL TARAF: AYARLAR FORMU */}
              <div className="space-y-6">
                <h2 className="text-xl font-black uppercase text-slate-200 tracking-wide mb-6">
                  Pipeline Configurations
                </h2>

                <div className="space-y-6 text-xs font-mono">
                  <div>
                    <label className="block text-slate-500 font-bold uppercase tracking-wider mb-2">
                      Core Inference Engine
                    </label>

                    <select 
                      value={selectedModel}
                      onChange={async (e) => { const model = e.target.value; try { const res = await fetch("http://127.0.0.1:5000/api/change-model", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model }) }); if (res.ok) setSelectedModel(model); } catch (err) { console.error("Model change failed:", err); } }}
                      className="w-full bg-slate-950 border border-slate-800 p-3 rounded-xl outline-none text-cyan-400 font-bold cursor-pointer focus:border-cyan-500/50 transition duration-200"
                    >
                      <option value="rf_smote">
                        RandomForest + SMOTETomek (Active Production)
                      </option>
                      <option value="xgb_cost">
                        XGBoost + CostSensitive
                      </option>
                    </select>

                    <p className="text-[10px] text-amber-400/70 mt-1.5 font-sans">
                      {selectedModel === "rf_smote" ? (
                        <span>⚡ Current Weight: Optimizing recall via SMOTETomek undersampling loop.</span>
                      ) : (
                        <span>🛡️ Current Weight: Cost-Sensitive matrix engaged. Penalizing false negatives aggressively.</span>
                      )}
                    </p>
                  </div>

                  <div>
                    <label className="block text-slate-500 font-bold uppercase tracking-wider mb-2">
                      Websocket Stream Gateway
                    </label>

                    <input
                      type="text"
                      readOnly
                      value="http://127.0.0.1:5000"
                      className="w-full bg-slate-950 border border-slate-900 p-3 rounded-xl text-slate-600 cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* SAĞ TARAF: BASİT İNGİLİZCE DOKÜMANTASYON & VERİ ANALİZLERİ */}
              <div className="border-t md:border-t-0 md:border-l border-slate-900/80 pt-6 md:pt-0 md:pl-8 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold uppercase text-slate-400 tracking-wider mb-4 flex items-center gap-2 font-mono">
                    <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
                    Engine Documentation & Benchmarks
                  </h3>
                  
                  <div className="space-y-4 text-xs text-slate-400 font-sans leading-relaxed">
                    {/* 1. MODEL ANALİZİ */}
                    <div className={`p-3 rounded-xl border transition-all duration-300 ${selectedModel === 'rf_smote' ? 'bg-cyan-950/20 border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.05)]' : 'bg-slate-950/40 border-transparent opacity-40'}`}>
                      <div className="flex justify-between items-center mb-1">
                        <h4 className="font-bold text-slate-200 font-mono text-[11px]">1. RandomForest + SMOTETomek</h4>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono border border-emerald-500/20">F1: 0.84</span>
                      </div>
                      <p className="mb-2 text-slate-400">
                        <strong>Balanced Mode:</strong> Cleans overlapping data points using Tomek Links. Best for production.
                      </p>
                      {/* Senin Gerçek Test Sonuçların */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-900 font-mono text-[10px] text-slate-500">
                        <div>PRECISION: <span className="text-slate-300 font-bold">83%</span></div>
                        <div>RECALL: <span className="text-emerald-400 font-bold">86%</span></div>
                        <div>FALSE ALARM: <span className="text-amber-400 font-bold">17</span></div>
                      </div>
                    </div>

                    {/* 2. MODEL ANALİZİ */}
                    <div className={`p-3 rounded-xl border transition-all duration-300 ${selectedModel === 'xgb_cost' ? 'bg-cyan-950/20 border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.05)]' : 'bg-slate-950/40 border-transparent opacity-40'}`}>
                      <div className="flex justify-between items-center mb-1">
                        <h4 className="font-bold text-slate-200 font-mono text-[11px]">2. XGBoost + Cost-Sensitive</h4>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 font-mono border border-amber-500/20">F1: 0.77</span>
                      </div>
                      <p className="mb-2 text-slate-400">
                        <strong>Aggressive Mode:</strong> Penalizes missed frauds heavily. Ideal during coordinated cyber attack waves.
                      </p>
                      {/* Senin Gerçek Test Sonuçların */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-900 font-mono text-[10px] text-slate-500">
                        <div>PRECISION: <span className="text-slate-300 font-bold">69%</span></div>
                        <div>RECALL: <span className="text-emerald-400 font-bold">87%</span></div>
                        <div>FALSE ALARM: <span className="text-red-400 font-bold">38</span></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 p-2.5 bg-slate-950 rounded-xl border border-slate-900 text-[10px] text-slate-500 font-mono">
                  💡 <span className="text-slate-400">Analysis:</span> XGBoost provides +1% better Recall but triggers 2.2x more False Alarms than the SMOTETomek pipeline.
                </div>
              </div>
            </motion.div>
          )}

          {/* FOOTER */}
          <div className="mt-auto text-center text-slate-600 text-[10px] tracking-widest uppercase border-t border-slate-900/80 pt-6">
            <div className="flex justify-center items-center gap-2 mb-1">
              <Cpu size={12} className="text-cyan-600" />
              <span className="font-bold text-slate-400">AI Shield Systems Ltd.</span>
            </div>
            <p className="lowercase text-slate-500 tracking-normal font-mono">Real-time fraud detection infrastructure powered by Machine Learning pipeline.</p>
          </div>
        </div>
      </div>

      {/* INSPECT MODAL (DETAY GÖSTERİMİ) */}
      <AnimatePresence>
        {selectedTx && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedTx(null)}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-slate-900 border border-cyan-500/30 p-6 rounded-2xl max-w-md w-full shadow-2xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button onClick={() => setSelectedTx(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition">
                <X size={18} />
              </button>
              <h3 className="text-lg font-bold text-cyan-400 mb-4 flex items-center gap-2">
                <Info size={18} /> Transaction Analysis
              </h3>
              <div className="space-y-4 text-sm font-mono">
                <div>
                  <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">Transaction UUID</span>
                  <span className="text-white break-all text-xs">{selectedTx.transaction_id}</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">Amount</span>
                    <span className="text-white text-base font-bold">${selectedTx.amount}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">Risk Score</span>
                    <span className="text-white text-base font-bold">%{Number(selectedTx.risk_score || 0).toFixed(1)}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">Threat Level</span>
                    <span className={`font-bold ${selectedTx.threat_level === "HIGH" ? "text-red-400" : selectedTx.threat_level === "MEDIUM" ? "text-yellow-400" : "text-green-400"}`}>
                      {selectedTx.threat_level}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">System Verdict</span>
                    <span className={`font-bold ${selectedTx.is_fraud ? "text-red-400 animate-pulse" : "text-emerald-400"}`}>
                      {selectedTx.is_fraud ? "FRAUD DETECTED" : "SECURE"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">
                      Security Decision
                    </span>

                    {(() => {
                      const badge = getDecisionBadge(selectedTx.status || selectedTx.status_decision);

                      return (
                        <span className={`inline-flex items-center gap-2 mt-1 px-3 py-1.5 rounded-md text-xs font-black tracking-wider ${badge.className}`}>
                          {badge.icon}
                          {badge.text}
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">Timestamp</span>
                  <span className="text-slate-300 text-xs">{selectedTx.timestamp || "N/A"}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">
                    Review Status
                  </span>

                  <span
                    className={`font-bold ${
                      selectedTx.review_status === "PENDING"
                        ? "text-yellow-400"
                        : selectedTx.review_status?.includes("APPROVED")
                        ? "text-green-400"
                        : selectedTx.review_status?.includes("BLOCKED")
                        ? "text-red-400"
                        : "text-slate-400"
                    }`}
                  >
                    {selectedTx.review_status || "NOT REQUIRED"}
                  </span>
                </div>

                {selectedTx.reviewed_by && (
                  <div>
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">
                      Reviewed By
                    </span>

                    <span className="text-cyan-400 font-bold">
                      {selectedTx.reviewed_by}
                    </span>
                  </div>
                )}

                {selectedTx.review_note && (
                  <div>
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider">
                      Review Note
                    </span>

                    <span className="text-slate-300 text-xs">
                      {selectedTx.review_note}
                    </span>
                  </div>
                )}
                {activeTab === "Threat Monitoring" && isReviewPending(selectedTx) && (
                  <div className="pt-4 border-t border-slate-800">
                    <span className="text-slate-500 block text-xs uppercase font-bold tracking-wider mb-3">
                      Manual Review Decision
                    </span>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => handleManualReview(selectedTx.transaction_id, "APPROVE")}
                        className="bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-white border border-emerald-500/30 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition"
                      >
                        Approve
                      </button>

                      <button
                        onClick={() => handleManualReview(selectedTx.transaction_id, "BLOCK")}
                        className="bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/30 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition"
                      >
                        Block
                      </button>
                    </div>

                    <p className="text-[10px] text-slate-500 mt-3">
                      This transaction is waiting in the review queue. Analyst decision will be saved to audit logs.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
