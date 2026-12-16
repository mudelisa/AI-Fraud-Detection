import { useEffect, useState } from "react";

import API from "../api/api";

import DashboardCards from "../components/DashboardCards";

import TransactionsTable from "../components/TransactionsTable";

function Dashboard() {

const [stats, setStats] = useState({
  total_transactions: 0,
  fraud_transactions: 0,
  safe_transactions: 0,
  high_risk_transactions: 0,
  low_risk_transactions: 0,
  fraud_rate: 0,
});

  const [transactions, setTransactions] = useState([]);

  useEffect(() => {

    const fetchStats = async () => {

      try {

        const response = await API.get("/stats");

        setStats(response.data);

      } catch (error) {

        console.error(error);

      }

    };


    const fetchTransactions = async () => {

    try {

        const response = await API.get("/transactions");

        setTransactions(response.data);

    } catch (error) {

        console.error(error);

    }

    };

    fetchStats();

    fetchTransactions();

  }, []);

  return (
    <div style={{ padding: "30px" }}>
      <h1>AI Fraud Detection Dashboard</h1>

      <DashboardCards stats={stats} />
      <TransactionsTable transactions={transactions} />
    </div>
  );
}

export default Dashboard;