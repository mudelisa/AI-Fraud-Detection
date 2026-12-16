function DashboardCards({ stats }) {
  return (
    <div style={{ display: "flex", gap: "20px", marginTop: "20px" }}>
      
      <div style={cardStyle}>
        <h3>Total Transactions</h3>
        <p>{stats.total_transactions}</p>
      </div>

      <div style={cardStyle}>
        <h3>Fraud Count</h3>
        <p>{stats.fraud_transactions}</p>
      </div>

      <div style={cardStyle}>
        <h3>Safe Count</h3>
        <p>{stats.safe_transactions}</p>
      </div>

    </div>
  );
}

const cardStyle = {
  border: "1px solid #ccc",
  padding: "20px",
  borderRadius: "10px",
  width: "200px",
  textAlign: "center",
};

export default DashboardCards;
